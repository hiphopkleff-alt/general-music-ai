/* ==========================================
   GENERAL MUSIC AI V1.0
   SECURE APPLICATION SERVER
========================================== */

const crypto = require("crypto");
const express = require("express");
const helmet = require("helmet");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();

const PORT = process.env.PORT || 3000;
const MUREKA_URL = "https://api.mureka.ai";

/* ==========================================
   PAID FEATURE SAFETY SWITCHES

   DO NOT ENABLE WITHOUT APPROVAL
========================================== */

const MUREKA_GENERATION_ENABLED = false;
const MUREKA_STEM_ENABLED = false;


/* ==========================================
   AUDIO UPLOAD CONFIGURATION
========================================== */

const MAX_AUDIO_SIZE = 7 * 1024 * 1024;

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: MAX_AUDIO_SIZE,
        files: 1
    },

    fileFilter: (req, file, callback) => {

        const extension = path.extname(
            file.originalname
        ).toLowerCase();

        const allowedExtensions = [
            ".mp3",
            ".m4a"
        ];

        if (!allowedExtensions.includes(extension)) {
            return callback(
                new Error("Only MP3 and M4A files are supported.")
            );
        }

        const allowedMimeTypes = [
            "audio/mpeg",
            "audio/mp3",
            "audio/mp4",
            "audio/x-m4a",
            "audio/m4a",
            "application/octet-stream"
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
            return callback(
                new Error("Unsupported audio file type.")
            );
        }

        callback(null, true);
    }
});


/* ==========================================
   SECURITY
========================================== */

app.use(helmet({

    contentSecurityPolicy: {
        directives: {

            defaultSrc: ["'self'"],

            scriptSrc: ["'self'"],

            styleSrc: [
                "'self'",
                "'unsafe-inline'"
            ],

            imgSrc: [
                "'self'",
                "data:",
                "https:"
            ],

            connectSrc: [
                "'self'",
                "http://127.0.0.1:8765",
                "http://localhost:8765"
            ],

            mediaSrc: [
                "'self'",
                "blob:",
                "https:"
            ]

        }
    }

}));


/* ==========================================
   REQUEST CONFIGURATION
========================================== */

app.use(express.json({
    limit: "10mb"
}));


/* ==========================================
   SERVE WEBSITE
========================================== */

app.use(express.static(
    path.join(__dirname, "public")
));


/* ==========================================
   MUREKA API HELPER
========================================== */

async function murekaRequest(
    endpoint,
    method,
    data = null,
    timeout = 30000
) {

    if (!process.env.MUREKA_API_KEY) {

        const error = new Error(
            "Mureka API key is not configured."
        );

        error.status = 503;

        throw error;
    }

    const response = await fetch(
        `${MUREKA_URL}${endpoint}`,
        {

            method,

            headers: {
                "Authorization":
                    `Bearer ${process.env.MUREKA_API_KEY}`,

                "Content-Type": "application/json"
            },

            ...(data ? {
                body: JSON.stringify(data)
            } : {}),

            signal: AbortSignal.timeout(timeout)

        }
    );

    const responseText = await response.text();

    let result;

    try {

        result = responseText
            ? JSON.parse(responseText)
            : {};

    } catch {

        result = {};

    }

    if (!response.ok) {

        const error = new Error(
            result?.error?.message ||
            "Mureka API request failed."
        );

        error.status = response.status;

        throw error;
    }

    return result;
}


/* ==========================================
   HEALTH CHECK
========================================== */

app.get("/api/health", (req, res) => {

    const publicDirectory = path.join(
        __dirname,
        "public"
    );

    res.json({

        success: true,

        application: "GENERAL MUSIC AI",

        version: "V1.0",

        status: "online",

        murekaKeyConfigured:
            Boolean(process.env.MUREKA_API_KEY),

        musicGeneration:
            process.env.MUREKA_API_KEY
                ? "configured"
                : "not_configured",

        stemSeparation:
            MUREKA_STEM_ENABLED
                ? "enabled"
                : "paused",

        paidFeatures: {

            songGeneration:
                MUREKA_GENERATION_ENABLED,

            instrumentalGeneration:
                MUREKA_GENERATION_ENABLED,

            lyricsGeneration:
                MUREKA_GENERATION_ENABLED,

            stemSeparation:
                MUREKA_STEM_ENABLED

        },

        upload: {

            enabled: true,

        maximumSizeMB: MAX_AUDIO_SIZE / (1024 * 1024),    

            supportedFormats: [
                "mp3",
                "m4a"
            ]

        },

        staticFiles: {

            publicFolderExists:
                fs.existsSync(publicDirectory),

            index:
                fs.existsSync(
                    path.join(
                        publicDirectory,
                        "index.html"
                    )
                ),

            css:
                fs.existsSync(
                    path.join(
                        publicDirectory,
                        "style.css"
                    )
                ),

            js:
                fs.existsSync(
                    path.join(
                        publicDirectory,
                        "app.js"
                    )
                ),

            billing:
                fs.existsSync(
                    path.join(
                        publicDirectory,
                        "billing-check.html"
                    )
                )

        }

    });

});


/* ==========================================
   APPLICATION INFORMATION
========================================== */

app.get("/api/info", (req, res) => {

    res.json({

        name: "GENERAL MUSIC AI",

        version: "V1.0",

        description: "CREATE. SEPARATE. PRODUCE.",

        features: [

            "AI Music Generation",

            "Instrumental Generation",

            "Lyrics Generation",

            "Lyrics Studio",

            "Drum Separation",

            "Stem Separation",

            "Music Library"

        ]

    });

});


/* ==========================================
   MODEL VALIDATION
========================================== */

const allowedModels = [

    "auto",

    "mureka-7.6",

    "mureka-o2",

    "mureka-8",

    "mureka-9",

    "mureka-9.5"

];


/* ==========================================
   GENERATE FULL AI SONG
========================================== */

app.post(
    "/api/music/generate-song",
    async (req, res) => {

        try {

            if (!MUREKA_GENERATION_ENABLED) {

                return res.status(503).json({

                    success: false,

                    message:
                        "Music generation is temporarily paused. No Mureka credits have been used."

                });

            }

            const {
                lyrics,
                prompt,
                gender,
                model,
                duration
            } = req.body;

            if (
                typeof lyrics !== "string" ||
                !lyrics.trim() ||
                lyrics.length > 5000
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Lyrics are required and must not exceed 5000 characters."

                });

            }

            if (
                prompt !== undefined &&
                (
                    typeof prompt !== "string" ||
                    prompt.length > 1024
                )
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Music prompt must not exceed 1024 characters."

                });

            }

            if (
                gender !== undefined &&
                !["male", "female"].includes(gender)
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Gender must be male or female."

                });

            }

            const selectedModel = model || "auto";

            if (!allowedModels.includes(selectedModel)) {

                return res.status(400).json({

                    success: false,

                    message: "Unsupported Mureka model."

                });

            }

            const data = {

                lyrics: lyrics.trim(),

                model: selectedModel,

                n: 1

            };

            if (prompt) {
                data.prompt = prompt;
            }

            if (gender) {
                data.gender = gender;
            }

            if (duration !== undefined) {

                if (
                    selectedModel !== "mureka-9.5" ||
                    !Number.isInteger(duration) ||
                    duration < 120 ||
                    duration > 300
                ) {

                    return res.status(400).json({

                        success: false,

                        message:
                            "Duration must be 120–300 seconds and requires mureka-9.5."

                    });

                }

                data.duration = duration;

            }

            const result = await murekaRequest(
                "/v1/song/generate",
                "POST",
                data
            );

            res.json({

                success: true,

                type: "song",

                task: result

            });

        } catch (error) {

            console.error(
                "Song generation error:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message: error.message

            });

        }

    }
);


/* ==========================================
   GENERATE INSTRUMENTAL / BEAT
========================================== */

app.post(
    "/api/music/generate-instrumental",
    async (req, res) => {

        try {

            if (!MUREKA_GENERATION_ENABLED) {

                return res.status(503).json({

                    success: false,

                    message:
                        "Instrumental generation is temporarily paused. No Mureka credits have been used."

                });

            }

            const {
                prompt,
                model
            } = req.body;

            if (
                typeof prompt !== "string" ||
                !prompt.trim() ||
                prompt.length > 1024
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "A music prompt is required (maximum 1024 characters)."

                });

            }

            const selectedModel = model || "auto";

            if (
                ![
                    "auto",
                    "mureka-7.6",
                    "mureka-8",
                    "mureka-9",
                    "mureka-9.5"
                ].includes(selectedModel)
            ) {

                return res.status(400).json({

                    success: false,

                    message: "Unsupported instrumental model."

                });

            }

            const result = await murekaRequest(
                "/v1/instrumental/generate",
                "POST",
                {
                    prompt: prompt.trim(),
                    model: selectedModel,
                    n: 1
                }
            );

            res.json({

                success: true,

                type: "instrumental",

                task: result

            });

        } catch (error) {

            console.error(
                "Instrumental generation error:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message: error.message

            });

        }

    }
);


/* ==========================================
   GENERATE LYRICS
========================================== */

app.post(
    "/api/music/generate-lyrics",
    async (req, res) => {

        try {

            if (!MUREKA_GENERATION_ENABLED) {

                return res.status(503).json({

                    success: false,

                    message:
                        "AI lyrics generation is temporarily paused. No Mureka credits have been used."

                });

            }

            const { prompt } = req.body;

            if (
                typeof prompt !== "string" ||
                !prompt.trim() ||
                prompt.length > 2000
            ) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Please provide a lyrics description."

                });

            }

            const result = await murekaRequest(
                "/v1/lyrics/generate",
                "POST",
                {
                    prompt: prompt.trim()
                }
            );

            res.json({

                success: true,

                lyrics: result

            });

        } catch (error) {

            console.error(
                "Lyrics generation error:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message: error.message

            });

        }

    }
);


/* ==========================================
   FULL STEM SEPARATION
========================================== */

app.post(
    "/api/music/separate-stems",

    (req, res, next) => {

        // STOP BEFORE UPLOAD OR PAID API REQUEST

        if (!MUREKA_STEM_ENABLED) {

            return res.status(503).json({

                success: false,

                message:
                    "Stem separation is temporarily paused. No Mureka credits have been used."

            });

        }

        upload.single("audio")(req, res, (error) => {

            if (error) {

                const status =
                    error.code === "LIMIT_FILE_SIZE"
                        ? 413
                        : 400;

                return res.status(status).json({

                    success: false,

                    message: error.message

                });

            }

            next();

        });

    },

    async (req, res) => {

        try {

            if (!req.file) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Please upload an MP3 or M4A audio file."

                });

            }

            const extension = path.extname(
                req.file.originalname
            ).toLowerCase();

            const mimeType =
                extension === ".m4a"
                    ? "audio/mp4"
                    : "audio/mp3";

            const selectedModel =
                req.body.model || "audio-separation-1";

            const allowedStemModels = [

                "audio-separation-1",

                "audio-separation-2",

                "audio-separation-3"

            ];

            if (!allowedStemModels.includes(selectedModel)) {

                return res.status(400).json({

                    success: false,

                    message:
                        "Unsupported stem separation model."

                });

            }

            // CONVERT AUDIO TO BASE64 DATA URL

            const base64Audio =
                req.file.buffer.toString("base64");

            const audioDataUrl =
                `data:${mimeType};base64,${base64Audio}`;

            // SEND TO MUREKA

            const result = await murekaRequest(

                "/v1/song/stem",

                "POST",

                {

                    url: audioDataUrl,

                    model: selectedModel

                },

                120000

            );

            res.json({

                success: true,

                type: "stems",

                model: selectedModel,

                filename: path.basename(
                    req.file.originalname
                ),

                result: result

            });

        } catch (error) {

            console.error(
                "Stem separation error:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message: error.message

            });

        }

    }

);


/* ==========================================
   CHECK GENERATION STATUS
========================================== */

app.get(
    "/api/music/task/:type/:id",
    async (req, res) => {

        try {

            const { type, id } = req.params;

            if (
                !["song", "instrumental"].includes(type)
            ) {

                return res.status(400).json({

                    success: false,

                    message: "Invalid task type."

                });

            }

            if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id)) {

                return res.status(400).json({

                    success: false,

                    message: "Invalid task ID."

                });

            }

            const endpoint =
                type === "song"
                    ? `/v1/song/query/${encodeURIComponent(id)}`
                    : `/v1/instrumental/query/${encodeURIComponent(id)}`;

            const result = await murekaRequest(
                endpoint,
                "GET"
            );

            res.json({

                success: true,

                task: result

            });

        } catch (error) {

            console.error(
                "Task status error:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message: error.message

            });

        }

    }
);


/* ==========================================
   SECURE MUREKA BALANCE CHECK
========================================== */

app.get(
    "/api/mureka/balance",
    async (req, res) => {

        try {

            const suppliedToken =
                req.get("x-billing-check-token") || "";

            const savedToken =
                process.env.BILLING_CHECK_TOKEN || "";

            if (!savedToken || !suppliedToken) {

                return res.status(401).json({

                    success: false,

                    message: "Unauthorized."

                });

            }

            const suppliedBuffer =
                Buffer.from(suppliedToken);

            const savedBuffer =
                Buffer.from(savedToken);

            if (
                suppliedBuffer.length !== savedBuffer.length ||
                !crypto.timingSafeEqual(
                    suppliedBuffer,
                    savedBuffer
                )
            ) {

                return res.status(401).json({

                    success: false,

                    message: "Unauthorized."

                });

            }

            const result = await murekaRequest(
                "/v1/account/billing",
                "GET"
            );

            res.json({

                success: true,

                balanceUSD: result.balance / 100,

                totalRechargeUSD:
                    result.total_recharge / 100,

                totalSpendingUSD:
                    result.total_spending / 100,

                currency: "USD"

            });

        } catch (error) {

            console.error(
                "Mureka balance check failed:",
                error.message
            );

            res.status(error.status || 502).json({

                success: false,

                message:
                    "Unable to retrieve Mureka balance."

            });

        }

    }
);



/* INTELLIGENT MIXING ASSISTANT — user-triggered audio analysis */
app.post("/api/studio/ai-mix-analysis", async (req, res) => {
 try {
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({success:false,code:"AI_NOT_CONFIGURED",message:"The Intelligent Mixing Assistant is not configured on the server."});
  const {audioBase64,metrics}=req.body||{};
  if(typeof audioBase64!=="string"||audioBase64.length<1000||audioBase64.length>5500000||!/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64))
   return res.status(400).json({success:false,message:"Audio sample is missing or exceeds the analysis limit."});
  const safeMetrics={};
  for(const key of ["duration","sampleRate","channels","rmsDb","peakDb","crest","bassPct","corr","clipPct"]){const v=Number(metrics?.[key]);if(Number.isFinite(v))safeMetrics[key]=v;}
  const response=await fetch("https://api.openai.com/v1/chat/completions",{
   method:"POST",headers:{"Authorization":"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},
   body:JSON.stringify({
    model:process.env.OPENAI_AUDIO_MODEL||"gpt-audio-1.5",
    modalities:["text"],max_completion_tokens:650,store:false,
    messages:[
     {role:"system",content:"You are a careful professional audio-mix analysis assistant. Listen to the supplied music excerpt and combine what you hear with objective measurements. Return only a JSON object with these fields: summary (string), source_type (string), detected_issues (array of issue, evidence, confidence), recommendations (array of processor, reason, starting_settings, priority), and do_not_change (array of strings). Recommend only processors justified by audible evidence and measurements. Do not force EQ, compression, reverb or delay into every answer. Reverb and delay are creative effects, not default mastering fixes. Never recommend bass or overall gain boost by default. Do not claim exact EQ frequencies from listening alone. If already balanced, say no processing is needed. If clipping is measured, explain it cannot be restored by processing. Keep recommendations conservative. Never apply audio changes automatically."},
     {role:"user",content:[{type:"text",text:"Analyze this music excerpt. Objective DSP measurements: "+JSON.stringify(safeMetrics)+". Assess audible tonal balance, masking, dynamics, distortion, stereo image, and whether processing is actually needed."},{type:"input_audio",input_audio:{data:audioBase64,format:"wav"}}]}
    ]
   }),
   signal:AbortSignal.timeout(90000)
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){const apiError=payload?.error||{},detail=apiError.message||"Audio analysis service failed.",apiCode=String(apiError.code||apiError.type||"").toLowerCase();console.error("OpenAI mix analysis:",response.status,apiCode,detail);if(response.status===429){const billing=apiCode.includes("insufficient_quota")||apiCode.includes("billing")||/quota|billing|spending limit/i.test(detail);const rate=apiCode.includes("rate_limit")||/rate limit|requests per minute|tokens per minute/i.test(detail);return res.status(429).json({success:false,code:billing?"AI_BILLING_LIMIT":rate?"AI_RATE_LIMIT":"AI_PROVIDER_LIMIT",message:billing?"OpenAI API project quota or spending limit has been reached. Check API billing, usage and project limits.":rate?"OpenAI API rate limit reached. Wait briefly before retrying.":"OpenAI returned a 429 limit response: "+detail.slice(0,150)});}return res.status(502).json({success:false,code:"AI_PROVIDER_ERROR",message:"AI listening analysis failed: "+detail.slice(0,180)});}
  const message=payload?.choices?.[0]?.message;
  const raw=typeof message?.content==="string"?message.content:Array.isArray(message?.content)?message.content.map(x=>x?.text||"").join(" "):typeof message?.audio?.transcript==="string"?message.audio.transcript:"";
  if(!raw.trim())return res.status(502).json({success:false,message:"AI returned no written analysis."});
  let parsed;
  try{const clean=raw.replaceAll("```json","").replaceAll("```","").trim();const a=clean.indexOf("{"),b=clean.lastIndexOf("}");parsed=JSON.parse(a>=0&&b>a?clean.slice(a,b+1):clean);}catch{return res.status(502).json({success:false,message:"AI response could not be parsed safely. Please analyze again."});}
  const txt=(v,n=400)=>typeof v==="string"?v.trim().slice(0,n):"";
  const issues=Array.isArray(parsed.detected_issues)?parsed.detected_issues.slice(0,6).map(x=>({issue:txt(x.issue,140),evidence:txt(x.evidence,220),confidence:Math.max(0,Math.min(1,Number(x.confidence)||0))})).filter(x=>x.issue):[];
  const recommendations=Array.isArray(parsed.recommendations)?parsed.recommendations.slice(0,6).map(x=>({processor:txt(x.processor,60),reason:txt(x.reason,220),starting_settings:txt(x.starting_settings,220),priority:txt(x.priority,24)})).filter(x=>x.processor&&x.reason):[];
  const doNotChange=Array.isArray(parsed.do_not_change)?parsed.do_not_change.slice(0,5).map(x=>txt(x,150)).filter(Boolean):[];
  res.json({success:true,analysis:{summary:txt(parsed.summary,450),source_type:txt(parsed.source_type,80),detected_issues:issues,recommendations,do_not_change:doNotChange}});
 }catch(error){console.error("AI mix analysis failed:",error.message);res.status(502).json({success:false,message:"The Intelligent Mixing Assistant could not complete the listening analysis. Please try again."});}
});

/* ==========================================
   UNKNOWN API ROUTES
========================================== */

app.use("/api", (req, res) => {

    res.status(404).json({

        success: false,

        message: "API endpoint not found."

    });

});

/* ==========================================
   MULTI-PAGE WEBSITE ROUTES
========================================== */

/* ==========================================
   INDEPENDENT MULTI-PAGE WEBSITE ROUTES
========================================== */

const pageFiles = {
    "/": "index.html",
    "/create": "create.html",
    "/lyrics": "lyrics.html",
    "/drums": "drums.html",
    "/stems": "stems.html",
    "/music": "music.html",
    "/library": "library.html",
    "/settings": "settings.html"
};

app.get(Object.keys(pageFiles), (req, res, next) => {
    const fileName = pageFiles[req.path];

    if (!fileName) return next();

    res.sendFile(
        path.join(__dirname, "public", fileName),
        error => {
            if (error && !res.headersSent) next(error);
        }
    );
});

/* ==========================================
   GENERAL ERROR HANDLER
========================================== */

app.use((error, req, res, next) => {

    console.error(
        "Server error:",
        error.message
    );

    if (res.headersSent) {
        return next(error);
    }

    res.status(error.status || 500).json({

        success: false,

        message: "An unexpected server error occurred."

    });

});


/* ==========================================
   START SERVER
========================================== */

app.listen(PORT, () => {

    console.log(
        `GENERAL MUSIC AI running on port ${PORT}`
    );

});
