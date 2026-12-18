const express = require('express');
const path = require('path');
const fs = require('fs');
const P = require('pino');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    downloadMediaMessage
} = require('@whiskeysockets/baileys');

const config = require('./config');
const { saveViewOnce } = require('./store');
const { menuCommand } = require('./commands/menu');
const { pingCommand } = require('./commands/ping');
const { vvCommand } = require('./commands/vv');
const { vv2Command } = require('./commands/vv2');
const { modeCommand } = require('./commands/mode');
const { assistanceCommand } = require('./commands/assistance');

// ═══════════════════════════════════════════
//  1. SERVEUR WEB
// ═══════════════════════════════════════════
const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

let botStatus = 'starting';
let botNumber = null;
let pairingCode = null;
let pairingRequested = false;
let connectedDevices = 0; // 0 = déconnecté, 1 = le numéro WhatsApp est lié
let sock = null;

function checkAuth(req, res, next) {
    const pwd = req.headers['x-site-password'] || req.body?.password;
    if (pwd !== config.SITE_PASSWORD) {
        return res.status(401).json({ status: 'error', message: 'Mot de passe requis' });
    }
    next();
}

app.post('/auth', (req, res) => {
    const { password } = req.body || {};
    if (password === config.SITE_PASSWORD) {
        return res.json({ status: 'ok' });
    }
    res.status(401).json({ status: 'error', message: 'Mot de passe incorrect' });
});

app.post('/pair', checkAuth, async (req, res) => {
    try {
        const phone = String(req.body?.phone || '').replace(/\D/g, '');
        if (!phone || phone.length < 10) {
            return res.status(400).json({ status: 'error', message: 'Numéro invalide' });
        }
        if (!sock) {
            return res.status(503).json({ status: 'error', message: 'Bot pas prêt, réessaie dans quelques secondes' });
        }
        if (botStatus === 'connected' || sock.authState?.creds?.registered) {
            return res.json({ status: 'connected', number: botNumber });
        }
        if (pairingRequested && pairingCode) {
            return res.json({ status: 'pending', code: pairingCode });
        }

        pairingRequested = true;
        botStatus = 'pairing';

        // BUG CORRIGÉ : le code de Baileys est alphanumérique (lettres + chiffres),
        // on ne le modifie plus ici — le formatage se fait côté site (public/index.html)
        // sans supprimer les lettres.
        const code = await sock.requestPairingCode(phone);
        pairingCode = code;
        console.log(`🔑 Pairing code pour ${phone} : ${code}`);
        res.json({ status: 'code', code });
    } catch (err) {
        console.error('Erreur pairing:', err.message);
        pairingRequested = false;
        pairingCode = null;
        botStatus = 'disconnected';
        res.status(500).json({ status: 'error', message: err.message || 'Erreur pairing' });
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

app.get('/health', (req, res) => {
    res.json({ ok: true, status: botStatus });
});

// Endpoint public (sans mot de passe) pour afficher le vrai nombre
// d'appareils connectés sur l'écran de verrouillage du site.
app.get('/public-status', (req, res) => {
    res.json({ connected: botStatus === 'connected', devices: connectedDevices });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🌐 Serveur web lancé sur le port ${PORT}`);
});

// ═══════════════════════════════════════════
//  2. BOT WHATSAPP
// ═══════════════════════════════════════════
async function startBot() {
    try {
        const authDir = path.join(__dirname, 'auth_info');
        if (!fs.existsSync(authDir)) {
            fs.mkdirSync(authDir, { recursive: true });
        }

        const { state, saveCreds } = await useMultiFileAuthState(authDir);
        const { version } = await fetchLatestBaileysVersion();

        sock = makeWASocket({
            version,
            auth: state,
            logger: P({ level: 'silent' }),
            printQRInTerminal: false,
            browser: ['NicolasBot', 'Chrome', '120.0.0'],
            syncFullHistory: false,
            markOnlineOnConnect: false
        });

        sock.ev.on('connection.update', (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                botStatus = 'qr';
                console.log('📱 QR reçu (utilise plutôt le pairing code via le site)');
            }

            if (connection === 'close') {
                const code = lastDisconnect?.error?.output?.statusCode;
                const shouldReconnect = code !== DisconnectReason.loggedOut;
                botStatus = 'disconnected';
                pairingRequested = false;
                pairingCode = null;
                connectedDevices = 0;
                console.log(`❌ Connexion fermée (code ${code}). Reconnexion: ${shouldReconnect}`);
                if (shouldReconnect) {
                    setTimeout(() => startBot().catch(console.error), 5000);
                } else {
                    console.log('🔒 Déconnecté (logged out). Supprime le dossier auth_info pour re-pairer.');
                }
            } else if (connection === 'open') {
                botStatus = 'connected';
                pairingCode = null;
                pairingRequested = false;
                connectedDevices = 1;
                botNumber = sock.user?.id?.split(':')[0] || null;
                console.log(`✅ Bot connecté : ${botNumber}`);
            } else if (connection === 'connecting') {
                botStatus = 'connecting';
            }
        });

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('messages.upsert', async ({ messages, type }) => {
            if (type !== 'notify') return;

            for (const msg of messages) {
                try {
                    if (!msg.message || msg.key.fromMe) continue;

                    const chatId = msg.key.remoteJid;

                    // FICHIER MANQUANT CORRIGÉ : on capture la vue unique dès
                    // qu'elle arrive (avant qu'elle soit "vue" et supprimée côté
                    // WhatsApp), pour que .vv / .vv2 puissent la révéler même
                    // sans être cités en réponse. Voir store.js.
                    const incomingVO =
                        msg.message.viewOnceMessageV2?.message ||
                        msg.message.viewOnceMessage?.message ||
                        null;
                    if (incomingVO && (incomingVO.imageMessage || incomingVO.videoMessage)) {
                        saveViewOnce(chatId, incomingVO);
                    }

                    const text =
                        msg.message.conversation ||
                        msg.message.extendedTextMessage?.text ||
                        msg.message.imageMessage?.caption ||
                        msg.message.videoMessage?.caption ||
                        '';

                    if (!text || !text.startsWith(config.PREFIX)) continue;

                    const body = text.slice(config.PREFIX.length).trim();
                    const [cmd] = body.split(/\s+/);
                    if (!cmd) continue;

                    sock.sendMessage(chatId, { react: { text: config.REACTIONS.ROBOT, key: msg.key } }).catch(() => {});
                    sock.sendMessage(chatId, { react: { text: config.REACTIONS.HEART, key: msg.key } }).catch(() => {});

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
    } catch (e) {
        console.error('💥 Erreur startBot:', e);
        botStatus = 'error';
        connectedDevices = 0;
        setTimeout(() => startBot().catch(console.error), 8000);
    }
}

startBot().catch((e) => {
    console.error('💥 Crash initial:', e);
    setTimeout(() => startBot().catch(console.error), 5000);
});