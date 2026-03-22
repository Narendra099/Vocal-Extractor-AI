import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Settings, Play, Pause, Download, Music, Mic2, AlertCircle, Loader2 } from 'lucide-react';
import axios from 'axios';
import WaveSurfer from 'wavesurfer.js';

const API_BASE_URL = 'http://localhost:8000/api';

function App() {
  const [file, setFile] = useState(null);
  const [taskId, setTaskId] = useState(null);
  const [status, setStatus] = useState('idle'); // idle, uploading, processing, completed, error
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // Settings
  const [noiseStrength, setNoiseStrength] = useState(100);
  const [vocalBoost, setVocalBoost] = useState(0);
  const [separationAgg, setSeparationAgg] = useState(50);

  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
      setStatus('idle');
      setTaskId(null);
      setProgress(0);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'audio/mpeg': ['.mp3'],
      'audio/wav': ['.wav'],
      'audio/x-m4a': ['.m4a']
    },
    maxFiles: 1
  });

  const handleProcess = async () => {
    if (!file) return;

    setStatus('uploading');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('noise_removal_strength', noiseStrength);
    formData.append('vocal_boost', vocalBoost);
    formData.append('separation_aggressiveness', separationAgg);

    try {
      const response = await axios.post(`${API_BASE_URL}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setTaskId(response.data.task_id);
      setStatus('processing');
    } catch (err) {
      console.error(err);
      setStatus('error');
      setErrorMsg(err.response?.data?.detail || 'Failed to start processing');
    }
  };

  useEffect(() => {
    let interval;
    if (status === 'processing' && taskId) {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(`${API_BASE_URL}/status/${taskId}`);
          setProgress(res.data.progress);
          if (res.data.status === 'completed') {
            setStatus('completed');
            clearInterval(interval);
          } else if (res.data.status === 'failed') {
            setStatus('error');
            setErrorMsg(res.data.error || 'Processing failed');
            clearInterval(interval);
          }
        } catch (err) {
          console.error('Error fetching status:', err);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [status, taskId]);

  return (
    <div className="min-h-screen p-8 flex flex-col items-center">
      <header className="mb-12 text-center">
        <div className="inline-flex items-center justify-center p-3 bg-blue-500/10 rounded-2xl mb-4">
          <Mic2 className="w-8 h-8 text-blue-400" />
        </div>
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          Vocal Extractor AI
        </h1>
        <p className="text-gray-400 mt-2 max-w-md">
          Production-grade audio separation with DeepFilterNet noise reduction and Demucs v4.
        </p>
      </header>

      <main className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left Column: Upload & Settings */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-[#1e293b] rounded-2xl p-6 border border-slate-700/50 shadow-xl">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <Upload className="w-5 h-5 mr-2 text-blue-400" />
              Upload Audio
            </h2>

            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 
                ${isDragActive ? 'border-blue-500 bg-blue-500/10' : 'border-slate-600 hover:border-slate-500 hover:bg-slate-800/50'}
                ${file ? 'border-green-500/50 bg-green-500/5' : ''}`}
            >
              <input {...getInputProps()} />
              {file ? (
                <div className="text-green-400">
                  <Music className="w-8 h-8 mx-auto mb-2 opacity-80" />
                  <p className="font-medium truncate px-2">{file.name}</p>
                  <p className="text-xs mt-1 text-slate-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                </div>
              ) : (
                <div className="text-slate-400">
                  <Upload className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Drag & drop audio here</p>
                  <p className="text-xs mt-2 text-slate-500">MP3, WAV, M4A up to 50MB</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#1e293b] rounded-2xl p-6 border border-slate-700/50 shadow-xl space-y-6">
            <h2 className="text-xl font-semibold flex items-center">
              <Settings className="w-5 h-5 mr-2 text-purple-400" />
              Advanced Settings
            </h2>

            <div className="space-y-4">
              <div>
                <label className="flex justify-between text-sm font-medium mb-1">
                  <span className="text-slate-300">Noise Removal</span>
                  <span className="text-blue-400">{noiseStrength}%</span>
                </label>
                <input
                  type="range" min="0" max="100" value={noiseStrength} onChange={(e) => setNoiseStrength(e.target.value)}
                  className="w-full accent-blue-500"
                />
                <p className="text-xs text-slate-500 mt-1">Reduces background hum & noise</p>
              </div>

              <div>
                <label className="flex justify-between text-sm font-medium mb-1">
                  <span className="text-slate-300">Vocal Boost (EQ)</span>
                  <span className="text-purple-400">{vocalBoost}%</span>
                </label>
                <input
                  type="range" min="0" max="100" value={vocalBoost} onChange={(e) => setVocalBoost(e.target.value)}
                  className="w-full accent-purple-500"
                />
                <p className="text-xs text-slate-500 mt-1">Enhances high-end clarity of the vocal stem</p>
              </div>

              <div>
                <label className="flex justify-between text-sm font-medium mb-1">
                  <span className="text-slate-300">Separation Aggressiveness</span>
                  <span className="text-emerald-400">{separationAgg}%</span>
                </label>
                <input
                  type="range" min="0" max="100" value={separationAgg} onChange={(e) => setSeparationAgg(e.target.value)}
                  className="w-full accent-emerald-500"
                />
                <p className="text-xs text-slate-500 mt-1">Higher values reduce instrument bleed</p>
              </div>
            </div>

            <button
              onClick={handleProcess}
              disabled={!file || status === 'uploading' || status === 'processing'}
              className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-medium transition-all shadow-lg shadow-blue-500/20 flex justify-center items-center"
            >
              {(status === 'uploading' || status === 'processing') ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  {status === 'uploading' ? 'Uploading...' : `Processing (${Math.round(progress)}%)`}
                </>
              ) : (
                'Extract Vocals'
              )}
            </button>

            {status === 'processing' && (
              <div className="w-full bg-slate-800 rounded-full h-2 mt-4 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            )}

            {status === 'error' && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start text-red-400 text-sm mt-4">
                <AlertCircle className="w-4 h-4 mr-2 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Player & Results */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#1e293b] rounded-2xl p-6 border border-slate-700/50 shadow-xl h-full flex flex-col">
            <h2 className="text-xl font-semibold mb-6">Results</h2>

            {status === 'completed' && taskId ? (
              <div className="space-y-6 flex-1 drop-shadow-md">
                <AudioResultCard
                  title="Isolated Vocals"
                  type="vocals"
                  taskId={taskId}
                  color="purple"
                />
                <AudioResultCard
                  title="Instrumental / Background"
                  type="instrumental"
                  taskId={taskId}
                  color="emerald"
                />
                <AudioResultCard
                  title="Noise Reduced Original"
                  type="cleaned_full_audio"
                  taskId={taskId}
                  color="blue"
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-12">
                <div className="w-24 h-24 mb-6 rounded-full bg-slate-800/50 flex items-center justify-center border border-slate-700/50">
                  <Music className="w-10 h-10 opacity-30" />
                </div>
                <p className="text-lg">No audio processed yet</p>
                <p className="text-sm mt-2 opacity-70">Upload a track and hit extract to see the magic happen</p>
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}

function AudioResultCard({ title, type, taskId, color }) {
  const containerRef = useRef(null);
  const wavesurfer = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioUrl = `${API_BASE_URL}/download/${taskId}/${type}`;

  const colors = {
    purple: { wave: '#a855f7', progress: '#d8b4fe' },
    emerald: { wave: '#10b981', progress: '#6ee7b7' },
    blue: { wave: '#3b82f6', progress: '#93c5fd' },
  };

  useEffect(() => {
    if (containerRef.current) {
      wavesurfer.current = WaveSurfer.create({
        container: containerRef.current,
        waveColor: colors[color].wave,
        progressColor: colors[color].progress,
        cursorColor: 'transparent',
        barWidth: 2,
        barGap: 2,
        barRadius: 2,
        height: 60,
        url: audioUrl,
      });

      wavesurfer.current.on('play', () => setIsPlaying(true));
      wavesurfer.current.on('pause', () => setIsPlaying(false));
      wavesurfer.current.on('finish', () => setIsPlaying(false));

      return () => wavesurfer.current.destroy();
    }
  }, [audioUrl, color]);

  const togglePlay = () => {
    if (wavesurfer.current) {
      wavesurfer.current.playPause();
    }
  };

  const handleDownload = () => {
    window.open(audioUrl, '_blank');
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-5 hover:border-slate-600 transition-colors">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-semibold text-slate-200">{title}</h3>
        <button
          onClick={handleDownload}
          className={`text-slate-400 hover:text-${color}-400 transition-colors bg-slate-800 p-2 rounded-lg border border-slate-700`}
          title="Download WAV"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center space-x-4">
        <button
          onClick={togglePlay}
          className={`w-12 h-12 rounded-full bg-${color}-500/20 flex items-center justify-center text-${color}-400 hover:bg-${color}-500/30 transition-colors shrink-0`}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-1" />}
        </button>
        <div ref={containerRef} className="flex-1 cursor-pointer"></div>
      </div>
    </div>
  );
}

export default App;
