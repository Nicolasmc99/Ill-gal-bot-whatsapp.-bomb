async function modeCommand(sock, chatId, message, config) {
    const text = `╭──────────────╮
│  MODE DU BOT │
╰──────────────╯

› ${config.PREFIX}mode public  — tout le monde
› ${config.PREFIX}mode prive   — seulement toi
› ${config.PREFIX}mode admin   — admins du groupe

› Tape une commande pour
› changer le mode.

— ${config.OWNER}`;

    await sock.sendMessage(chatId, { text }, { quoted: message });
}

module.exports = { modeCommand };
