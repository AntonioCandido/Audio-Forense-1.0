
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllRecords } from '../services/db';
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
                 <div className={`mt-2 text-xs font-semibold py-1 px-2 rounded-full inline-block ${record.forensicData ? 'bg-green-500 text-white' : 'bg-yellow-500 text-black'}`}>
                    {record.forensicData ? 'Analisado' : 'Pendente'}
                </div>
            </div>
        </div>
    );
};

export const Dashboard: React.FC = () => {
    const [records, setRecords] = useState<AudioRecord[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const fetchRecords = async () => {
            const allRecords = await getAllRecords();
            setRecords(allRecords);
        };
        fetchRecords();
    }, []);

    const filteredRecords = useMemo(() => {
        return records.filter(record =>
            record.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [records, searchTerm]);

    return (
        <div className="animate-fade-in">
            <div className="mb-6 bg-brand-secondary p-4 rounded-lg shadow-lg">
                 <div className="relative">
                    <input
                        type="text"
                        placeholder="Pesquisar por nome do caso..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-brand-primary border-2 border-brand-accent rounded-lg py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-brand-cyan focus:border-transparent"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light">
                        <SearchIcon className="w-5 h-5"/>
                    </div>
                 </div>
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
                    <p className="mt-2 text-brand-light">Clique no botão de adição para iniciar uma nova coleta de áudio forense.</p>
                    <button 
                        onClick={() => navigate('/record')}
                        className="mt-6 bg-brand-cyan text-brand-primary font-bold py-3 px-6 rounded-lg hover:opacity-90 transition-opacity"
                    >
                        Nova Gravação
                    </button>
                </div>
            )}
        </div>
    );
};
