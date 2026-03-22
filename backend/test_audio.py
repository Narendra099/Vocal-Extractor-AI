import asyncio
import os
import torch
import torchaudio
import soundfile as sf
import numpy as np

# create dummy audio
wav = np.random.randn(44100, 2).astype(np.float32)
os.makedirs("processed", exist_ok=True)
sf.write("dummy.wav", wav, 44100)

from audio_processor import process_audio_file

async def run():
    def prog(x): print("progress:", x)
    try:
        print("Running...")
        res = await process_audio_file("dummy.wav", "processed", "task123", 100.0, 50.0, 50.0, prog)
        print("Success:", res)
    except Exception as e:
        import traceback
        traceback.print_exc()

asyncio.run(run())
