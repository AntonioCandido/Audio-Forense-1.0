
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllTranscriptionLogs } from '../services/db';
import { TranscriptionLog } from '../types';
import { ChevronLeftIcon, ClipboardListIcon } from './Icons';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

export const LogViewer: React.FC = () => {
    const [logs, setLogs] = useState<TranscriptionLog[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchLogs = async () => {
            try {
                const fetchedLogs = await getAllTranscriptionLogs();
                setLogs(fetchedLogs);
            } catch (error) {
                console.error("Failed to fetch transcription logs:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchLogs();
    }, []);

    if (isLoading) {
        return <div className="text-center p-8">Carregando logs...</div>;
    }

    return (
        <div className="bg-brand-secondary p-4 sm:p-6 rounded-lg shadow-xl animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl sm:text-3xl font-bold text-brand-text flex items-center">
                    <ClipboardListIcon className="w-8 h-8 mr-3 text-brand-cyan" />
                    Logs de Transcrição
                </h2>
                <button onClick={() => navigate('/')} className="flex items-center text-brand-light hover:text-brand-cyan transition-colors">
                    <ChevronLeftIcon className="w-6 h-6" />
                    <span className="ml-1 hidden sm:inline">Voltar ao Painel</span>
                </button>
            </div>

            {logs.length > 0 ? (
                <div className="overflow-x-auto">
                    <table className="min-w-full bg-brand-primary border border-brand-accent">
                        <thead className="bg-brand-accent/50">
                            <tr>
                                <th className="text-left py-3 px-4 uppercase font-semibold text-sm">Data/Hora</th>
                                <th className="text-left py-3 px-4 uppercase font-semibold text-sm">Nome do Caso</th>
                                <th className="text-left py-3 px-4 uppercase font-semibold text-sm">Duração do Áudio</th>
                                <th className="text-right py-3 px-4 uppercase font-semibold text-sm">Tokens Consumidos</th>
                            </tr>
                        </thead>
                        <tbody className="text-brand-light">
                            {logs.map(log => (
                                <tr key={log.id} className="border-b border-brand-accent/50 hover:bg-brand-accent/20">
                                    <td className="py-3 px-4 whitespace-nowrap">{formatTimestamp(log.timestamp)}</td>
                                    <td className="py-3 px-4">{log.caseName}</td>
                                    <td className="py-3 px-4">{formatDurationFromMs(log.audioDuration * 1000)}</td>
                                    <td className="py-3 px-4 text-right font-mono text-brand-cyan">{log.tokensConsumed.toLocaleString('pt-BR')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="text-center py-16 px-6 bg-brand-primary rounded-lg">
                    <ClipboardListIcon className="w-16 h-16 mx-auto text-brand-accent" />
                    <h3 className="mt-4 text-xl sm:text-2xl font-bold">Nenhum Log Encontrado</h3>
                    <p className="mt-2 text-brand-light">Nenhuma análise de áudio foi realizada ainda. Os logs aparecerão aqui após cada transcrição bem-sucedida.</p>
                </div>
            )}
        </div>
    );
};
