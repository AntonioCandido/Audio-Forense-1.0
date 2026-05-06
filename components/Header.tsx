
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { WalletIcon, LogoIcon, CogIcon, ClipboardListIcon } from './Icons';

interface HeaderProps {
  credits: number;
  onAddCreditsClick: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ credits, onAddCreditsClick, onOpenSettings }) => {
  const navigate = useNavigate();

  return (
    <header className="bg-brand-secondary shadow-md sticky top-0 z-50">
      <div className="container mx-auto p-4 flex justify-between items-center">
        <div 
          className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => navigate('/')}
        >
          <LogoIcon className="w-8 h-8 text-brand-cyan" />
          <h1 className="text-xl md:text-2xl font-bold text-brand-text">
            Áudio Forense
          </h1>
        </div>
        <div className="hidden md:flex items-center space-x-4">
          <button onClick={onAddCreditsClick} className="flex items-center space-x-2 bg-brand-accent hover:bg-brand-light text-white font-semibold py-2 px-4 rounded-lg transition duration-300">
            <WalletIcon className="w-5 h-5" />
            <span>Créditos: {credits}</span>
          </button>
          <button onClick={() => navigate('/logs')} className="p-2 text-brand-light hover:text-brand-cyan transition-colors" aria-label="Ver Logs de Transcrição">
            <ClipboardListIcon className="w-6 h-6" />
          </button>
          <button onClick={onOpenSettings} className="p-2 text-brand-light hover:text-brand-cyan transition-colors" aria-label="Configurações">
            <CogIcon className="w-6 h-6" />
          </button>
        </div>
      </div>
    </header>
  );
};
