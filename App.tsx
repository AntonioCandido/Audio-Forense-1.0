
import React, { useState, useCallback, createContext, useContext, useEffect } from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { RecordView } from './components/RecordView';
import { CaseDetail } from './components/CaseDetail';
import { CreditManager } from './components/CreditManager';
import { LogViewer } from './components/LogViewer';
import { SettingsModal } from './components/SettingsModal';
import { PlusIcon, HomeIcon, WalletIcon } from './components/Icons';
import { AudioRecord, TranscriptionLog } from './types';

// Context definition for Records and Logs (No DB version)
interface AppContextType {
    records: AudioRecord[];
    logs: TranscriptionLog[];
    credits: number;
    addRecord: (record: AudioRecord) => void;
    updateRecord: (record: AudioRecord) => void;
    deleteRecord: (id: string) => void;
    addLog: (log: TranscriptionLog) => void;
    addCredits: (amount: number) => void;
    useCredit: (amount: number) => boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
    const context = useContext(AppContext);
    if (!context) throw new Error('useApp must be used within AppProvider');
    return context;
};

const AppContent: React.FC = () => {
    const [records, setRecords] = useState<AudioRecord[]>([]);
    const [logs, setLogs] = useState<TranscriptionLog[]>([]);
    const [credits, setCredits] = useState(() => {
        const saved = localStorage.getItem('af_credits');
        return saved ? parseInt(saved, 10) : 10;
    });
    
    // Polling backend to sync balance from Mercado Pago webhook logic
    useEffect(() => {
        const fetchBalance = async () => {
            try {
                const response = await fetch('/api/user/user_123');
                if (response.ok) {
                    const data = await response.json();
                    setCredits(data.balance);
                }
            } catch (err) {
                // Silently ignore if backend is not running or accessible
            }
        };

        // Poll every 5 seconds
        const interval = setInterval(fetchBalance, 5000);
        fetchBalance(); // initial fetch
        
        return () => clearInterval(interval);
    }, []);
    
    const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);
    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    // Persist credits
    useEffect(() => {
        localStorage.setItem('af_credits', credits.toString());
    }, [credits]);

    const addRecord = useCallback((record: AudioRecord) => {
        setRecords(prev => [record, ...prev]);
    }, []);

    const updateRecord = useCallback((record: AudioRecord) => {
        setRecords(prev => prev.map(r => r.id === record.id ? record : r));
    }, []);

    const deleteRecord = useCallback((id: string) => {
        setRecords(prev => prev.filter(r => r.id !== id));
    }, []);

    const addLog = useCallback((log: TranscriptionLog) => {
        setLogs(prev => [log, ...prev]);
    }, []);

    const addCredits = useCallback((amount: number) => {
        setCredits(prev => prev + amount);
    }, []);

    const useCredit = useCallback((amountToUse: number) => {
        if (credits >= amountToUse) {
            setCredits(prev => prev - amountToUse);
            return true;
        }
        return false;
    }, [credits]);

    const contextValue: AppContextType = {
        records,
        logs,
        credits,
        addRecord,
        updateRecord,
        deleteRecord,
        addLog,
        addCredits,
        useCredit
    };

    const BottomNavBar: React.FC = () => (
        <div className="fixed bottom-0 left-0 right-0 bg-brand-secondary border-t border-brand-accent p-2 flex justify-around items-center md:hidden z-50">
            <button onClick={() => navigate('/')} className={`flex flex-col items-center p-2 rounded-lg ${location.pathname === '/' ? 'text-brand-cyan' : 'text-brand-light'}`}>
                <HomeIcon className="w-6 h-6" />
                <span className="text-xs mt-1">Painel</span>
            </button>
            <button onClick={() => navigate('/record')} className="bg-brand-cyan text-brand-primary p-4 rounded-full shadow-lg -mt-8 border-4 border-brand-primary">
                <PlusIcon className="w-8 h-8" />
            </button>
            <button onClick={() => setIsCreditModalOpen(true)} className="flex flex-col items-center p-2 rounded-lg text-brand-light">
                <WalletIcon className="w-6 h-6" />
                <span className="text-xs mt-1">Créditos</span>
            </button>
        </div>
    );
    
    return (
        <AppContext.Provider value={contextValue}>
            <div className="min-h-screen bg-brand-primary flex flex-col">
                <Header 
                    credits={credits} 
                    onAddCreditsClick={() => setIsCreditModalOpen(true)} 
                    onOpenSettings={() => setIsSettingsModalOpen(true)}
                />
                <main className="flex-grow container mx-auto p-4 pb-24 md:pb-4">
                     <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/record" element={<RecordView />} />
                        <Route path="/case/:id" element={<CaseDetail useCredit={useCredit} />} />
                        <Route path="/logs" element={<LogViewer />} />
                    </Routes>
                </main>
                <BottomNavBar />
                {isCreditModalOpen && (
                    <CreditManager 
                        addCredits={addCredits} 
                        currentCredits={credits} 
                        onClose={() => setIsCreditModalOpen(false)} 
                    />
                )}
                {isSettingsModalOpen && (
                    <SettingsModal onClose={() => setIsSettingsModalOpen(false)} />
                )}
            </div>
        </AppContext.Provider>
    );
}

const App: React.FC = () => {
    return (
        <HashRouter>
            <AppContent />
        </HashRouter>
    );
};

export default App;
