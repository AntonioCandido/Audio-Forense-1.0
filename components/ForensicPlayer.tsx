
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { PlayIcon, PauseIcon, ClockIcon } from './Icons';
import { formatDurationFromMs } from '../utils/formatters';

interface ForensicPlayerProps {
    audioBlob: Blob;
    duration: number;
}

export const ForensicPlayer: React.FC<ForensicPlayerProps> = ({ audioBlob, duration }) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [audioUrl, setAudioUrl] = useState<string>('');

    useEffect(() => {
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [audioBlob]);

    const drawWaveform = useCallback(async () => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        const rawData = audioBuffer.getChannelData(0); 
        const samples = 200; // Número de barras
        const blockSize = Math.floor(rawData.length / samples);
        const filteredData = [];
        for (let i = 0; i < samples; i++) {
            let blockStart = blockSize * i;
            let sum = 0;
            for (let j = 0; j < blockSize; j++) {
                sum = sum + Math.abs(rawData[blockStart + j]);
            }
            filteredData.push(sum / blockSize);
        }

        const multiplier = Math.pow(Math.max(...filteredData), -1);
        const normalizedData = filteredData.map(n => n * multiplier);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const width = canvas.width / samples;
        
        normalizedData.forEach((db, i) => {
            const x = width * i;
            const height = db * canvas.height * 0.9;
            const y = (canvas.height - height) / 2;
            
            // Estética Forense: Gradiente ou cor sólida
            ctx.fillStyle = i * width < (currentTime / duration) * canvas.width ? '#00F5D4' : '#415A77';
            ctx.fillRect(x, y, width - 1, height);
        });
        
        audioCtx.close();
    }, [audioBlob, currentTime, duration]);

    useEffect(() => {
        drawWaveform();
    }, [drawWaveform]);

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play();
        }
        setIsPlaying(!isPlaying);
    };

    const handleTimeUpdate = () => {
        if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
        }
    };

    const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!canvasRef.current || !audioRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const percentage = x / rect.width;
        audioRef.current.currentTime = percentage * duration;
    };

    return (
        <div className="bg-brand-primary p-4 rounded-xl border border-brand-accent/30 shadow-inner">
            <audio 
                ref={audioRef} 
                src={audioUrl || undefined} 
                onTimeUpdate={handleTimeUpdate} 
                onEnded={() => setIsPlaying(false)}
                className="hidden"
            />
            
            <div className="flex flex-col space-y-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center space-x-4 w-full sm:w-auto">
                        <button 
                            onClick={togglePlay}
                            className="w-12 h-12 flex-shrink-0 bg-brand-cyan text-brand-primary rounded-full flex items-center justify-center hover:scale-105 transition-transform active:scale-95 shadow-lg"
                        >
                            {isPlaying ? <PauseIcon className="w-6 h-6"/> : <PlayIcon className="w-6 h-6 ml-1"/>}
                        </button>
                        <div className="flex-grow">
                            <p className="text-xs font-mono text-brand-cyan uppercase tracking-widest font-bold">Playback Forense</p>
                            <div className="flex items-center text-brand-light font-mono text-sm">
                                <ClockIcon className="w-4 h-4 mr-1"/>
                                <span>{formatDurationFromMs(currentTime * 1000).split('.')[0]}</span>
                                <span className="mx-1">/</span>
                                <span>{formatDurationFromMs(duration * 1000).split('.')[0]}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex bg-brand-secondary rounded-lg p-1 border border-brand-accent/20 w-full sm:w-auto justify-between sm:justify-start">
                        {[0.5, 1, 1.5, 2].map(rate => (
                            <button
                                key={rate}
                                onClick={() => { setPlaybackRate(rate); if(audioRef.current) audioRef.current.playbackRate = rate; }}
                                className={`px-2 py-1 text-[10px] font-bold rounded transition-colors ${playbackRate === rate ? 'bg-brand-cyan text-brand-primary' : 'text-brand-light hover:text-brand-text'}`}
                            >
                                {rate}x
                            </button>
                        ))}
                    </div>
                </div>

                <div className="relative group cursor-pointer">
                    <canvas 
                        ref={canvasRef} 
                        width={800} 
                        height={60} 
                        onClick={handleSeek}
                        className="w-full h-[60px] rounded bg-black/20"
                    />
                    <div 
                        className="absolute top-0 left-0 h-full w-[2px] bg-red-500 shadow-[0_0_8px_red] pointer-events-none transition-all duration-100"
                        style={{ left: `${(currentTime / duration) * 100}%` }}
                    />
                </div>
                
                <div className="flex justify-between text-[9px] text-brand-light uppercase tracking-tighter">
                    <span>Início da Amostragem</span>
                    <span className="text-brand-cyan">Ondas de Pressão Sonora (Normalized)</span>
                    <span>Limite da Cadeia</span>
                </div>
            </div>
        </div>
    );
};
