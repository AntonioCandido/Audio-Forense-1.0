
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AudioRecord, ForensicLogEntry } from '../types';
import { generateForensicAnalysis } from '../services/geminiService';
import { generatePdfReport } from '../services/reportService';
import { v4 as uuidv4 } from 'uuid';
import { ForensicPlayer } from './ForensicPlayer';
import { ClockIcon, LocationMarkerIcon, DocumentReportIcon, TrashIcon, AnalyzeIcon, ChevronLeftIcon, FingerPrintIcon, XIcon, CogIcon, CheckCircleIcon, ClipboardListIcon, AlertTriangleIcon, PlayIcon, PauseIcon } from './Icons';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

export const CaseDetail: React.FC<{ useCredit: (amount: number) => boolean }> = ({ useCredit }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { records, updateRecord, deleteRecord, addLog } = useApp();
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showAudit, setShowAudit] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const record = useMemo(() => records.find(r => r.id === id), [records, id]);

    const logEvent = async (event: ForensicLogEntry['event'], description: string) => {
        if (!record) return;
        const newLog: ForensicLogEntry = { id: uuidv4(), timestamp: Date.now(), event, description, userAction: 'Ação de Usuário Logado' };
        const updated = { ...record, forensicData: { ...record.forensicData, auditTrail: [...(record.forensicData.auditTrail || []), newLog] } };
        updateRecord(updated);
    };

    const handleAnalyze = async () => {
        if (!record) return;
        setError(null);
        
        const requiredCredits = Math.max(10, Math.ceil((record.duration / 1000) / 5) * 10);
        
        if (!useCredit(requiredCredits)) {
            setError(`Créditos insuficientes! São necessários ${requiredCredits} créditos para analisar este áudio.`);
            return;
        }
        
        setIsAnalyzing(true);
        try {
            const { transcript, analysis, tokenUsage } = await generateForensicAnalysis(record.audioBlob, record.duration, record.timestamp, record.geolocation);
            const copyHash = await crypto.subtle.digest('SHA-256', await record.audioBlob.arrayBuffer()).then(b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''));
            
            const forensicUpdate = {
                ...record.forensicData,
                transcript,
                analysis,
                forensicCopyHash: copyHash,
                auditTrail: [...record.forensicData.auditTrail, {
                    id: uuidv4(),
                    timestamp: Date.now(),
                    event: 'ANALYSIS' as const,
                    description: `Análise pericial da Cópia de Trabalho concluída. Tokens: ${tokenUsage.total} (In: ${tokenUsage.input}, Out: ${tokenUsage.output}).`,
                    hashSnapshot: copyHash,
                    userAction: 'Algoritmo de IA Forense'
                }]
            };
            const updated = { ...record, forensicData: forensicUpdate };
            updateRecord(updated);

            // LOG DE AUDITORIA EXTERNA
            addLog({
                id: uuidv4(),
                timestamp: Date.now(),
                caseName: record.name,
                audioDuration: record.duration,
                tokens: tokenUsage,
                hashReference: record.forensicData.integrityHash
            });

        } finally { setIsAnalyzing(false); }
    };

const handleDelete = async () => {
        if (id && window.confirm('EXCLUIR PERMANENTEMENTE? Esta ação é irreversível e removerá a Matriz Original e sua Cadeia de Custódia.')) {
            deleteRecord(id);
            navigate('/');
        }
    };

    if (!record) return <div className="p-8 text-center text-brand-light">Carregando objeto pericial...</div>;

    return (
        <div className="max-w-6xl mx-auto animate-fade-in pb-12">
            {error && <div className="bg-red-900/50 border border-red-500 text-red-200 p-4 rounded-lg mb-6 flex items-center space-x-2"><AlertTriangleIcon className="w-5 h-5"/><span>{error}</span></div>}
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <button onClick={() => navigate('/')} className="text-brand-light hover:text-brand-cyan flex items-center transition-colors">
                    <ChevronLeftIcon className="w-5 h-5 mr-1"/> Painel Principal
                </button>
                <div className="flex flex-wrap sm:flex-nowrap gap-2 w-full sm:w-auto justify-end">
                    <button onClick={handleDelete} className="flex-1 sm:flex-none justify-center items-center px-4 py-2 bg-brand-primary border border-red-500/50 rounded-lg text-red-500 hover:bg-red-500/10 transition-all text-sm font-semibold flex">
                        <TrashIcon className="w-4 h-4 mr-2"/> <span className="hidden sm:inline">Excluir</span>
                    </button>
                    <button onClick={() => setShowAudit(true)} className="flex-1 sm:flex-none justify-center items-center px-4 py-2 bg-brand-primary border border-brand-accent/50 rounded-lg text-brand-cyan hover:bg-brand-accent/20 transition-all text-sm font-semibold flex">
                        <ClipboardListIcon className="w-4 h-4 mr-2"/> Cadeia de Custódia
                    </button>
                    <button onClick={() => { logEvent('EXPORT', 'Geração de Laudo Técnico PDF'); generatePdfReport(record); }} className="w-full sm:w-auto mt-2 sm:mt-0 justify-center items-center px-4 py-2 bg-blue-600 rounded-lg text-white hover:bg-blue-700 transition-all shadow-lg text-sm font-semibold flex">
                        <DocumentReportIcon className="w-4 h-4 mr-2"/> Gerar Laudo
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Metadados e Integridade */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20 shadow-xl">
                        <h3 className="text-xs font-bold text-brand-light mb-4 tracking-widest uppercase flex items-center">
                            <FingerPrintIcon className="w-4 h-4 mr-2 text-brand-cyan"/> Selagem Criptográfica
                        </h3>
                        <div className="space-y-4">
                            <div className="bg-brand-primary p-3 rounded-lg border border-brand-accent/10">
                                <p className="text-[10px] text-brand-cyan mb-1 font-mono font-bold uppercase tracking-widest">Hash SHA-256 Matriz</p>
                                <p className="text-[11px] font-mono break-all text-white/90 leading-tight">{record.forensicData.integrityHash}</p>
                            </div>
                            <div className="bg-brand-primary p-3 rounded-lg border border-brand-accent/10">
                                <p className="text-[10px] text-brand-light mb-1 font-mono font-bold uppercase tracking-widest">Hash SHA-256 Cópia</p>
                                <p className="text-[11px] font-mono break-all text-white/90 leading-tight">{record.forensicData.forensicCopyHash || 'AGUARDANDO PROCESSAMENTO'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20">
                        <h3 className="text-xs font-bold text-brand-light mb-4 tracking-widest uppercase">Parâmetros de Coleta</h3>
                        <div className="space-y-3 text-sm">
                            <p className="flex justify-between">
                                <span className="text-brand-light">Início:</span>
                                <span className="text-brand-text font-mono">{formatTimestamp(record.timestamp)}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-brand-light">Base Legal:</span>
                                <span className="text-brand-cyan font-bold">{record.forensicData.legalBasis}</span>
                            </p>
                        </div>
                    </div>

                    {/* Exibição dos Parâmetros de Hardware */}
                    {record.recordingSettings && (
                        <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20">
                            <h3 className="text-xs font-bold text-brand-light mb-4 tracking-widest uppercase flex items-center">
                                <CogIcon className="w-4 h-4 mr-2 text-brand-cyan"/> Hardware & DSP
                            </h3>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div className="bg-brand-primary p-2 rounded">
                                    <span className="text-brand-light block text-[10px] uppercase">Sample Rate</span>
                                    <span className="font-mono font-bold text-white">{record.recordingSettings.sampleRate / 1000} kHz</span>
                                </div>
                                <div className="bg-brand-primary p-2 rounded">
                                    <span className="text-brand-light block text-[10px] uppercase">Bit Depth</span>
                                    <span className="font-mono font-bold text-white">{record.recordingSettings.bitDepth}-bit</span>
                                </div>
                                <div className="bg-brand-primary p-2 rounded">
                                    <span className="text-brand-light block text-[10px] uppercase">Canais</span>
                                    <span className="font-mono font-bold text-white">{record.recordingSettings.channels === 1 ? 'Mono' : 'Estéreo'}</span>
                                </div>
                                <div className="bg-brand-primary p-2 rounded">
                                    <span className="text-brand-light block text-[10px] uppercase">Ganho (Amp)</span>
                                    <span className="font-mono font-bold text-brand-cyan">{record.recordingSettings.gain}x</span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="bg-brand-primary/50 p-4 rounded-xl border border-red-500/20">
                        <p className="text-[10px] text-red-300 font-bold uppercase mb-2 flex items-center">
                            <AlertTriangleIcon className="w-3 h-3 mr-1"/> Limitações Técnicas Declaradas
                        </p>
                        <p className="text-[10px] text-brand-light italic leading-relaxed">
                            A transcrição e diarização são automáticas e probabilísticas. Este documento não substitui a perícia oficial em caso de dúvida sobre a identidade biométrica dos interlocutores.
                        </p>
                    </div>

                    <ForensicPlayer audioBlob={record.audioBlob} duration={record.duration} />
                </div>

                {/* Resultados Periciais */}
                <div className="lg:col-span-8 space-y-6">
                    <div className="bg-brand-secondary p-8 rounded-xl border border-brand-accent/20 shadow-2xl min-h-[400px]">
                        <h1 className="text-2xl font-bold mb-8 text-brand-text border-b border-brand-accent/30 pb-4">{record.name}</h1>
                        
                        {record.forensicData.transcript ? (
                            <div className="space-y-10">
                                <section>
                                    <h3 className="text-brand-cyan font-bold mb-4 uppercase text-xs tracking-widest flex items-center">
                                        <AnalyzeIcon className="w-4 h-4 mr-2"/> Transcrição e Diarização Técnica
                                    </h3>
                                    <div className="text-sm text-brand-light whitespace-pre-wrap leading-relaxed bg-brand-primary/40 p-6 rounded-lg font-serif border-l-4 border-brand-cyan/40">
                                        {record.forensicData.transcript}
                                    </div>
                                </section>

                                <section>
                                    <h3 className="text-brand-cyan font-bold mb-4 uppercase text-xs tracking-widest flex items-center">
                                        <DocumentReportIcon className="w-4 h-4 mr-2"/> Parecer e Conclusão Técnica
                                    </h3>
                                    <div className="text-sm text-brand-light leading-relaxed prose prose-invert max-w-none">
                                        {record.forensicData.analysis}
                                    </div>
                                </section>
                            </div>
                        ) : (
                            <div className="h-[300px] flex flex-col items-center justify-center text-center space-y-6">
                                <div className="p-8 bg-brand-primary rounded-full animate-pulse border-2 border-brand-cyan/20">
                                    <FingerPrintIcon className="w-16 h-16 text-brand-accent opacity-50"/>
                                </div>
                                <div className="max-w-sm">
                                    <h3 className="text-xl font-bold text-brand-text mb-2">Análise Pendente</h3>
                                    <p className="text-sm text-brand-light mb-6">Inicie o processamento da Cópia Forense para gerar a transcrição e o laudo técnico.</p>
                                    <button 
                                        onClick={handleAnalyze} 
                                        disabled={isAnalyzing} 
                                        className="w-full bg-brand-cyan hover:opacity-90 text-brand-primary font-bold py-4 rounded-xl flex flex-col items-center justify-center space-y-1 transition-all transform active:scale-95 shadow-lg"
                                    >
                                        <div className="flex flex-row items-center space-x-3">
                                            <AnalyzeIcon className="w-6 h-6"/> 
                                            <span>{isAnalyzing ? 'PROCESSANDO CÓPIA FORENSE...' : 'EXECUTAR ANÁLISE PERICIAL'}</span>
                                        </div>
                                        {!isAnalyzing && (
                                            <span className="text-xs opacity-75 font-normal">
                                                Custo: {Math.max(10, Math.ceil((record.duration / 1000) / 5) * 10)} créditos
                                            </span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Modal de Auditoria - Cadeia de Custódia */}
            {showAudit && (
                <div className="fixed inset-0 z-50 bg-brand-primary/95 flex justify-center items-start p-4 sm:p-10 overflow-y-auto backdrop-blur-sm">
                    <div className="bg-brand-secondary w-full max-w-4xl rounded-2xl border border-brand-accent/30 shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-slide-up">
                        <div className="p-6 border-b border-brand-accent/20 flex justify-between items-center sticky top-0 bg-brand-secondary z-10 rounded-t-2xl">
                            <div>
                                <h2 className="text-2xl font-bold text-brand-text flex items-center">
                                    <ClipboardListIcon className="w-6 h-6 mr-2 text-brand-cyan"/> Cadeia de Custódia Digital
                                </h2>
                                <p className="text-xs text-brand-light">Registro Cronológico de Eventos (Append-Only)</p>
                            </div>
                            <button onClick={() => setShowAudit(false)} className="p-2 hover:bg-brand-accent/20 rounded-lg transition-colors">
                                <XIcon className="w-8 h-8 text-brand-light"/>
                            </button>
                        </div>
                        
                        <div className="p-8 space-y-8">
                            <div className="flex items-center space-x-4 p-4 bg-brand-primary/50 rounded-xl border border-brand-cyan/20">
                                <div className="p-3 bg-brand-cyan/10 rounded-lg">
                                    <CheckCircleIcon className="w-8 h-8 text-brand-cyan"/>
                                </div>
                                <div>
                                    <p className="text-xs text-brand-light uppercase font-bold tracking-widest">Certificação do Sistema</p>
                                    <p className="text-sm text-brand-text">Este objeto foi processado sob o protocolo <strong>AudioForense {record.forensicData.systemVersion}</strong>.</p>
                                </div>
                            </div>

                            <div className="relative border-l-2 border-brand-accent/30 ml-4 space-y-10 pl-8 pb-10">
                                {record.forensicData.auditTrail.map((log) => (
                                    <div key={log.id} className="relative">
                                        <div className="absolute -left-[41px] top-1 w-5 h-5 rounded-full bg-brand-primary border-2 border-brand-cyan shadow-[0_0_10px_rgba(0,245,212,0.4)]"></div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] text-brand-light font-bold uppercase tracking-tighter">{formatTimestamp(log.timestamp)}</p>
                                            <p className="font-bold text-brand-cyan text-sm">{log.event}</p>
                                            <p className="text-brand-text text-sm leading-relaxed">{log.description}</p>
                                            <p className="text-[10px] text-brand-light italic">Responsável: {log.userAction}</p>
                                            {log.hashSnapshot && (
                                                <div className="mt-2 p-2 bg-black/30 rounded border border-white/5">
                                                    <p className="text-[9px] font-mono text-brand-light break-all leading-tight">SHA-256: {log.hashSnapshot}</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
