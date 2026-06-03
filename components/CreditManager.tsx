
import React, { useState, useEffect } from 'react';
import { WalletIcon, CheckCircleIcon, XIcon } from './Icons';

interface CreditManagerProps {
    addCredits: (amount: number) => void;
    currentCredits: number;
    onClose: () => void;
}

const creditPackages = [
    { amount: 10, price: '5,00', popular: false },
    { amount: 50, price: '6,00', popular: true },
    { amount: 100, price: '7,00', popular: false },
];

export const CreditManager: React.FC<CreditManagerProps> = ({ addCredits, currentCredits, onClose }) => {
    const [purchaseMessage, setPurchaseMessage] = useState<string | null>(null);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [couponCode, setCouponCode] = useState('');
    const [couponMessage, setCouponMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

    const fetchTransactions = async () => {
        try {
            const response = await fetch('/api/user/user_123/transactions');
            if (response.ok) {
                const data = await response.json();
                setTransactions(data);
            }
        } catch (err) {
            console.error("Could not fetch transactions", err);
        }
    };

    useEffect(() => {
        const interval = setInterval(fetchTransactions, 5000);
        fetchTransactions();

        return () => clearInterval(interval);
    }, []);

    const handlePurchase = (amount: number) => {
        // Redireciona para a rota do backend que cria a transação e envia para o Mercado Pago abrindo em nova guia
        const packageId = `credits_${amount}`;
        const userId = 'user_123'; // Usuário mockado conforme exemplo
        window.open(`/api/mercadopago/buy-credits?user_id=${userId}&package_id=${packageId}`, '_blank');
    };

    const handleRedeemCoupon = async () => {
        if (!couponCode.trim()) return;
        try {
            const response = await fetch('/api/coupons/redeem', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: 'user_123', couponCode: couponCode.trim() })
            });
            
            const data = await response.json();
            if (response.ok) {
                setCouponMessage({ type: 'success', text: `${data.amount} créditos adicionados com sucesso!` });
                fetchTransactions();
                addCredits(data.amount);
                setCouponCode('');
            } else {
                setCouponMessage({ type: 'error', text: data.error || 'Erro ao resgatar cupom' });
            }
            setTimeout(() => setCouponMessage(null), 3000);
        } catch (err) {
            setCouponMessage({ type: 'error', text: 'Erro de conexão' });
            setTimeout(() => setCouponMessage(null), 3000);
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <div 
                className="bg-brand-secondary p-6 rounded-lg shadow-lg w-full max-w-4xl h-auto max-h-[90vh] overflow-y-auto relative animate-fade-in"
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {creditPackages.map((pkg) => (
                        <div key={pkg.amount} className={`bg-brand-primary p-6 rounded-lg border-2 ${pkg.popular ? 'border-brand-cyan' : 'border-brand-accent'} flex flex-col items-center relative`}>
                            {pkg.popular && <span className="absolute -top-3 bg-brand-cyan text-brand-primary text-xs font-bold px-3 py-1 rounded-full">MAIS POPULAR</span>}
                            <h3 className="text-xl sm:text-2xl font-bold">{pkg.amount} Créditos</h3>
                            <p className="text-3xl sm:text-4xl font-bold my-4">R$ <span className="text-brand-cyan">{pkg.price}</span></p>
                            <p className="text-brand-light text-sm mb-6">(Pagamento via Cartão, PIX, PayPal)</p>
                            <button onClick={() => handlePurchase(pkg.amount)} className="w-full bg-brand-cyan hover:opacity-90 text-brand-primary font-bold py-3 px-4 rounded-lg transition-opacity">
                                Adicionar Créditos
                            </button>
                        </div>
                    ))}
                </div>

                <div className="bg-brand-primary rounded-lg p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex-1 w-full relative">
                        <input
                            type="text"
                            placeholder="Possui um cupom de desconto?"
                            value={couponCode}
                            onChange={(e) => setCouponCode(e.target.value)}
                            className="w-full bg-brand-secondary border border-brand-accent rounded-lg px-4 py-3 text-white placeholder-brand-light focus:outline-none focus:border-brand-cyan"
                            onKeyDown={(e) => e.key === 'Enter' && handleRedeemCoupon()}
                        />
                        {couponMessage && (
                            <span className={`absolute left-0 -bottom-6 text-sm ${couponMessage.type === 'success' ? 'text-green-500' : 'text-red-500'}`}>
                                {couponMessage.text}
                            </span>
                        )}
                    </div>
                    <button 
                        onClick={handleRedeemCoupon}
                        disabled={!couponCode.trim()}
                        className="w-full sm:w-auto bg-brand-accent hover:bg-opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg transition-colors whitespace-nowrap"
                    >
                        Resgatar Cupom
                    </button>
                </div>

                {transactions.length > 0 && (
                    <div className="mt-8 bg-brand-primary rounded-lg p-4 max-h-64 overflow-y-auto">
                        <h3 className="text-xl font-bold mb-4">Histórico de Transações</h3>
                        <div className="space-y-4">
                            {transactions.map(tx => (
                                <div key={tx.id} className="flex justify-between items-center border-b border-brand-accent pb-2">
                                    <div>
                                        <p className="font-semibold">{tx.description}</p>
                                        <p className="text-xs text-brand-light">{new Date(tx.created_at).toLocaleString()}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-brand-cyan">R$ {tx.amount.toFixed(2)}</p>
                                        <p className={`text-xs font-bold uppercase ${
                                            tx.status === 'completed' || tx.status === 'approved' ? 'text-green-500' :
                                            tx.status === 'failed' || tx.status === 'rejected' ? 'text-red-500' :
                                            'text-yellow-500'
                                        }`}>
                                            {tx.status === 'completed' || tx.status === 'approved' ? 'Aprovado' : 
                                             tx.status === 'failed' || tx.status === 'rejected' ? 'Falhou' : 
                                             tx.status}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
