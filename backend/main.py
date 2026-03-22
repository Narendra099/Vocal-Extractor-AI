import os
import ssl

try:
    _create_unverified_https_context = ssl._create_unverified_context
except AttributeError:
    pass
else:
    ssl._create_default_https_context = _create_unverified_https_context
import uuid
from fastapi import FastAPI, UploadFile, File, BackgroundTasks, Form, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import asyncio
from audio_processor import process_audio_file

app = FastAPI(title="Vocal Extractor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploads"
PROCESSED_DIR = "processed"
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(PROCESSED_DIR, exist_ok=True)

# In-memory storage for task statuses
tasks = {}

class TaskStatus(BaseModel):
    task_id: str
    status: str
    progress: float
    error: str | None = None
    files: dict | None = None

@app.post("/api/upload")
async def upload_audio(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    noise_removal_strength: float = Form(100.0),
    vocal_boost: float = Form(0.0),
    separation_aggressiveness: float = Form(50.0)
):
    if not file.filename.endswith((".wav", ".mp3", ".m4a")):
        raise HTTPException(status_code=400, detail="Invalid file format")
    
    task_id = str(uuid.uuid4())
    filename = f"{task_id}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, filename)
    
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        
    tasks[task_id] = {
        "status": "processing",
        "progress": 0.0,
        "error": None,
        "files": None
    }
    
    # Start background processing
    background_tasks.add_task(
        process_audio_worker,
        task_id,
        file_path,
        noise_removal_strength,
        vocal_boost,
        separation_aggressiveness
    )
    
    return {"task_id": task_id, "message": "Processing started"}

async def process_audio_worker(task_id: str, file_path: str, noise_strength: float, vocal_boost: float, sep_agg: float):
    try:
        def update_progress(prog: float):
            tasks[task_id]["progress"] = prog
            
        output_files = await process_audio_file(
            file_path,
            PROCESSED_DIR,
            task_id,
            noise_strength,
            vocal_boost,
            sep_agg,
            update_progress
        )
        
        tasks[task_id]["status"] = "completed"
        tasks[task_id]["progress"] = 100.0
        tasks[task_id]["files"] = output_files
        
    except Exception as e:
        tasks[task_id]["status"] = "failed"
        tasks[task_id]["error"] = str(e)

@app.get("/api/status/{task_id}", response_model=TaskStatus)
async def get_status(task_id: str):
    if task_id not in tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    
    return tasks[task_id] | {"task_id": task_id}

@app.get("/api/download/{task_id}/{file_type}")
async def download_file(task_id: str, file_type: str):
    if task_id not in tasks or tasks[task_id]["status"] != "completed":
        raise HTTPException(status_code=404, detail="File not ready or task not found")
        
    files = tasks[task_id].get("files", {})
    if file_type not in files:
        raise HTTPException(status_code=404, detail="File type not found")
        
    file_path = files[file_type]
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File does not exist on server")
        
    return FileResponse(
        file_path,
        media_type="audio/wav",
        filename=f"{file_type}_{task_id}.wav"
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
