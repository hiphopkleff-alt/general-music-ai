from __future__ import annotations

import asyncio
import os
import re
import shutil
import sys
import uuid
import zipfile
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

APP_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("MKM_STEM_DATA", str(Path.home() / "MKMStemEngine")))
JOBS_DIR = DATA_DIR / "jobs"
MAX_UPLOAD_BYTES = 250 * 1024 * 1024
ALLOWED_MODELS = {"htdemucs", "htdemucs_6s"}
ALLOWED_EXTENSIONS = {".wav", ".mp3", ".flac", ".m4a", ".ogg"}
ALLOWED_ORIGINS = {
    "https://general-music-ai.onrender.com",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
}
ALLOWED_ORIGINS.update(
    item.strip() for item in os.environ.get("MKM_ALLOWED_ORIGINS", "").split(",") if item.strip()
)

JOBS_DIR.mkdir(parents=True, exist_ok=True)
jobs: dict[str, dict[str, Any]] = {}
app = FastAPI(title="MKM Local AI Stem Engine", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(ALLOWED_ORIGINS),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def safe_name(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(value).stem).strip("._")
    return (cleaned or "audio")[:80]


def job_dir(job_id: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{32}", job_id):
        raise HTTPException(status_code=404, detail="Job not found.")
    path = JOBS_DIR / job_id
    if not path.exists():
        raise HTTPException(status_code=404, detail="Job not found.")
    return path


@app.middleware("http")
async def restrict_browser_origins(request, call_next):
    origin = request.headers.get("origin")
    if origin and origin not in ALLOWED_ORIGINS:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=403, content={"detail": "Origin is not allowed by the local stem engine."})
    return await call_next(request)


@app.get("/health")
async def health():
    try:
        import torch
        cuda_available = bool(torch.cuda.is_available())
        torch_version = torch.__version__
    except Exception:
        cuda_available = False
        torch_version = None
    return {
        "success": True,
        "engine": "MKM Local AI Stem Engine",
        "version": "0.1.0",
        "processing": "on-device",
        "internet_required_for_processing": False,
        "cuda_available": cuda_available,
        "torch_version": torch_version,
        "models": {
            "4-stem": "htdemucs",
            "6-stem": "htdemucs_6s"
        }
    }


async def run_separation(job_id: str, input_path: Path, model: str, quality: str):
    folder = job_dir(job_id)
    output_root = folder / "output"
    output_root.mkdir(exist_ok=True)
    shifts = "2" if quality == "high" else "1"
    try:
        import torch
        device = "cuda" if torch.cuda.is_available() else "cpu"
        command = [
            sys.executable, "-m", "demucs.separate",
            "-n", model,
            "--device", device,
            "--shifts", shifts,
            "-o", str(output_root),
            str(input_path)
        ]
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["device"] = device
        jobs[job_id]["message"] = "Separating audio locally. Processing time depends on track length and laptop hardware."
        process = await asyncio.create_subprocess_exec(
            *command,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
            cwd=str(APP_DIR)
        )
        log, _ = await process.communicate()
        jobs[job_id]["log"] = (log or b"").decode("utf-8", errors="replace")[-12000:]
        if process.returncode != 0:
            raise RuntimeError("Demucs could not complete separation. Check the engine log and available memory.")
        result_folder = output_root / model / safe_name(input_path.name)
        if not result_folder.is_dir():
            candidates = list((output_root / model).glob("*"))
            result_folder = candidates[0] if candidates else result_folder
        stem_files = sorted(result_folder.glob("*.wav")) if result_folder.exists() else []
        if not stem_files:
            raise RuntimeError("The model finished but no stem WAV files were found.")
        jobs[job_id]["stems"] = [p.stem for p in stem_files]
        jobs[job_id]["status"] = "completed"
        jobs[job_id]["message"] = "Separation complete. Stems are available as WAV files."
    except Exception as exc:
        jobs[job_id]["status"] = "failed"
        jobs[job_id]["message"] = str(exc)
    finally:
        try:
            input_path.unlink(missing_ok=True)
        except OSError:
            pass


@app.post("/api/separate")
async def separate(
    audio: UploadFile = File(...),
    model: str = Form("htdemucs_6s"),
    quality: str = Form("standard")
):
    if model not in ALLOWED_MODELS:
        raise HTTPException(status_code=400, detail="Choose the supported 4-stem or 6-stem model.")
    if quality not in {"standard", "high"}:
        raise HTTPException(status_code=400, detail="Quality must be standard or high.")
    suffix = Path(audio.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Supported formats: WAV, MP3, FLAC, M4A and OGG.")
    job_id = uuid.uuid4().hex
    folder = JOBS_DIR / job_id
    folder.mkdir(parents=True, exist_ok=False)
    input_path = folder / f"source{suffix}"
    total = 0
    try:
        with input_path.open("wb") as target:
            while True:
                chunk = await audio.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="Audio file exceeds the 250 MB local processing limit.")
                target.write(chunk)
    except Exception:
        shutil.rmtree(folder, ignore_errors=True)
        raise
    finally:
        await audio.close()

    jobs[job_id] = {
        "job_id": job_id,
        "status": "queued",
        "message": "Audio received by the local engine.",
        "model": model,
        "quality": quality,
        "stems": [],
        "device": None
    }
    asyncio.create_task(run_separation(job_id, input_path, model, quality))
    return {"success": True, "job_id": job_id, "status": "queued", "model": model}


@app.get("/api/jobs/{job_id}")
async def get_job(job_id: str):
    job_dir(job_id)
    item = jobs.get(job_id)
    if not item:
        raise HTTPException(status_code=404, detail="Job state is unavailable. Restarted engine sessions cannot recover in-memory job status.")
    result = dict(item)
    result["stem_urls"] = {
        name: f"/api/jobs/{job_id}/stems/{name}"
        for name in result.get("stems", [])
    }
    return result


@app.get("/api/jobs/{job_id}/stems/{stem_name}")
async def get_stem(job_id: str, stem_name: str):
    folder = job_dir(job_id)
    item = jobs.get(job_id)
    if not item or item.get("status") != "completed":
        raise HTTPException(status_code=409, detail="Stems are not ready yet.")
    if stem_name not in item.get("stems", []):
        raise HTTPException(status_code=404, detail="Stem not found.")
    matches = list((folder / "output" / item["model"]).glob(f"*/{stem_name}.wav"))
    if not matches:
        raise HTTPException(status_code=404, detail="Stem file is missing.")
    return FileResponse(matches[0], media_type="audio/wav", filename=f"{stem_name}.wav")


@app.get("/api/jobs/{job_id}/download")
async def download_stems(job_id: str):
    folder = job_dir(job_id)
    item = jobs.get(job_id)
    if not item or item.get("status") != "completed":
        raise HTTPException(status_code=409, detail="Stems are not ready yet.")
    archive = folder / "stems.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_STORED) as bundle:
        for path in (folder / "output" / item["model"]).glob("*/*.wav"):
            bundle.write(path, arcname=path.name)
    return FileResponse(archive, media_type="application/zip", filename="MKM_Separated_Stems.zip")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="info")
