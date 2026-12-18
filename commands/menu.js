async function menuCommand(sock, chatId, message, config) {
    const p = config.PREFIX;

    const text = `╭━━━〔 *${config.BOT_NAME.toUpperCase()}* 〕━━━╮
┃
┃ 👑 *Maître* : ${config.OWNER}
┃ 🛡️ *Préfixe* : ${p}
┃
┣━━━〔 *📜 COMMANDES* 〕━━━
┃
┃ ▸ ${p}menu
┃    └─ Affiche ce menu
┃
┃ ▸ ${p}ping
┃    └─ Vérifie la latence
┃
╰━━━━━━━━━━━━━━━━━━━━━━━╯

> 🤖 _Bot créé par ${config.OWNER}_`;

    await sock.sendMessage(chatId, { text }, { quoted: message });
}

module.exports = { menuCommand };