
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getRecord, updateRecord, deleteRecord } from '../services/db';
import { AudioRecord } from '../types';
import { generateForensicAnalysis } from '../services/geminiService';
import { generatePdfReport } from '../services/reportService';
import { getAddressFromCoordinates } from '../services/geolocationService';
import { logTranscriptionEvent } from '../services/loggingService';
import { ClockIcon, LocationMarkerIcon, DocumentReportIcon, TrashIcon, AnalyzeIcon, ChevronLeftIcon, AlertTriangleIcon, FingerPrintIcon, XIcon, CogIcon, CheckCircleIcon } from './Icons';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

interface CaseDetailProps {
    useCredit: () => boolean;
}

// Helper to calculate SHA-256 hash
const calculateHash = async (blob: Blob): Promise<string> => {
    const buffer = await blob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export const CaseDetail: React.FC<CaseDetailProps> = ({ useCredit }) => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [record, setRecord] = useState<AudioRecord | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [address, setAddress] = useState<string>('Obtendo endereço...');
    const [analysisTokenCount, setAnalysisTokenCount] = useState<number | null>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    
    const fetchRecordData = useCallback(async () => {
        if (!id) return;
        try {
            const fetchedRecord = await getRecord(id);
            if (fetchedRecord) {
                setRecord(fetchedRecord);
            } else {
                setError("Gravação não encontrada.");
            }
        } catch (err) {
            setError("Falha ao carregar a gravação.");
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchRecordData();
    }, [fetchRecordData]);

    useEffect(() => {
        if (record?.geolocation) {
            getAddressFromCoordinates(
                record.geolocation.latitude,
                record.geolocation.longitude
            ).then(fetchedAddress => {
                setAddress(fetchedAddress);
            });
        } else if (record) { 
            setAddress("Geolocalização não disponível");
        }
    }, [record]);
    
    const handleAnalyze = async () => {
        if (!record) return;
        if (!useCredit()) {
            alert("Créditos insuficientes para realizar a análise.");
            return;
        }

        setIsAnalyzing(true);
        setError(null);

        try {
            const { transcript, analysis, tokenCount } = await generateForensicAnalysis(
                record.audioBlob,
                record.duration,
                record.timestamp,
                record.geolocation
            );
            
            const integrityHash = await calculateHash(record.audioBlob);

            const updatedRecord: AudioRecord = {
                ...record,
                forensicData: { transcript, analysis, integrityHash },
            };
            await updateRecord(updatedRecord);
            setRecord(updatedRecord);
            
            // Log the transcription event after successful analysis
            await logTranscriptionEvent({
                caseName: updatedRecord.name,
                audioDuration: updatedRecord.duration,
                tokensConsumed: tokenCount,
            });

            setAnalysisTokenCount(tokenCount);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Ocorreu um erro desconhecido durante a análise.");
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleDelete = async () => {
        if (record && window.confirm(`Tem certeza que deseja excluir o caso "${record.name}"? Esta ação não pode ser desfeita.`)) {
            try {
                await deleteRecord(record.id);
                navigate('/');
            } catch (err) {
                setError("Falha ao excluir a gravação.");
            }
        }
    };

    if (isLoading) return <div className="text-center p-8">Carregando detalhes do caso...</div>;
    if (error) return <div className="text-center p-8 text-red-400">{error}</div>;
    if (!record) return <div className="text-center p-8">Caso não encontrado.</div>;

    const audioUrl = URL.createObjectURL(record.audioBlob);
    
    return (
        <>
            <div className="bg-brand-secondary p-4 sm:p-6 rounded-lg shadow-xl relative">
                <button onClick={() => navigate('/')} className="absolute top-4 left-4 flex items-center text-brand-light hover:text-brand-cyan transition-colors">
                    <ChevronLeftIcon className="w-6 h-6" />
                    <span className="ml-1 hidden sm:inline">Voltar ao Painel</span>
                </button>
                <button 
                    onClick={() => navigate('/')} 
                    className="absolute top-4 right-4 text-brand-light hover:text-white transition-colors"
                    aria-label="Fechar"
                >
                    <XIcon className="w-6 h-6" />
                </button>
                <h2 className="text-2xl sm:text-3xl font-bold text-center mb-6 text-brand-text">{record.name}</h2>
                
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Details & Actions */}
                    <div className="lg:col-span-1 space-y-4">
                        <div className="bg-brand-primary p-4 rounded-lg">
                            <h3 className="font-semibold mb-2 border-b border-brand-accent pb-2">Metadados</h3>
                            <div className="text-sm space-y-2 text-brand-light">
                            <p className="flex items-center"><ClockIcon className="w-4 h-4 mr-2 text-brand-cyan" /> {formatTimestamp(record.timestamp)}</p>
                            <p><strong>Duração:</strong> {formatDurationFromMs(record.duration * 1000)}</p>
                            </div>
                        </div>
                        <div className="bg-brand-primary p-4 rounded-lg">
                            <h3 className="font-semibold mb-2 border-b border-brand-accent pb-2">Geolocalização</h3>
                            {record.geolocation ? (
                                <div className="text-sm space-y-1 text-brand-light">
                                    <p className="flex items-center"><LocationMarkerIcon className="w-4 h-4 mr-2 text-brand-cyan" /> <strong>Lat:</strong> {record.geolocation.latitude.toFixed(5)}</p>
                                    <p className="ml-6"><strong>Lon:</strong> {record.geolocation.longitude.toFixed(5)}</p>
                                    <p className="ml-6"><strong>Precisão:</strong> {record.geolocation.accuracy.toFixed(1)}m</p>
                                    <p className="ml-6 mt-2 pt-2 border-t border-brand-accent/50">
                                        <strong>Endereço Aprox.:</strong><br />
                                        {address}
                                    </p>
                                </div>
                            ) : <p className="text-sm text-brand-light">Não disponível</p>}
                        </div>
                        {record.recordingSettings && (
                            <div className="bg-brand-primary p-4 rounded-lg">
                                <h3 className="font-semibold mb-2 border-b border-brand-accent pb-2 flex items-center">
                                    <CogIcon className="w-5 h-5 mr-2 text-brand-cyan" />
                                    Configurações de Gravação
                                </h3>
                                <div className="text-sm space-y-1 text-brand-light">
                                    <p><strong>Ganho:</strong> {record.recordingSettings.gain}x</p>
                                    <p><strong>Taxa de Amostragem:</strong> {record.recordingSettings.sampleRate / 1000} kHz</p>
                                    <p><strong>Profundidade de Bits:</strong> {record.recordingSettings.bitDepth}-bit</p>
                                    <p><strong>Canais:</strong> {record.recordingSettings.channels === 1 ? 'Mono' : 'Estéreo'}</p>
                                </div>
                            </div>
                        )}
                        <audio ref={audioRef} src={audioUrl} controls className="w-full"></audio>
                        <div className="flex flex-col space-y-2">
                            {record.forensicData ? (
                                <button onClick={() => generatePdfReport(record)} className="w-full flex justify-center items-center bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">
                                    <DocumentReportIcon className="w-5 h-5 mr-2" /> Gerar Relatório PDF
                                </button>
                            ) : (
                                <button onClick={handleAnalyze} disabled={isAnalyzing} className="w-full flex justify-center items-center bg-brand-cyan hover:opacity-90 text-brand-primary font-bold py-2 px-4 rounded-lg transition-colors disabled:bg-gray-500">
                                    <AnalyzeIcon className="w-5 h-5 mr-2" /> {isAnalyzing ? 'Analisando...' : 'Analisar Áudio (1 Crédito)'}
                                </button>
                            )}
                            <button onClick={handleDelete} className="w-full flex justify-center items-center bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">
                                <TrashIcon className="w-5 h-5 mr-2" /> Excluir Caso
                            </button>
                        </div>
                    </div>

                    {/* Right Column: Analysis */}
                    <div className="lg:col-span-2 bg-brand-primary p-4 rounded-lg">
                        {isAnalyzing && <div className="text-center p-8">Analisando... Por favor, aguarde.</div>}
                        {error && !isAnalyzing && <div className="bg-red-900/50 border border-red-500 text-red-300 p-3 rounded-lg flex items-center space-x-2"><AlertTriangleIcon className="w-5 h-5"/><span>{error}</span></div>}
                        
                        {record.forensicData ? (
                            <div className="space-y-6">
                                <div>
                                    <h3 className="text-lg sm:text-xl font-semibold mb-2 text-brand-cyan">Transcrição</h3>
                                    <p className="text-brand-light whitespace-pre-wrap leading-relaxed">{record.forensicData.transcript}</p>
                                </div>
                                <div>
                                    <h3 className="text-lg sm:text-xl font-semibold mb-2 text-brand-cyan">Análise Técnica</h3>
                                    <p className="text-brand-light whitespace-pre-wrap leading-relaxed">{record.forensicData.analysis}</p>
                                </div>
                                <div>
                                    <h3 className="text-lg sm:text-xl font-semibold mb-2 text-brand-cyan flex items-center"><FingerPrintIcon className="w-5 h-5 mr-2"/>Cadeia de Custódia</h3>
                                    <p className="text-xs text-brand-light break-all"><strong>Hash SHA-256:</strong> {record.forensicData.integrityHash}</p>
                                </div>
                            </div>
                        ) : (
                            !isAnalyzing && 
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <AnalyzeIcon className="w-16 h-16 text-brand-accent"/>
                                <h3 className="mt-4 text-lg sm:text-xl font-semibold">Análise Pendente</h3>
                                <p className="text-brand-light mt-2">Clique no botão "Analisar Áudio" para gerar a transcrição e o relatório técnico forense.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {analysisTokenCount !== null && (
                <div 
                    className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
                    onClick={() => setAnalysisTokenCount(null)}
                >
                    <div 
                        className="bg-brand-secondary p-6 rounded-lg shadow-lg w-full max-w-md relative animate-fade-in text-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <CheckCircleIcon className="w-16 h-16 text-green-400 mx-auto mb-4" />
                        <h2 className="text-2xl font-bold mb-2">Análise Concluída</h2>
                        <p className="text-brand-light mb-6">
                            A análise forense do áudio foi finalizada com sucesso.
                        </p>
                        <div className="bg-brand-primary p-4 rounded-lg inline-block mb-6">
                            <p className="text-lg">Tokens utilizados: <span className="font-bold text-brand-cyan">{analysisTokenCount}</span></p>
                        </div>
                        <button
                            onClick={() => setAnalysisTokenCount(null)}
                            className="w-full bg-brand-cyan hover:opacity-90 text-brand-primary font-bold py-3 px-4 rounded-lg transition-opacity"
                        >
                            OK
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};