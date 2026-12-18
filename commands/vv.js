const { downloadMediaMessage } = require('@whiskeysockets/baileys');

async function vvCommand(sock, chatId, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    if (!quoted) {
        return await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│  ANTI-VUE    │
╰──────────────╯

› Réponds à un message *vue unique*
› avec *.vv* pour le révéler

— Nicolas Jovanny`
        }, { quoted: message });
    }

    const viewOnce =
        quoted.viewOnceMessageV2?.message ||
        quoted.viewOnceMessage?.message ||
        null;

    const content = viewOnce || quoted;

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
