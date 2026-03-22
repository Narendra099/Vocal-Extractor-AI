# Vocal Extractor AI 🎵

A production-grade AI audio processing application that takes an audio file as input and outputs mathematically isolated vocals, background instrumentals, and a noise-reduced clean version of the original track. 

Built with **FastAPI**, **DeepFilterNet**, **Demucs v4**, and **React**.

---

## 🚀 Features

- **Drag & Drop Upload:** Easily upload your `.mp3`, `.wav`, or `.m4a` files.
- **DeepFilterNet Noise Reduction:** Aggressively removes background hum, noise, and static before evaluating the audio.
- **Demucs v4 Source Separation:** State-of-the-art AI model that separates the track into distinct vocal and instrumental stems.
- **Post-Processing Pipeline:** Built-in dynamic EQ, Loudness Normalization, and compressors for premium-quality final outputs.
- **Real-Time Sliders:** Interactively determine noise removal strength, high-end vocal boost, and separation aggressiveness.
- **Interactive Player:** Audition your separated tracks instantly on the web UI using `wavesurfer.js` waveforms.

---

## 🛠 Tech Stack

### Backend
* **FastAPI** (Python 3.10+)
* **PyTorch** & **Torchaudio** (Optimized for GPU/MPS or CPU)
* **Demucs** (Meta's Hybrid Transformer model for stem separation)
* **DeepFilterNet** (Real-time noise extraction)
* **Pedalboard** (Spotify's audio effects library for EQ & compression)
* **SoundFile / Librosa** (Audio IO and resampling)

### Frontend
* **React 18** + **Vite**
* **Tailwind CSS v4**
* **Lucide Icons**
* **Wavesurfer.js** (For dynamic audio visualization)
* **Axios**

---

## 💻 Local Setup Instructions

### 1. Backend API (Python)

You will need Python 3.10+ and `rust` installed on your machine (Rust is required to compile DeepFilterlib).

```bash
cd backend

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate

# Install the Python dependencies
pip install -r requirements.txt

# Start the FastAPI server
uvicorn main:app --host 0.0.0.0 --port 8000
```
*The API will be available at `http://localhost:8000`. You can test endpoints dynamically at `http://localhost:8000/docs`.*

### 2. Frontend App (React)

You will need Node.js (v18+) installed.

```bash
cd frontend

# Install Node modules
npm install

# Start the Vite development server
npm run dev
```
*The web UI will be available at `http://localhost:5173`. Open this URL in your web browser to play with the application!*

---

## ☁️ Production Deployment

For deploying the Vocal Extractor to production, it is **highly recommended** to use a Serverless GPU Provider (like AWS SageMaker, RunPod, or Modal) for the backend. Audio source separation is incredibly computationally intensive. Running inferences purely on a cloud CPU VPS will be heavily bottlenecked.

1. **Backend**: Package the `backend/` directory into a Docker container mapped to a CUDA base image.
2. **Frontend**: The `frontend/` repository can be statically built (`npm run build`) and hosted instantly on Vercel, Netlify, or standard NGINX. 

*(For detailed architectural breakdown and further cloud specs, review the generated Deployment walkthrough document.)*
