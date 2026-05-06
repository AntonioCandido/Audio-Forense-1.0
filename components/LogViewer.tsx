
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { exportLogsToJson } from '../services/loggingService';
import { TranscriptionLog } from '../types';
import { ChevronLeftIcon, ClipboardListIcon, SaveIcon } from './Icons';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

export const LogViewer: React.FC = () => {
    const { logs } = useApp();
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(false); // In state mode, it's instant

    const handleExport = async () => {
        await exportLogsToJson(logs);
    };

    if (isLoading) {
        return <div className="text-center p-8">Carregando logs...</div>;
    }

    return (
        <div className="bg-brand-secondary p-4 sm:p-6 rounded-lg shadow-xl animate-fade-in max-w-6xl mx-auto mt-8">
            <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4">
                <div className="flex items-center">
                    <ClipboardListIcon className="w-8 h-8 mr-3 text-brand-cyan" />
                    <h2 className="text-2xl sm:text-3xl font-bold text-brand-text">Logs de Transcrição</h2>
                </div>
                <div className="flex space-x-4">
                    <button 
                        onClick={handleExport}
                        className="flex items-center px-4 py-2 bg-brand-cyan text-brand-primary font-bold rounded-lg hover:opacity-90 transition-all shadow-lg"
                    >
                        <SaveIcon className="w-5 h-5 mr-2" />
                        Exportar JSON
                    </button>
                    <button 
                        onClick={() => navigate('/')} 
                        className="flex items-center px-4 py-2 border border-brand-accent rounded-lg text-brand-light hover:text-white hover:bg-brand-accent/20 transition-colors"
                    >
                        <ChevronLeftIcon className="w-5 h-5 mr-1" />
                        Voltar
                    </button>
                </div>
            </div>

            {logs.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-brand-accent/30">
                    <table className="min-w-full bg-brand-primary text-sm">
                        <thead className="bg-brand-secondary text-brand-light">
                            <tr>
                                <th className="text-left py-3 px-4 font-semibold">DATA/HORA</th>
                                <th className="text-left py-3 px-4 font-semibold">CASO</th>
                                <th className="text-left py-3 px-4 font-semibold">DURAÇÃO</th>
                                <th className="text-center py-3 px-4 font-semibold">TOKENS (TOTAL)</th>
                                <th className="text-center py-3 px-4 font-semibold hidden md:table-cell">REF HASH</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-accent/20">
                            {logs.map(log => (
                                <tr key={log.id} className="hover:bg-brand-accent/10 transition-colors">
                                    <td className="py-3 px-4 whitespace-nowrap text-brand-text">{formatTimestamp(log.timestamp)}</td>
                                    <td className="py-3 px-4 font-medium">{log.caseName}</td>
                                    <td className="py-3 px-4 font-mono text-xs">{formatDurationFromMs(log.audioDuration * 1000)}</td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="bg-brand-secondary px-2 py-1 rounded text-brand-cyan font-mono text-xs border border-brand-cyan/20">
                                            {log.tokens.total.toLocaleString()}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-center hidden md:table-cell">
                                        <span className="font-mono text-[10px] text-brand-light opacity-60" title={log.hashReference}>
                                            {log.hashReference ? log.hashReference.substring(0, 8) + '...' : 'N/A'}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="text-center py-16 px-6 bg-brand-primary/50 rounded-lg border-2 border-dashed border-brand-accent/30">
                    <ClipboardListIcon className="w-16 h-16 mx-auto text-brand-accent opacity-50" />
                    <h3 className="mt-4 text-xl font-bold text-brand-text">Nenhum Registro Localizado</h3>
                    <p className="mt-2 text-brand-light max-w-md mx-auto">Realize uma análise forense em um áudio para gerar logs de consumo e integridade.</p>
                </div>
            )}
        </div>
    );
};
