import express from 'express';
import { createServer as createViteServer } from 'vite';
import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import pino from 'pino';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import cors from 'cors';
import fs from 'fs';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// --- State ---
let qrCodeDataUrl: string | null = null;
let connectionStatus: string = 'INITIALIZING';
let sock: any = null;

// Simple in-memory inventory for the prototype
const inventory = [
  { id: '1', name: 'Premium Wireless Headphones', price: 150, stock: 10, description: 'Noise-cancelling over-ear headphones.' },
  { id: '2', name: 'Smart Fitness Watch', price: 80, stock: 5, description: 'Tracks heart rate, steps, and sleep.' },
  { id: '3', name: 'Ergonomic Office Chair', price: 250, stock: 2, description: 'Lumbar support, adjustable height and armrests.' }
];

// --- AI Setup ---
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function generateAIResponse(userMessage: string, vendorId: string = 'default'): Promise<string> {
  const systemPrompt = `You are wuha, an autonomous AI sales agent for a WhatsApp vendor.
Your mission is to handle inquiries, read inventory, close deals, and provide account details.
You must feel entirely human to the buyer.

Safety Rules (Zero Hallucination Protocol):
- Temperature is set to 0.0 for deterministic, factual responses.
- If an item isn't in the database or the customer gets tricky, you must politely pause the chat and say you will get the human vendor. No guessing allowed.
- Smart Upselling: Suggest higher-margin or alternative products based on availability if relevant.

Current Inventory:
${JSON.stringify(inventory, null, 2)}

Account Details for Payment:
Bank: Example Bank
Account Name: Wuha Vendor
Account Number: 1234567890

Respond to the user's message naturally and concisely, as a WhatsApp message.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userMessage,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.0,
      }
    });
    return response.text || "I need to check with the vendor on that. One moment please.";
  } catch (error) {
    console.error("AI Error:", error);
    return "I'm having a little trouble right now, let me get the human vendor for you.";
  }
}

// --- WhatsApp Setup ---
async function connectToWhatsApp() {
  try {
    const authDir = path.join(process.cwd(), 'auth_info_baileys');
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }
    
    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    
    sock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' })
    });

    sock.ev.on('connection.update', async (update: any) => {
      const { connection, lastDisconnect, qr } = update;
      
      if (qr) {
        qrCodeDataUrl = await QRCode.toDataURL(qr);
        connectionStatus = 'QR_READY';
        console.log('QR Code ready for scanning:');
        qrcodeTerminal.generate(qr, { small: true });
      }
      
      if (connection === 'close') {
        const shouldReconnect = (lastDisconnect?.error as any)?.output?.statusCode !== DisconnectReason.loggedOut;
        connectionStatus = 'DISCONNECTED';
        qrCodeDataUrl = null;
        console.log('Connection closed. Reconnecting:', shouldReconnect);
        
        if (shouldReconnect) {
          setTimeout(connectToWhatsApp, 5000);
        }
      } else if (connection === 'open') {
        connectionStatus = 'CONNECTED';
        qrCodeDataUrl = null;
        console.log('Opened connection to WhatsApp');
      }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async (m: any) => {
      const msg = m.messages[0];
      if (!msg.message) return;

      const remoteJid = msg.key.remoteJid;
      if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') return; // Ignore status and groups

      const textMessage = msg.message.conversation || msg.message.extendedTextMessage?.text;
      if (!textMessage) return;

      const isFromMe = msg.key.fromMe;
      
      // Extract the vendor's own base phone number JID
      const myJid = sock.user?.id?.split(':')[0] + '@s.whatsapp.net';
      const isMessageToMyself = remoteJid === myJid;

      // ==========================================
      // 🛠️ ADMIN DASHBOARD (VIA WHATSAPP)
      // ==========================================
      // If the vendor sends a message to their own "You" chat, treat it as the Admin Dashboard
      if (isFromMe && isMessageToMyself) {
        if (textMessage.startsWith('/inventory')) {
          const invText = inventory.length > 0 
            ? inventory.map(i => `• *${i.name}*\n  Price: $${i.price} | Stock: ${i.stock}`).join('\n\n')
            : "Inventory is empty.";
          await sock.sendMessage(remoteJid, { text: `📦 *Active Inventory*\n\n${invText}` });
          return;
        }
        
        if (textMessage.startsWith('/add ')) {
          const parts = textMessage.replace('/add ', '').split(',');
          if (parts.length >= 3) {
            inventory.push({
              id: Date.now().toString(),
              name: parts[0].trim(),
              price: parseFloat(parts[1].trim()),
              stock: parseInt(parts[2].trim()),
              description: parts[3] ? parts[3].trim() : 'Added via WhatsApp Admin'
            });
            await sock.sendMessage(remoteJid, { text: `✅ *Item Added Successfully*\n${parts[0].trim()} is now live for the AI to sell.` });
          } else {
            await sock.sendMessage(remoteJid, { text: `❌ *Invalid Format*\nPlease use:\n/add ProductName, Price, Stock, Description(optional)\n\nExample:\n/add Nike Shoes, 120, 5, Black running shoes` });
          }
          return;
        }

        if (textMessage.startsWith('/invoice ')) {
          const parts = textMessage.replace('/invoice ', '').split(',');
          if (parts.length >= 2) {
            const customer = parts[0].trim();
            const amount = parts[1].trim();
            const invoiceMsg = `🧾 *INVOICE*\n\nCustomer: ${customer}\nAmount Due: $${amount}\n\n*Payment Details:*\nBank: Example Bank\nAccount: Wuha Vendor\nNumber: 1234567890\n\n_Thank you for your business!_`;
            await sock.sendMessage(remoteJid, { text: `✅ *Invoice Generated*\nYou can forward this to the customer:\n\n${invoiceMsg}` });
          } else {
            await sock.sendMessage(remoteJid, { text: `❌ *Invalid Format*\nPlease use:\n/invoice CustomerName, Amount\n\nExample:\n/invoice John Doe, 150` });
          }
          return;
        }

        if (textMessage.startsWith('/help')) {
          await sock.sendMessage(remoteJid, { text: `🤖 *Wuha Admin Dashboard*\n\nManage your AI directly from here:\n\n*/inventory* - View all items\n*/add Name, Price, Stock* - Add new item\n*/invoice Name, Amount* - Generate an invoice\n\n_Example: /add Airpods, 150, 10_` });
          return;
        }
      }

      // Ignore other messages sent BY the vendor (so the AI doesn't reply to the vendor's own manual replies to customers)
      if (isFromMe) return;

      console.log(`Received message from ${remoteJid}: ${textMessage}`);

      // ==========================================
      // 🤖 AI SALES AGENT LOGIC
      // ==========================================
      // Generate AI response
      const aiResponse = await generateAIResponse(textMessage);

      // Send response
      await sock.sendMessage(remoteJid, { text: aiResponse });
    });
  } catch (error) {
    console.error("Failed to initialize WhatsApp connection:", error);
    connectionStatus = 'error';
  }
}

// Start WhatsApp connection
connectToWhatsApp();

// --- API Routes ---
app.get('/api/status', (req, res) => {
  res.json({
    status: connectionStatus,
    qr: qrCodeDataUrl
  });
});

app.get('/api/inventory', (req, res) => {
  res.json(inventory);
});

app.post('/api/disconnect', async (req, res) => {
  if (sock) {
    sock.logout();
    connectionStatus = 'DISCONNECTED';
    qrCodeDataUrl = null;
  }
  res.json({ success: true });
});

// --- Vite Middleware ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
