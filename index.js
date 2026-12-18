const express = require('express');
const path = require('path');
const P = require('pino');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');

const config = require('./config');
const { menuCommand } = require('./commands/menu');
const { pingCommand } = require('./commands/ping');
const { vvCommand } = require('./commands/vv');
const { vv2Command } = require('./commands/vv2');
const { modeCommand } = require('./commands/mode');
const { assistanceCommand } = require('./commands/assistance');

// ═══════════════════════════════════════════
//  1. SERVEUR WEB + AUTH
// ═══════════════════════════════════════════
const app = express();

// ✅ PORT universel : Bot-Hosting (SERVER_PORT) + Render (PORT) + local (3000)
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

let botStatus = 'starting';
let botNumber = null;
let pairingCode = null;
let pairingRequested = false;
let sock = null;

function checkAuth(req, res, next) {
    const pwd = req.headers['x-site-password'] || req.body.password;
    if (pwd !== config.SITE_PASSWORD) {
        return res.status(401).json({ status: 'error', message: 'Mot de passe requis' });
    }
    next();
}

app.post('/auth', (req, res) => {
    const { password } = req.body;
    if (password === config.SITE_PASSWORD) {
        return res.json({ status: 'ok' });
    }
    res.status(401).json({ status: 'error', message: 'Mot de passe incorrect' });
});

app.post('/pair', checkAuth, async (req, res) => {
    try {
        const phone = (req.body.phone || '').replace(/\D/g, '');

        if (!phone || phone.length < 10) {
            return res.status(400).json({
                status: 'error',
                message: 'Numéro invalide (ex: 50912345678)'
            });
        }

        if (!sock) {
            return res.status(503).json({
                status: 'error',
                message: 'Bot pas encore prêt, réessaie dans 3s'
            });
        }

        if (botStatus === 'connected') {
            return res.json({ status: 'connected', number: botNumber });
        }

        if (pairingRequested) {
            return res.json({ status: 'pending', code: pairingCode });
        }

        pairingRequested = true;
        botStatus = 'pairing';

        const code = await sock.requestPairingCode(phone);
        pairingCode = code;

        console.log(`🔑 Pairing code pour ${phone} : ${code}`);
        res.json({ status: 'code', code });

    } catch (err) {
        console.error('Erreur pairing:', err.message);
        pairingRequested = false;
        pairingCode = null;
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.get('/status', checkAuth, (req, res) => {
    res.json({
        status: botStatus,
        number: botNumber,
        code: pairingCode,
        owner: config.OWNER
    });
});

// ✅ ÉCOUTE SUR 0.0.0.0 (obligatoire pour Bot-Hosting / proxy externe)
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🌐 Serveur web lancé sur le port ${PORT}`);
});

// ═══════════════════════════════════════════
//  2. BOT WHATSAPP
// ═══════════════════════════════════════════
async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        version,
        auth: state,
        logger: P({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['NicolasBot', 'Chrome', '1.0.0']
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            const shouldReconnect = code !== DisconnectReason.loggedOut;

            botStatus = 'disconnected';
            pairingRequested = false;
            pairingCode = null;

            console.log(`❌ Connexion fermée (code ${code}). Reconnexion: ${shouldReconnect}`);
            if (shouldReconnect) setTimeout(startBot, 5000);

        } else if (connection === 'open') {
            botStatus = 'connected';
            pairingCode = null;
            botNumber = sock.user?.id?.split(':')[0] || null;
            console.log(`✅ Bot connecté : ${botNumber}`);
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            if (!msg.message || msg.key.fromMe) continue;

            const chatId = msg.key.remoteJid;
            const text =
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text ||
                '';

            if (!text.startsWith(config.PREFIX)) continue;

            const body = text.slice(config.PREFIX.length).trim();
            const [cmd] = body.split(/\s+/);

            try {
                // Réactions : robotique + cœur blanc
                await sock.sendMessage(chatId, {
                    react: { text: config.REACTIONS.ROBOT, key: msg.key }
                });
                await sock.sendMessage(chatId, {
                    react: { text: config.REACTIONS.HEART, key: msg.key }
                });

                switch (cmd.toLowerCase()) {
                    case 'menu':
                        await menuCommand(sock, chatId, msg, config);
                        break;
                    case 'ping':
                        await pingCommand(sock, chatId, msg);
                        break;
                    case 'vv':
                        await vvCommand(sock, chatId, msg);
                        break;
                    case 'vv2':
                        await vv2Command(sock, chatId, msg);
                        break;
                    case 'mode':
                        await modeCommand(sock, chatId, msg, config);
                        break;
                    case 'assistance':
                        await assistanceCommand(sock, chatId, msg);
                        break;
                    default:
                        break;
                }
            } catch (err) {
                console.error('Erreur commande:', err.message);
            }
        }
    });
}

startBot().catch((e) => {
    console.error('💥 Crash au démarrage:', e);
    setTimeout(startBot, 5000);
});

// ═══════════════════════════════════════════
//  3. ANTI-VEILLE (Render uniquement)
// ═══════════════════════════════════════════
setInterval(() => {
    const url = process.env.RENDER_EXTERNAL_URL;
    if (!url) return;
    fetch(url).catch(() => {});
}, 4 * 60 * 1000);