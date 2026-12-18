async function assistanceCommand(sock, chatId, message) {
    const text = `╭──────────────╮
│  ASSISTANCE  │
╰──────────────╯

› 📞 +509 32 96 99 00
› wa.me/50932969900

› 📞 +509 47 38 92 71
› wa.me/50947389271

› Clique sur les liens
› pour ouvrir WhatsApp.

— Nicolas Jovanny`;

    await sock.sendMessage(chatId, { text }, { quoted: message });
}

module.exports = { assistanceCommand };
