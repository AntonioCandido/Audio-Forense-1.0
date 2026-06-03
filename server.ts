import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { MercadoPagoConfig, Payment } from 'mercadopago';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In-memory mock database
const db = {
  users: new Map<string, any>(),
  transactions: new Map<string, any>()
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cors());

  // Initialize Mock User
  db.users.set('user_123', { id: 'user_123', balance: 0 });

  // Configure Mercado Pago
  const client = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN || 'TEST-0000000000000000-000000-00000000000000000000000000000000-000000000' });
  const paymentAPI = new Payment(client);

  app.post('/api/coupons/redeem', async (req, res) => {
    const { userId, couponCode } = req.body;
    const user = db.users.get(userId);
    
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    let couponAmount = 0;
    const code = couponCode.toUpperCase().trim();
    if (code === 'TESTE10') {
      couponAmount = 10;
    } else if (code === 'PROMO50') {
      couponAmount = 50;
    }

    if (couponAmount > 0) {
      user.balance += couponAmount;
      
      const transactionId = uuidv4();
      db.transactions.set(transactionId, {
        id: transactionId,
        user_id: userId,
        amount: couponAmount,
        type: 'coupon_redemption',
        status: 'completed',
        payment_method: 'Cupom Promocional',
        external_id: null,
        external_reference: code,
        description: `Resgate de Cupom: ${code}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      
      return res.json({ success: true, amount: couponAmount, newBalance: user.balance });
    } else {
      return res.status(400).json({ error: 'Cupom inválido ou expirado' });
    }
  });

  // 1. Endpoint de Redirecionamento (Buy Credits)
  app.get('/api/mercadopago/buy-credits', async (req, res) => {
    const userId = req.query.user_id as string || 'user_123';
    const packageId = req.query.package_id as string || 'credits_50';
    
    let amount = 6.00;
    let mpLink = 'https://mpago.la/1amy2KF';
    
    if (packageId === 'credits_10') {
      amount = 5.00;
      mpLink = 'https://mpago.la/2yFYXbj';
    } else if (packageId === 'credits_100') {
      amount = 7.00;
      mpLink = 'https://mpago.la/15riqkn';
    }
    
    // Generate external reference for reconciliation
    const externalReference = uuidv4();
    const transactionId = uuidv4();

    // Create pending transaction
    db.transactions.set(externalReference, {
      id: transactionId,
      user_id: userId,
      amount: amount,
      type: 'credit_purchase',
      status: 'pending',
      payment_method: 'Mercado Pago Checkout',
      external_id: null,
      external_reference: externalReference,
      description: `Purchase of ${packageId}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    const redirectUrl = `${mpLink}?external_reference=${externalReference}`;
    
    res.redirect(redirectUrl);
  });

  // 2. Endpoint de Webhook (Processamento de pagamento)
  app.post('/api/webhooks/mercadopago', async (req, res) => {
    try {
        console.log('Webhook requested:', req.body);
        
        const paymentId = req.query.id || req.body?.data?.id || req.body?.id;

        if (!paymentId) {
            return res.status(200).send('OK');
        }

        const paymentInfo = await paymentAPI.get({ id: paymentId });
        
        const status = paymentInfo.status; 
        const externalReference = paymentInfo.external_reference;
        
        if (externalReference && typeof externalReference === 'string') {
           const transaction = db.transactions.get(externalReference);
           
           if (!transaction) {
               return res.status(404).send('Transaction not found');
           }

           if (status === 'approved' && transaction.status !== 'completed') {
                transaction.status = 'completed';
                transaction.external_id = paymentId;
                transaction.updated_at = new Date().toISOString();
                
                const user = db.users.get(transaction.user_id);
                if (user) {
                    user.balance += transaction.amount;
                }
           } else {
               let targetStatus = status === 'rejected' ? 'failed' : status;
               transaction.status = targetStatus;
               transaction.external_id = paymentId;
               transaction.updated_at = new Date().toISOString();
           }
        }

        res.status(200).send('OK');
    } catch (error) {
        console.error('Webhook error:', error);
        res.status(500).send('Error');
    }
  });

  // Get user balance endpoint
  app.get('/api/user/:id', async (req, res) => {
      const user = db.users.get(req.params.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json(user);
  });

  // Get user transactions endpoint
  app.get('/api/user/:id/transactions', async (req, res) => {
      const transactions = Array.from(db.transactions.values())
          .filter(t => t.user_id === req.params.id)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json(transactions);
  });

  // Vite Middleware for Development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
