// ═══════════════════════════════════════════
//  CONFIGURATION — Nicolas Jovani
// ═══════════════════════════════════════════

module.exports = {
    // Mot de passe du site web + pairing code
    SITE_PASSWORD: process.env.SITE_PASSWORD || 'NicolasJovani2024',

    // Préfixe des commandes
    PREFIX: '.',

    // Nom du bot
    BOT_NAME: 'Nicolas Bot',

    // Maître du bot
    OWNER: 'Nicolas Jovani',

    // Réactions
    REACTIONS: {
        ROBOT: '🤖',
        HEART: '🤍'
    }
};