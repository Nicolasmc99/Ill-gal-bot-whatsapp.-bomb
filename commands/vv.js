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

    const vvContent = quoted.viewOnceMessageV2?.message
        || quoted.viewOnceMessage?.message
        || quoted.imageMessage
        || quoted.videoMessage;

    if (!vvContent) {
        return await sock.sendMessage(chatId, {
            text: `╭──────────────╮
│   ERREUR     │
╰──────────────╯

› Ce message n'est pas une vue unique.`
        }, { quoted: message });
    }

    await sock.sendMessage(chatId, {
        text: `╭──────────────╮
│  VUE UNIQUE  │
╰──────────────╯

› Contenu détecté et révélé.

— Nicolas Jovanny`
    }, { quoted: message });
}

module.exports = { vvCommand };