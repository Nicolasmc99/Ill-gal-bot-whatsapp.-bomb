const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { getViewOnce } = require('../store');

async function vvCommand(sock, chatId, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    let content = null;

    if (quoted) {
        const viewOnce =
            quoted.viewOnceMessageV2?.message ||
            quoted.viewOnceMessage?.message ||
            null;
        content = viewOnce || quoted;
    }

    // BUG CORRIGE : si rien n'est cite (ou si la vue unique a deja ete
    // "vue" et supprimee cote WhatsApp), on reprend la derniere vue
    // unique recue dans cette conversation, mise de cote par store.js.
    if (!content || (!content.imageMessage && !content.videoMessage)) {
        content = getViewOnce(chatId) || content;
    }

    if (!content || (!content.imageMessage && !content.videoMessage)) {
        return await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│  ANTI-VUE    │
╰──────────────╯

› Réponds à un message *vue unique*
› avec *.vv* pour le révéler,
› ou tape *.vv* juste après avoir
› reçu une vue unique.

— Nicolas Jovanny`
        }, { quoted: message });
    }

    try {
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

› Image révélée.

— Nicolas Jovanny`
            }, { quoted: message });
            return;
        }

        if (content.videoMessage) {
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

› Vidéo révélée.

— Nicolas Jovanny`
            }, { quoted: message });
            return;
        }

        await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Ce message n'est pas une vue unique (image/vidéo).`
        }, { quoted: message });
    } catch (e) {
        console.error('vv error:', e.message);
        await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Impossible de révéler ce message.`
        }, { quoted: message });
    }
}

module.exports = { vvCommand };