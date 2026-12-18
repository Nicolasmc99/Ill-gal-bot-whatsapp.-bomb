// store.js
// ──────────────────────────────────────────────────────────────
// Ce fichier manquait dans le projet d'origine. Sans lui, .vv et .vv2
// ne fonctionnent QUE si tu réponds (tu "quote") directement au message
// vue unique. Mais sur WhatsApp, une fois qu'une vue unique a été
// ouverte sur ton téléphone, elle est supprimée et il devient
// impossible de la citer pour la révéler.
//
// Ce module capture automatiquement chaque vue unique dès qu'elle
// arrive au bot (avant qu'elle soit "vue" et supprimée), et la garde
// en mémoire quelques minutes. Comme ça, .vv et .vv2 marchent même
// si tu ne cites rien : ils reprennent la dernière vue unique reçue
// dans la conversation.
// ──────────────────────────────────────────────────────────────

const TTL_MS = 10 * 60 * 1000; // on garde chaque vue unique 10 minutes max

const cache = new Map(); // chatId -> { content, savedAt }

function saveViewOnce(chatId, content) {
    cache.set(chatId, { content, savedAt: Date.now() });
}

function getViewOnce(chatId) {
    const entry = cache.get(chatId);
    if (!entry) return null;
    if (Date.now() - entry.savedAt > TTL_MS) {
        cache.delete(chatId);
        return null;
    }
    return entry.content;
}

function clearViewOnce(chatId) {
    cache.delete(chatId);
}

// Nettoyage périodique pour ne pas accumuler de la mémoire inutilement.
setInterval(() => {
    const now = Date.now();
    for (const [chatId, entry] of cache.entries()) {
        if (now - entry.savedAt > TTL_MS) cache.delete(chatId);
    }
}, 5 * 60 * 1000);

module.exports = { saveViewOnce, getViewOnce, clearViewOnce };