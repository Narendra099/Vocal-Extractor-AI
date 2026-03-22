import os
import torch
import torchaudio
from demucs.apply import apply_model
from demucs.pretrained import get_model
from df.enhance import enhance, init_df, load_audio, save_audio
import numpy as np
import soundfile as sf
from pedalboard import Pedalboard, Compressor, Gain, HighShelfFilter, LowShelfFilter

async def process_audio_file(
    file_path: str,
    output_dir: str,
    task_id: str,
    noise_strength: float,
    vocal_boost: float,
    sep_agg: float,
    progress_callback
):
    progress_callback(5.0)
    device = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    
    # 1. Noise Reduction using DeepFilterNet
    # DF works optimally at 48kHz
    model, df_state, _ = init_df(post_filter=True)
    audio, _info = load_audio(file_path, sr=df_state.sr())
    progress_callback(10.0)
    
    if noise_strength > 0:
        enhanced = enhance(model, df_state, audio)
        # Interpolate based on strength (0 to 100)
        alpha = noise_strength / 100.0
        audio = alpha * enhanced + (1 - alpha) * audio
    
    progress_callback(30.0)
    
    # Save temp denoised file
    temp_denoised = os.path.join(output_dir, f"{task_id}_denoised.wav")
    save_audio(temp_denoised, audio, df_state.sr())
    
    # 2. Source Separation using Demucs
    progress_callback(40.0)
    demucs_model = get_model('htdemucs')
    demucs_model.eval()
    
    # Load for demucs using soundfile directly to bypass missing torchcodec on macOS
    try:
        wav, sr_demucs = torchaudio.load(temp_denoised)
    except Exception:
        import soundfile as sf
        wav_np, sr_demucs = sf.read(temp_denoised, always_2d=True)
        wav = torch.from_numpy(wav_np).T.float()
    # Demucs expects shape (channels, length), and needs audio to be on 'device' model is on.
    # But apply_model works with batched tensors [batch, channels, length]
    wav = wav.unsqueeze(0)
    
    progress_callback(50.0)
    
    # Separation Aggressiveness could map to overlap/shifts
    shifts = 1 if sep_agg < 50 else 2
    overlap = 0.25 if sep_agg < 80 else 0.5
    
    demucs_model.to(device)
    wav = wav.to(device)
    
    # Run Demucs inference
    sources = apply_model(
        demucs_model, 
        wav, 
        device=device,
        shifts=shifts,
        split=True, 
        overlap=overlap, 
        progress=True, 
        num_workers=0
    )
    
    progress_callback(80.0)
    
    # htdemucs stems: 0: drums, 1: bass, 2: other, 3: vocals
    sources = sources[0].cpu().numpy() # [4, channels, length]
    
    vocals_audio = sources[3]
    instrumental_audio = sources[0] + sources[1] + sources[2]
    
    # 3. Post-Processing
    progress_callback(90.0)
    
    # Apply Vocal Boost (EQ)
    vocal_board = Pedalboard([
        HighShelfFilter(cutoff_frequency_hz=3000, gain_db=vocal_boost / 10.0),
        Compressor(threshold_db=-15, ratio=3.0)
    ])
    
    inst_board = Pedalboard([
        Compressor(threshold_db=-15, ratio=2.0)
    ])
    
    processed_vocals = vocal_board(vocals_audio, demucs_model.samplerate, reset=False)
    processed_instrumental = inst_board(instrumental_audio, demucs_model.samplerate, reset=False)
    
    vocals_path = os.path.join(output_dir, f"{task_id}_vocals.wav")
    instrumental_path = os.path.join(output_dir, f"{task_id}_instrumental.wav")
    
    # sf.write expects [length, channels] for multichannel audio
    sf.write(vocals_path, processed_vocals.T, demucs_model.samplerate)
    sf.write(instrumental_path, processed_instrumental.T, demucs_model.samplerate)
    
    progress_callback(100.0)
    
    return {
        "cleaned_full_audio": temp_denoised,
        "vocals": vocals_path,
        "instrumental": instrumental_path
    }
