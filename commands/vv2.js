const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { getViewOnce } = require('../store');

async function vv2Command(sock, chatId, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    let content = null;
    if (quoted) {
        content = quoted.viewOnceMessageV2?.message
            || quoted.viewOnceMessage?.message
            || quoted;
    }

    // BUG CORRIGE : meme filet de securite que .vv, via store.js.
    if (!content || (!content.imageMessage && !content.videoMessage && !content.conversation)) {
        content = getViewOnce(chatId) || content;
    }

    if (!content) {
        return await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│  ANTI-VUE 2  │
╰──────────────╯

› Réponds à un message *vue unique*
› avec *.vv2* pour le révéler,
› ou tape *.vv2* juste après avoir
› reçu une vue unique.

— Nicolas Jovanny`
        }, { quoted: message });
    }

    try {
        // BUG CORRIGE : l'ancienne version renvoyait l'URL chiffrée brute
        // du média ({ url: content.imageMessage.url }), ce qui ne marche
        // pas — les fichiers WhatsApp sont chiffrés et doivent être
        // téléchargés + déchiffrés avec downloadMediaMessage, comme .vv.
        if (content.imageMessage) {
            const buffer = await downloadMediaMessage(
                { message: { imageMessage: content.imageMessage } },
                'buffer',
                {},
                { reuploadRequest: sock.updateMediaMessage }
            );
            await sock.sendMessage(chatId, {
                image: buffer,
                caption: `╭──────────────╮
│  VUE UNIQUE  │
╰──────────────╯

› Image révélée.`
            }, { quoted: message });

        } else if (content.videoMessage) {
            const buffer = await downloadMediaMessage(
                { message: { videoMessage: content.videoMessage } },
                'buffer',
                {},
                { reuploadRequest: sock.updateMediaMessage }
            );
            await sock.sendMessage(chatId, {
                video: buffer,
                caption: `╭──────────────╮
│  VUE UNIQUE  │
╰──────────────╯

› Vidéo révélée.`
            }, { quoted: message });

        } else if (content.conversation) {
            await sock.sendMessage(chatId, {
                text: `╭──────────────╮
│  VUE UNIQUE  │
╰──────────────╯

› ${content.conversation}`
            }, { quoted: message });

        } else {
            await sock.sendMessage(chatId, {
                text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Contenu non reconnu.`
            }, { quoted: message });
        }
    } catch (e) {
        console.error('vv2 error:', e.message);
        await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Impossible de révéler ce message.`
        }, { quoted: message });
    }
}

module.exports = { vv2Command };