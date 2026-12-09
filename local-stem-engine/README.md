# MKM Local AI Stem Engine

This is the first local-processing component for Mr. Kleff Musik Studio. It runs on the user's computer, not on Render, and does not call Mureka or any paid cloud API.

## What it does

- **4-stem mode:** vocals, drums, bass and other.
- **6-stem mode:** vocals, drums, bass, guitar, piano and other, using Demucs' `htdemucs_6s` model.
- Exports each stem as a WAV and also provides a ZIP download.
- Uses CUDA when a compatible PyTorch GPU is available; otherwise it falls back to CPU.
- Standard quality uses one shift. High quality uses two shifts and takes longer.

This is genuine pretrained source separation, not simple EQ/frequency filtering. Separation artifacts and some bleed can still occur, especially with dense mixes.

## Windows setup

1. Install Python 3.11 (64-bit). Demucs' dependency stack is pinned to this tested compatibility target; do not use an unverified newer Python version.
2. Connect to the internet for the initial installation and model download.
3. Run `run_windows.bat`.
4. Wait for the Python packages to install. The first separation downloads the selected model weights.
5. Keep the local engine window open while using the Studio.

After dependencies and the model weights have been downloaded once, the actual separation can run offline.

The engine listens only on `127.0.0.1:8765`; it is not exposed to the public internet.

## API

- `GET http://127.0.0.1:8765/health`
- `POST http://127.0.0.1:8765/api/separate` with multipart fields `audio`, `model` (`htdemucs` or `htdemucs_6s`), and `quality` (`standard` or `high`).
- `GET /api/jobs/{job_id}` to poll status.
- `GET /api/jobs/{job_id}/stems/{stem_name}` to download a WAV.
- `GET /api/jobs/{job_id}/download` to download all stems as a ZIP.

## Important current limitation

This commit supplies the local AI engine and its API. The Studio interface still needs to be connected to this local API, and the engine must be installed on the target laptop. The hosted Render page alone cannot run this Python model offline. Do not describe the complete Studio workflow as finished until the UI bridge, laptop installation, and actual audio quality have been tested.
