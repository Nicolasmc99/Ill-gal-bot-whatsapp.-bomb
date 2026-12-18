async function pingCommand(sock, chatId, message) {
    const start = Date.now();
    const sent = await sock.sendMessage(chatId, {
        text: '🏓 *Pong...*'
    }, { quoted: message });

    const latency = Date.now() - start;

    await sock.sendMessage(chatId, {
        text: `╭━━━〔 *🏓 PING* 〕━━━╮
┃
┃ ⚡ *Latence* : ${latency} ms
┃ 🟢 *Statut* : En ligne
┃
╰━━━━━━━━━━━━━━━━━━━━━╯`
    });
}

module.exports = { pingCommand };