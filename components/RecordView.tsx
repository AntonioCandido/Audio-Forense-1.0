
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { useApp } from '../App';
import { AudioRecord, GeolocationData, ForensicLogEntry } from '../types';
import { MicIcon, StopIcon, SaveIcon, LocationMarkerIcon, AlertTriangleIcon, CogIcon, XIcon } from './Icons';
import { formatDurationFromMs } from '../utils/formatters';

const calculateHash = async (blob: Blob): Promise<string> => {
    const buffer = await blob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export const RecordView: React.FC = () => {
    const { addRecord } = useApp();
    const [duration, setDuration] = useState(0);
    const [caseName, setCaseName] = useState('');
    const [geolocation, setGeolocation] = useState<GeolocationData | null>(null);
    const [status, setStatus] = useState<'idle' | 'recording' | 'stopped' | 'saving'>('idle');
    const [error, setError] = useState<string | null>(null);
    
    // Configurações de Hardware e DSP (Inicializadas do LocalStorage)
    const [showSettings, setShowSettings] = useState(false);
    const [gain, setGain] = useState(() => parseFloat(localStorage.getItem('audio_gain') || '1.0'));
    const [sampleRate, setSampleRate] = useState(() => parseInt(localStorage.getItem('audio_sampleRate') || '48000'));
    const [bitDepth, setBitDepth] = useState(() => parseInt(localStorage.getItem('audio_bitDepth') || '16'));
    const [channels, setChannels] = useState(() => parseInt(localStorage.getItem('audio_channels') || '1'));

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<number | null>(null);
    const navigate = useNavigate();

    // Referências do Web Audio API
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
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
    
    // Monitorar mudanças no ganho em tempo real durante a gravação
    useEffect(() => {
        if (gainNodeRef.current) {
            // Suaviza a transição de volume para evitar 'pops'
            gainNodeRef.current.gain.setTargetAtTime(gain, audioContextRef.current?.currentTime || 0, 0.1);
        }
    }, [gain]);

    const drawWaveform = useCallback(() => {
        if (!analyserRef.current || !canvasRef.current) return;
        const analyser = analyserRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        const draw = () => {
            animationFrameIdRef.current = requestAnimationFrame(draw);
            analyser.getByteTimeDomainData(dataArray);
            
            context.fillStyle = '#0D1B2A';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.lineWidth = 2;
            context.strokeStyle = '#00F5D4';
            context.beginPath();
            
            const sliceWidth = canvas.width * 1.0 / bufferLength;
            let x = 0;
            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = v * canvas.height / 2;
                if (i === 0) context.moveTo(x, y);
                else context.lineTo(x, y);
                x += sliceWidth;
            }
            context.lineTo(canvas.width, canvas.height / 2);
            context.stroke();
            
            // Indicador visual de clipping se o ganho for muito alto
            if (gain > 1.5) {
                context.fillStyle = 'rgba(255, 0, 0, 0.1)';
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.font = "10px monospace";
                context.fillStyle = "red";
                context.fillText(`GAIN: ${gain.toFixed(1)}x`, 5, 15);
            }
        };
        draw();
    }, [gain]);

    const startRecording = async () => {
        if (!caseName.trim()) { setError("Obrigatório: Nome do Caso para Cadeia de Custódia."); return; }
        setError(null);

        try {
            // 1. Solicita acesso ao microfone com restrições de hardware
            const constraints: MediaStreamConstraints = {
                audio: {
                    echoCancellation: false, // Desligar processamento automático para pureza forense
                    noiseSuppression: false,
                    autoGainControl: false, // Nós controlaremos o ganho manualmente
                    channelCount: channels,
                    sampleSize: bitDepth,
                    sampleRate: sampleRate
                }
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    pos => setGeolocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }),
                    () => console.warn("Geolocalização não disponível ou negada.")
                );
            }

            // 2. Configura o AudioContext com a taxa de amostragem desejada
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const audioContext = new AudioContextClass({ sampleRate });
            audioContextRef.current = audioContext;

            // 3. Cria os nós de processamento
            const source = audioContext.createMediaStreamSource(stream);
            const gainNode = audioContext.createGain();
            const analyser = audioContext.createAnalyser();
            const destination = audioContext.createMediaStreamDestination();

            // 4. Configura valores iniciais
            gainNode.gain.value = gain;
            analyser.fftSize = 2048;

            // 5. Conecta o grafo: Source -> Gain -> Analyser -> Destination (Gravador)
            // Nota: O Analyser está DEPOIS do Gain, para vermos o sinal amplificado.
            source.connect(gainNode);
            gainNode.connect(analyser);
            gainNode.connect(destination);

            // Armazena referências para limpeza e controle
            sourceNodeRef.current = source;
            gainNodeRef.current = gainNode;
            analyserRef.current = analyser;
            streamDestinationRef.current = destination;
            
            // 6. Inicia o MediaRecorder com o fluxo processado (destination.stream)
            // Isso garante que o áudio gravado tenha o ganho aplicado.
            mediaRecorderRef.current = new MediaRecorder(destination.stream, {
                mimeType: 'audio/webm;codecs=opus',
                audioBitsPerSecond: 128000 * channels // Tenta manter qualidade alta
            });

            audioChunksRef.current = [];
            mediaRecorderRef.current.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };
            mediaRecorderRef.current.onstop = () => setStatus('stopped');
            mediaRecorderRef.current.start();
            
            setStatus('recording');
            setDuration(0);
            timerRef.current = window.setInterval(() => setDuration(prev => prev + 100), 100);
            drawWaveform();

        } catch (err) { 
            console.error(err);
            setError("Falha ao iniciar gravação. Verifique permissões ou configurações de hardware incompatíveis."); 
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
            // Parar as tracks do microfone para liberar o ícone de gravação do navegador
            sourceNodeRef.current?.mediaStream.getTracks().forEach(track => track.stop());
            if (timerRef.current) clearInterval(timerRef.current);
            // Não fechamos o AudioContext imediatamente se quisermos reproduzir algo, mas aqui fechamos para limpeza
            audioContextRef.current?.suspend(); 
        }
    };

    const saveRecording = async () => {
        setStatus('saving');
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const integrityHash = await calculateHash(audioBlob); 
        
        const initialLog: ForensicLogEntry = {
            id: uuidv4(),
            timestamp: Date.now(),
            event: 'COLLECTION',
            description: `Preservação da Matriz Original. Ganho: ${gain}x, Taxa: ${sampleRate}Hz.`,
            hashSnapshot: integrityHash,
            userAction: 'Coleta de Campo',
            metadata: { 
                userAgent: navigator.userAgent,
                gain: gain,
                sampleRate: sampleRate,
                channels: channels
            }
        };

        const newRecord: AudioRecord = {
            id: uuidv4(),
            name: caseName,
            timestamp: Date.now() - duration,
            duration: duration / 1000,
            geolocation,
            audioBlob,
            recordingSettings: { gain, sampleRate, bitDepth, channels },
            forensicData: {
                transcript: '',
                analysis: '',
                integrityHash: integrityHash,
                auditTrail: [initialLog],
                systemVersion: '3.1.0-hardware-ctrl',
                deviceInfo: navigator.userAgent,
                limitationsAccepted: true,
                legalBasis: 'Art. 7, VI - Lei 13.709/2018'
            }
        };
        await addRecord(newRecord);
        navigate(`/case/${newRecord.id}`);
    };

    return (
        <div className="flex flex-col items-center justify-between sm:justify-center min-h-[calc(100vh-140px)] sm:min-h-[70vh] p-4 sm:p-8 bg-brand-secondary rounded-lg shadow-2xl border border-brand-accent/30 animate-fade-in relative">
            <div className="w-full flex justify-between items-start mb-4 sm:mb-6 px-2">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-brand-cyan">Coleta Forense</h2>
                    <p className="text-xs text-brand-light">Controle de Hardware Ativo</p>
                </div>
                <button 
                    onClick={() => setShowSettings(true)} 
                    className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-brand-cyan text-brand-primary' : 'text-brand-light hover:text-brand-cyan'}`}
                    disabled={status === 'recording'}
                    title="Configurações de Hardware"
                >
                    <CogIcon className="w-6 h-6"/>
                </button>
            </div>

            {/* Painel de Configurações Técnicas - MODAL */}
            {showSettings && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowSettings(false)}>
                    <div className="bg-brand-secondary border border-brand-accent p-6 rounded-xl w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.5)] relative animate-scale-up" onClick={e => e.stopPropagation()}>
                        <button 
                            onClick={() => setShowSettings(false)} 
                            className="absolute top-4 right-4 text-brand-light hover:text-white transition-colors"
                        >
                            <XIcon className="w-6 h-6"/>
                        </button>
                        
                        <h3 className="text-xl font-bold text-brand-text mb-6 flex items-center">
                            <CogIcon className="w-6 h-6 mr-3 text-brand-cyan"/>
                            Hardware & DSP (Sessão Atual)
                        </h3>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div className="col-span-2 bg-brand-primary/50 p-4 rounded-lg border border-brand-accent/20">
                                <label className="block text-brand-light text-xs mb-2 uppercase tracking-wide">Amplificação (Ganho Digital)</label>
                                <div className="flex items-center space-x-3">
                                    <span className="text-brand-light text-xs w-8">0.5x</span>
                                    <input 
                                        type="range" 
                                        min="0.5" 
                                        max="4.0" 
                                        step="0.1" 
                                        value={gain} 
                                        onChange={(e) => setGain(parseFloat(e.target.value))}
                                        className="w-full h-2 bg-brand-secondary rounded-lg appearance-none cursor-pointer accent-brand-cyan"
                                    />
                                    <span className="text-brand-cyan font-bold w-12 text-right">{gain.toFixed(1)}x</span>
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-brand-light text-xs mb-1 uppercase tracking-wide">Sample Rate</label>
                                <select 
                                    value={sampleRate} 
                                    onChange={(e) => setSampleRate(parseInt(e.target.value))}
                                    className="w-full bg-brand-primary text-brand-text border border-brand-accent rounded p-2 focus:ring-1 focus:ring-brand-cyan outline-none"
                                >
                                    <option value="44100">44.1 kHz</option>
                                    <option value="48000">48.0 kHz</option>
                                    <option value="96000">96.0 kHz</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-brand-light text-xs mb-1 uppercase tracking-wide">Resolução</label>
                                <select 
                                    value={bitDepth} 
                                    onChange={(e) => setBitDepth(parseInt(e.target.value))}
                                    className="w-full bg-brand-primary text-brand-text border border-brand-accent rounded p-2 focus:ring-1 focus:ring-brand-cyan outline-none"
                                >
                                    <option value="16">16-bit</option>
                                    <option value="24">24-bit</option>
                                    <option value="32">32-bit Float</option>
                                </select>
                            </div>

                            <div className="col-span-2">
                                <label className="block text-brand-light text-xs mb-1 uppercase tracking-wide">Canais</label>
                                <select 
                                    value={channels} 
                                    onChange={(e) => setChannels(parseInt(e.target.value))}
                                    className="w-full bg-brand-primary text-brand-text border border-brand-accent rounded p-2 focus:ring-1 focus:ring-brand-cyan outline-none"
                                >
                                    <option value="1">Mono (Recomendado para Voz)</option>
                                    <option value="2">Estéreo</option>
                                </select>
                            </div>
                        </div>

                        <div className="mt-8 pt-4 border-t border-brand-accent/30 text-right">
                            <button 
                                onClick={() => setShowSettings(false)}
                                className="bg-brand-cyan text-brand-primary font-bold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity w-full sm:w-auto"
                            >
                                Aplicar Configuração
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {error && <div className="bg-red-900/50 border border-red-500 text-red-200 p-3 rounded-lg mb-6 flex items-center space-x-2 w-full max-w-md"><AlertTriangleIcon className="w-5 h-5"/><span>{error}</span></div>}
            
            <div className="flex-1 w-full flex flex-col items-center justify-center">
                <input 
                    type="text" 
                    value={caseName} 
                    onChange={(e) => setCaseName(e.target.value)} 
                    placeholder="Identificador Único do Caso" 
                    className="w-full max-w-md bg-brand-primary border-2 border-brand-accent/50 rounded-lg py-3 px-4 mb-4 sm:mb-8 text-center focus:ring-2 focus:ring-brand-cyan outline-none transition-all" 
                    disabled={status === 'recording'}
                />

                <div className="text-center mb-4 sm:mb-10 w-full flex flex-col items-center relative">
                    {status === 'recording' ? (
                        <div className="relative w-full max-w-md">
                            <canvas ref={canvasRef} className="w-full h-24 sm:h-32 mb-4 sm:mb-6 bg-brand-primary rounded-xl border border-brand-cyan/20 shadow-inner" />
                            <div className="absolute top-2 right-2 flex space-x-2">
                                <span className="text-[10px] bg-brand-secondary px-2 py-1 rounded text-brand-cyan border border-brand-cyan/30">
                                    {gain.toFixed(1)}x GAIN
                                </span>
                                <span className="text-[10px] bg-brand-secondary px-2 py-1 rounded text-brand-light border border-brand-accent/30">
                                    {sampleRate/1000}kHz
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="h-24 sm:h-32 w-full max-w-md flex items-center justify-center text-brand-light opacity-20 border border-dashed border-brand-accent rounded-xl mb-4 sm:mb-6">
                            <MicIcon className="w-12 h-12 sm:w-16 sm:h-16" />
                        </div>
                    )}
                    
                    <p className="text-5xl sm:text-6xl font-mono text-brand-cyan mb-2">{formatDurationFromMs(duration).split('.')[0]}</p>
                    <div className="flex items-center text-xs text-brand-light uppercase tracking-tighter">
                        <LocationMarkerIcon className={`w-4 h-4 mr-1 ${geolocation ? 'text-green-400' : 'animate-pulse'}`}/>
                        {geolocation ? `GEO: ${geolocation.latitude.toFixed(4)}, ${geolocation.longitude.toFixed(4)}` : 'AGUARDANDO GPS'}
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-center space-x-4 sm:space-x-8 mb-4 sm:mb-0 w-full">
                {status === 'idle' && (
                    <button onClick={startRecording} className="group relative flex flex-col items-center">
                        <div className="bg-red-600 p-6 sm:p-8 rounded-full hover:bg-red-700 shadow-[0_0_20px_rgba(220,38,38,0.3)] transition-all transform hover:scale-105 active:scale-95">
                            <MicIcon className="w-10 h-10 sm:w-12 sm:h-12 text-white"/>
                        </div>
                        <span className="mt-3 sm:mt-4 text-xs sm:text-sm font-bold tracking-widest text-brand-light group-hover:text-brand-cyan">GRAVAR</span>
                    </button>
                )}
                {status === 'recording' && (
                    <div className="flex flex-col items-center gap-8 w-full">
                        <div className="flex flex-col md:hidden items-center w-full max-w-xs">
                             <label className="text-xs text-brand-light block text-center mb-2">GANHO (AMP)</label>
                             <input 
                                type="range" 
                                min="0.5" 
                                max="4.0" 
                                step="0.1" 
                                value={gain} 
                                onChange={(e) => setGain(parseFloat(e.target.value))}
                                className="w-full appearance-none h-2 bg-brand-primary rounded-lg cursor-pointer accent-brand-cyan shadow-lg border border-brand-accent"
                            />
                        </div>

                        <div className="absolute top-1/2 -translate-y-1/2 left-4 md:left-20 hidden md:block">
                             <label className="text-xs text-brand-light block text-center mb-2">AJUSTE DE GANHO</label>
                             <input 
                                type="range" 
                                min="0.5" 
                                max="4.0" 
                                step="0.1" 
                                value={gain} 
                                onChange={(e) => setGain(parseFloat(e.target.value))}
                                className="h-32 -rotate-90 appearance-none bg-brand-primary rounded-lg cursor-pointer accent-brand-cyan shadow-lg border border-brand-accent"
                            />
                        </div>

                        <button onClick={stopRecording} className="group relative flex flex-col items-center">
                            <div className="bg-brand-cyan p-6 sm:p-8 rounded-full shadow-[0_0_20px_rgba(0,245,212,0.3)] animate-pulse">
                                <StopIcon className="w-10 h-10 sm:w-12 sm:h-12 text-brand-primary"/>
                            </div>
                            <span className="mt-3 sm:mt-4 text-xs sm:text-sm font-bold tracking-widest text-brand-cyan">PARAR</span>
                        </button>
                    </div>
                )}
                {status === 'stopped' && (
                    <button onClick={saveRecording} className="group relative flex flex-col items-center">
                        <div className="bg-green-600 p-6 sm:p-8 rounded-full hover:bg-green-700 shadow-lg transition-all transform hover:scale-105 active:scale-95">
                            <SaveIcon className="w-10 h-10 sm:w-12 sm:h-12 text-white"/>
                        </div>
                        <span className="mt-3 sm:mt-4 text-xs sm:text-sm font-bold tracking-widest text-green-400">SALVAR</span>
                    </button>
                )}
            </div>
        </div>
    );
};
