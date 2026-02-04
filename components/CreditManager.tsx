
import React, { useState } from 'react';
import { WalletIcon, CheckCircleIcon, XIcon } from './Icons';

interface CreditManagerProps {
    addCredits: (amount: number) => void;
    currentCredits: number;
    onClose: () => void;
}

const creditPackages = [
    { amount: 10, price: '19.90', popular: false },
    { amount: 50, price: '89.90', popular: true },
    { amount: 100, price: '159.90', popular: false },
];

export const CreditManager: React.FC<CreditManagerProps> = ({ addCredits, currentCredits, onClose }) => {
    const [purchaseMessage, setPurchaseMessage] = useState<string | null>(null);

    const handlePurchase = (amount: number) => {
        addCredits(amount);
        setPurchaseMessage(`${amount} créditos foram adicionados com sucesso!`);
        setTimeout(() => setPurchaseMessage(null), 3000);
    };

    return (
        <div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <div 
                className="bg-brand-secondary p-6 rounded-lg shadow-lg w-full max-w-4xl relative animate-fade-in"
                onClick={(e) => e.stopPropagation()}
            >
                <button 
                    onClick={onClose}
                    className="absolute top-4 right-4 text-brand-light hover:text-white transition-colors"
                    aria-label="Fechar"
                >
                    <XIcon className="w-6 h-6" />
                </button>

                <h2 className="text-2xl sm:text-3xl font-bold text-center mb-2">Gerenciar Créditos</h2>
                <p className="text-center text-brand-light mb-8">Cada crédito permite uma análise forense completa de um áudio.</p>
                
                <div className="text-center mb-8">
                    <div className="inline-flex items-center bg-brand-primary p-4 rounded-lg">
                        <WalletIcon className="w-8 h-8 text-brand-cyan mr-4" />
                        <div>
                            <p className="text-brand-light text-sm">Saldo Atual</p>
                            <p className="text-2xl sm:text-3xl font-bold">{currentCredits} créditos</p>
                        </div>
                    </div>
                </div>

                {purchaseMessage && (
                    <div className="bg-green-500 text-white p-3 rounded-lg mb-6 flex items-center justify-center space-x-2">
                        <CheckCircleIcon className="w-5 h-5" />
                        <span>{purchaseMessage}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {creditPackages.map((pkg) => (
                        <div key={pkg.amount} className={`bg-brand-primary p-6 rounded-lg border-2 ${pkg.popular ? 'border-brand-cyan' : 'border-brand-accent'} flex flex-col items-center relative`}>
                            {pkg.popular && <span className="absolute -top-3 bg-brand-cyan text-brand-primary text-xs font-bold px-3 py-1 rounded-full">MAIS POPULAR</span>}
                            <h3 className="text-xl sm:text-2xl font-bold">{pkg.amount} Créditos</h3>
                            <p className="text-3xl sm:text-4xl font-bold my-4">R$ <span className="text-brand-cyan">{pkg.price}</span></p>
                            <p className="text-brand-light text-sm mb-6">(Pagamento simulado via Cartão, PIX, PayPal)</p>
                            <button onClick={() => handlePurchase(pkg.amount)} className="w-full bg-brand-cyan hover:opacity-90 text-brand-primary font-bold py-3 px-4 rounded-lg transition-opacity">
                                Adicionar Créditos
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
