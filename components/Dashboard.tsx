
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AudioRecord } from '../types';
import { MicIcon, SearchIcon, CaseIcon, ClockIcon } from './Icons';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

const RecordCard: React.FC<{ record: AudioRecord }> = ({ record }) => {
    const navigate = useNavigate();

    return (
        <div
            onClick={() => navigate(`/case/${record.id}`)}
            className="bg-brand-secondary hover:bg-brand-accent rounded-lg p-4 cursor-pointer transition-all duration-300 flex items-start space-x-4"
        >
            <div className="bg-brand-primary p-3 rounded-full">
                <CaseIcon className="w-6 h-6 text-brand-cyan" />
            </div>
            <div className="flex-grow">
                <h3 className="font-bold text-lg text-brand-text">{record.name}</h3>
                <div className="text-sm text-brand-light mt-1 flex items-center space-x-2">
                    <ClockIcon className="w-4 h-4" />
                    <span>{formatTimestamp(record.timestamp)}</span>
                </div>
                <div className="text-xs text-brand-light mt-1">
                    Duração: {formatDurationFromMs(record.duration * 1000)}
                </div>
                 <div className={`mt-2 text-xs font-semibold py-1 px-2 rounded-full inline-block ${record.forensicData.transcript ? 'bg-green-500 text-white' : 'bg-yellow-500 text-black'}`}>
                    {record.forensicData.transcript ? 'Analisado' : 'Pendente'}
                </div>
            </div>
        </div>
    );
};

export const Dashboard: React.FC = () => {
    const { records } = useApp();
    const [searchTerm, setSearchTerm] = useState('');
    const navigate = useNavigate();

    const stats = useMemo(() => {
        const totalDuration = records.reduce((acc, rec) => acc + rec.duration, 0);
        const analyzed = records.filter(r => r.forensicData.transcript).length;
        return {
            total: records.length,
            duration: totalDuration,
            analyzed: analyzed
        };
    }, [records]);

    const filteredRecords = useMemo(() => {
        return records.filter(record =>
            record.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            record.id.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [records, searchTerm]);

    return (
        <div className="animate-fade-in space-y-6">
            {/* KPI Section */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20 flex flex-col justify-center items-center text-center">
                    <p className="text-xs text-brand-light uppercase tracking-widest font-bold mb-1">Total de Casos</p>
                    <p className="text-3xl font-mono text-brand-cyan font-bold">{stats.total}</p>
                </div>
                <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20 flex flex-col justify-center items-center text-center">
                    <p className="text-xs text-brand-light uppercase tracking-widest font-bold mb-1">Horas de Áudio</p>
                    <p className="text-3xl font-mono text-brand-text font-bold">{(stats.duration / 3600).toFixed(2)}h</p>
                </div>
                <div className="bg-brand-secondary p-5 rounded-xl border border-brand-accent/20 flex flex-col justify-center items-center text-center">
                    <p className="text-xs text-brand-light uppercase tracking-widest font-bold mb-1">Laudos Concluídos</p>
                    <div className="flex items-baseline space-x-2">
                        <p className="text-3xl font-mono text-brand-text font-bold">{stats.analyzed}</p>
                        <p className="text-xs text-brand-light">/ {stats.total}</p>
                    </div>
                </div>
            </div>

            <div className="bg-brand-secondary p-4 rounded-lg shadow-lg flex flex-col sm:flex-row sm:items-center space-y-4 sm:space-y-0 sm:space-x-4">
                 <div className="relative flex-grow">
                    <input
                        type="text"
                        placeholder="Pesquisar por identificador ou hash..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-brand-primary border-2 border-brand-accent/50 rounded-lg py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-brand-cyan transition-all text-sm"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light">
                        <SearchIcon className="w-5 h-5"/>
                    </div>
                 </div>
                 <button 
                    onClick={() => navigate('/record')}
                    className="bg-brand-cyan text-brand-primary font-bold py-2.5 px-6 rounded-lg hover:opacity-90 transition-all flex items-center justify-center shadow-[0_0_15px_rgba(0,245,212,0.2)]"
                >
                    <MicIcon className="w-5 h-5 mr-2"/> Nova Coleta de Áudio
                </button>
            </div>

            {filteredRecords.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredRecords.map(record => (
                        <RecordCard key={record.id} record={record} />
                    ))}
                </div>
            ) : (
                <div className="text-center py-16 px-6 bg-brand-secondary rounded-lg">
                    <MicIcon className="w-16 h-16 mx-auto text-brand-accent" />
                    <h2 className="mt-4 text-xl sm:text-2xl font-bold">Nenhuma gravação encontrada</h2>
                    <p className="mt-2 text-brand-light">Inicie uma nova coleta de áudio forense no menu acima.</p>
                </div>
            )}
        </div>
    );
};
