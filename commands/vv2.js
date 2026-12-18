async function vv2Command(sock, chatId, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    if (!quoted) {
        return await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│  ANTI-VUE 2  │
╰──────────────╯

› Réponds à un message *vue unique*
› avec *.vv2* pour le révéler

— Nicolas Jovanny`
        }, { quoted: message });
    }

    try {
        const content = quoted.viewOnceMessageV2?.message
            || quoted.viewOnceMessage?.message
            || quoted;

        if (content.imageMessage) {
            await sock.sendMessage(chatId, {
                image: { url: content.imageMessage.url },
                caption: `╭──────────────╮
│  VUE UNIQUE  │
╰──────────────╯

› Image révélée.`
            }, { quoted: message });

        } else if (content.videoMessage) {
            await sock.sendMessage(chatId, {
                video: { url: content.videoMessage.url },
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
        await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Impossible de révéler ce message.`
        }, { quoted: message });
    }
}

module.exports = { vv2Command };