async function menuCommand(sock, chatId, message, config) {
    const p = config.PREFIX;

    const text = `╭──────────────╮
│  NICOLAS BOT │
╰──────────────╯

› ${p}menu        — Afficher le menu
› ${p}ping        — Vérifier la latence
› ${p}vv          — Anti-vue unique
› ${p}vv2         — Anti-vue unique avancé
› ${p}mode        — Mode du bot
› ${p}assistance  — Support

— ${config.OWNER}`;

    await sock.sendMessage(chatId, { text }, { quoted: message });
}

module.exports = { menuCommand };
