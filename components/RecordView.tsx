
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { addRecord } from '../services/db';
import { AudioRecord, GeolocationData } from '../types';
import { MicIcon, StopIcon, SaveIcon, LocationMarkerIcon, AlertTriangleIcon, CogIcon } from './Icons';
import { formatDurationFromMs } from '../utils/formatters';

export const RecordView: React.FC = () => {
    const [duration, setDuration] = useState(0); // Duration in milliseconds
    const [caseName, setCaseName] = useState('');
    const [geolocation, setGeolocation] = useState<GeolocationData | null>(null);
    const [status, setStatus] = useState<'idle' | 'recording' | 'stopped' | 'saving'>('idle');
    const [error, setError] = useState<string | null>(null);

    // Hardware settings state
    const [showSettings, setShowSettings] = useState(false);
    const [gain, setGain] = useState(2);
    const [sampleRate, setSampleRate] = useState(96000);
    const [bitDepth, setBitDepth] = useState(24);
    const [channels, setChannels] = useState(2);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<number | null>(null);
    const navigate = useNavigate();

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const animationFrameIdRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close().catch(console.error);
            }
        };
    }, []);
    
    const drawWaveform = useCallback(() => {
        if (!analyserRef.current || !canvasRef.current) return;
        
        const analyser = analyserRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;
        
        const bufferLength = analyser.fftSize;
        const dataArray = new Uint8Array(bufferLength);
        
        const draw = () => {
            animationFrameIdRef.current = requestAnimationFrame(draw);
            analyser.getByteTimeDomainData(dataArray);
            context.fillStyle = '#0D1B2A';
            context.fillRect(0, 0, canvas.width, canvas.height);
            
            const barWidth = 2;
            let x = 0;
            const centerY = canvas.height / 2;

            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const barHeight = (v - 1.0) * centerY;
                const gradient = context.createLinearGradient(0, centerY - Math.abs(barHeight), 0, centerY + Math.abs(barHeight));
                gradient.addColorStop(0, '#00F5D4');
                gradient.addColorStop(0.5, '#415A77');
                gradient.addColorStop(1, '#00F5D4');
                context.fillStyle = gradient;
                context.fillRect(x, centerY - Math.abs(barHeight), barWidth, Math.abs(barHeight) * 2);
                x += barWidth + 1;
                if (x > canvas.width) break;
            }
        };
        draw();
    }, []);

    useEffect(() => {
        if (status === 'recording') {
            drawWaveform();
        }
    }, [status, drawWaveform]);


    const handleGainChange = (newGain: number) => {
        setGain(newGain);
        if (gainNodeRef.current && audioContextRef.current) {
            gainNodeRef.current.gain.setValueAtTime(newGain, audioContextRef.current.currentTime);
        }
    };

    const getGeolocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => setGeolocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                }),
                (err) => {
                    console.error("Geolocation error:", err);
                    setError("Não foi possível obter a geolocalização. Verifique as permissões.");
                }
            );
        } else {
            setError("Geolocalização não é suportada neste navegador.");
        }
    };
    
    const startRecording = async () => {
        setError(null);
        if (!caseName.trim()) {
            setError("Por favor, insira um nome para o caso.");
            return;
        }
        
        try {
            const constraints = {
                audio: { sampleRate, sampleSize: bitDepth, channelCount: channels }
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            getGeolocation();

            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate });
            audioContextRef.current = audioContext;
            
            sourceNodeRef.current = audioContext.createMediaStreamSource(stream);
            const gainNode = audioContext.createGain();
            gainNode.gain.setValueAtTime(gain, audioContext.currentTime);
            gainNodeRef.current = gainNode;
            
            analyserRef.current = audioContext.createAnalyser();
            analyserRef.current.fftSize = 2048;

            const destination = audioContext.createMediaStreamDestination();
            
            // Connect nodes in parallel
            sourceNodeRef.current.connect(gainNode);
            gainNode.connect(analyserRef.current); // Connect to analyser for visualization
            gainNode.connect(destination); // Also connect to destination for recording
            
            const mediaRecorder = new MediaRecorder(destination.stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];
            mediaRecorder.ondataavailable = (event) => audioChunksRef.current.push(event.data);
            mediaRecorder.onstop = () => {
                setStatus('stopped');
                stream.getTracks().forEach(track => track.stop());
                if (destination.stream) {
                    destination.stream.getTracks().forEach(track => track.stop());
                }
            };
            mediaRecorder.start();
            setStatus('recording');
            setDuration(0);
            timerRef.current = window.setInterval(() => setDuration(prev => prev + 10), 10);
        } catch (err) {
            console.error("Error starting recording:", err);
            setError("Não foi possível iniciar a gravação. Verifique as permissões e se o hardware suporta as configurações selecionadas.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            if (timerRef.current) clearInterval(timerRef.current);
            if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
            
            gainNodeRef.current?.disconnect();
            sourceNodeRef.current?.disconnect();
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close().catch(console.error);
            }
            audioContextRef.current = null;
        }
    };

    const saveRecording = async () => {
        setStatus('saving');
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const newRecord: AudioRecord = {
            id: uuidv4(),
            name: caseName,
            timestamp: Date.now() - duration,
            duration: duration / 1000,
            geolocation,
            audioBlob,
            recordingSettings: { gain, sampleRate, bitDepth, channels },
        };
        try {
            await addRecord(newRecord);
            navigate(`/case/${newRecord.id}`);
        } catch(err) {
            console.error("Error saving record:", err);
            setError("Falha ao salvar a gravação.");
            setStatus('stopped');
        }
    };

    const isRecordingOrSaving = status === 'recording' || status === 'saving';

    return (
        <div className="flex flex-col items-center justify-center h-full p-4 bg-brand-secondary rounded-lg shadow-2xl">
            <div className="w-full flex justify-between items-center">
                <h2 className="text-xl sm:text-2xl font-bold">Nova Coleta de Áudio</h2>
                <button onClick={() => setShowSettings(!showSettings)} className="text-brand-light hover:text-brand-cyan p-2">
                    <CogIcon className="w-6 h-6" />
                </button>
            </div>
            {error && (
                <div className="bg-red-500 text-white p-3 rounded-lg my-4 flex items-center space-x-2 w-full max-w-md">
                    <AlertTriangleIcon className="w-5 h-5"/>
                    <span>{error}</span>
                </div>
            )}
            
            {showSettings && (
                 <div className="w-full max-w-md bg-brand-primary p-4 my-4 rounded-lg space-y-4">
                    <h3 className="font-bold text-center">Configurações de Gravação</h3>
                    <div>
                        <label className="block text-sm">Ganho: {gain.toFixed(1)}x</label>
                        <input type="range" min="0.1" max="5" step="0.1" value={gain} onChange={(e) => handleGainChange(parseFloat(e.target.value))} className="w-full" disabled={isRecordingOrSaving}/>
                    </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm">Taxa de Amostragem</label>
                            <select value={sampleRate} onChange={e => setSampleRate(Number(e.target.value))} className="w-full bg-brand-secondary p-2 rounded" disabled={isRecordingOrSaving}>
                                <option value="44100">44.1 kHz</option>
                                <option value="48000">48 kHz</option>
                                <option value="96000">96 kHz</option>
                            </select>
                        </div>
                        <div>
                           <label className="block text-sm">Profundidade de Bits</label>
                            <select value={bitDepth} onChange={e => setBitDepth(Number(e.target.value))} className="w-full bg-brand-secondary p-2 rounded" disabled={isRecordingOrSaving}>
                                <option value="16">16-bit</option>
                                <option value="24">24-bit</option>
                            </select>
                        </div>
                     </div>
                     <div>
                        <label className="block text-sm">Canais</label>
                        <select value={channels} onChange={e => setChannels(Number(e.target.value))} className="w-full bg-brand-secondary p-2 rounded" disabled={isRecordingOrSaving}>
                            <option value="1">Mono</option>
                            <option value="2">Estéreo</option>
                        </select>
                     </div>
                 </div>
            )}

            {status === 'idle' || status === 'stopped' ? (
                <input type="text" value={caseName} onChange={(e) => setCaseName(e.target.value)} placeholder="Nome do Caso" className="w-full max-w-md bg-brand-primary border-2 border-brand-accent rounded-lg py-3 px-4 my-4 text-center text-lg focus:outline-none focus:ring-2 focus:ring-brand-cyan" />
            ) : (
                 <p className="text-lg font-semibold my-4">{caseName}</p>
            )}

            <div className="my-8 text-center">
                 {status === 'recording' ? (
                    <canvas ref={canvasRef} className="w-full max-w-md h-24 mb-4 rounded-lg" width="640" height="100"></canvas>
                ) : <div className="w-full max-w-md h-24 mb-4 rounded-lg bg-brand-primary"/>}
                <p className="text-4xl sm:text-6xl font-mono tracking-widest">{formatDurationFromMs(duration)}</p>
                <div className="mt-4 flex items-center justify-center text-brand-light">
                    {geolocation ? ( <><LocationMarkerIcon className="w-5 h-5 mr-2 text-green-400" /><span>Localização Capturada</span></> ) : ( status === 'recording' ? <><LocationMarkerIcon className="w-5 h-5 mr-2 text-yellow-400 animate-pulse" /><span>Obtendo localização...</span></> : <><LocationMarkerIcon className="w-5 h-5 mr-2 text-gray-500" /><span>Aguardando início</span></>)}
                </div>
            </div>

            <div className="flex space-x-4">
                {status !== 'recording' && (
                    <button onClick={startRecording} disabled={isRecordingOrSaving || !caseName.trim()} className="bg-red-600 hover:bg-red-700 text-white rounded-full p-6 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors shadow-lg flex flex-col items-center">
                        <MicIcon className="w-10 h-10" /><span className="mt-2 font-semibold">Iniciar</span>
                    </button>
                )}
                {status === 'recording' && (
                     <button onClick={stopRecording} className="bg-brand-cyan hover:bg-opacity-90 text-brand-primary rounded-full p-6 animate-pulse transition-colors shadow-lg flex flex-col items-center">
                        <StopIcon className="w-10 h-10" /><span className="mt-2 font-semibold">Parar</span>
                    </button>
                )}
                {(status === 'stopped' || status === 'saving') && (
                    <button onClick={saveRecording} disabled={isRecordingOrSaving} className="bg-green-600 hover:bg-green-700 text-white rounded-full p-6 disabled:bg-gray-500 transition-colors shadow-lg flex flex-col items-center">
                        <SaveIcon className="w-10 h-10" /><span className="mt-2 font-semibold">{status === 'saving' ? 'Salvando...' : 'Salvar'}</span>
                    </button>
                )}
            </div>
        </div>
    );
};
