
import React, { useState, useEffect } from 'react';
import { XIcon, CogIcon } from './Icons';

interface SettingsModalProps {
    onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
    const [gain, setGain] = useState(1.0);
    const [sampleRate, setSampleRate] = useState(48000);
    const [bitDepth, setBitDepth] = useState(16);
    const [channels, setChannels] = useState(1);

    useEffect(() => {
        const savedGain = localStorage.getItem('audio_gain');
        if (savedGain) setGain(parseFloat(savedGain));
        
        const savedSampleRate = localStorage.getItem('audio_sampleRate');
        if (savedSampleRate) setSampleRate(parseInt(savedSampleRate));
        
        const savedBitDepth = localStorage.getItem('audio_bitDepth');
        if (savedBitDepth) setBitDepth(parseInt(savedBitDepth));
        
        const savedChannels = localStorage.getItem('audio_channels');
        if (savedChannels) setChannels(parseInt(savedChannels));
    }, []);

    const handleSave = () => {
        localStorage.setItem('audio_gain', gain.toString());
        localStorage.setItem('audio_sampleRate', sampleRate.toString());
        localStorage.setItem('audio_bitDepth', bitDepth.toString());
        localStorage.setItem('audio_channels', channels.toString());
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-brand-secondary border border-brand-accent p-6 rounded-xl w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.5)] relative animate-scale-up" onClick={e => e.stopPropagation()}>
                <button 
                    onClick={onClose} 
                    className="absolute top-4 right-4 text-brand-light hover:text-white transition-colors"
                >
                    <XIcon className="w-6 h-6"/>
                </button>
                
                <h3 className="text-xl font-bold text-brand-text mb-6 flex items-center">
                    <CogIcon className="w-6 h-6 mr-3 text-brand-cyan"/>
                    Preferências de Hardware
                </h3>
                <p className="text-sm text-brand-light mb-6">Defina os padrões para novas coletas.</p>

                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="col-span-2 bg-brand-primary/50 p-4 rounded-lg border border-brand-accent/20">
                        <label className="block text-brand-light text-xs mb-2 uppercase tracking-wide">Amplificação Padrão (Ganho)</label>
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
                        onClick={handleSave}
                        className="bg-brand-cyan text-brand-primary font-bold py-2 px-6 rounded-lg hover:opacity-90 transition-opacity w-full sm:w-auto"
                    >
                        Salvar Padrões
                    </button>
                </div>
            </div>
        </div>
    );
};
