// Remembers which social link brought the visitor (?from=ig|fb|tt) for this visit only.
// It is only used to fill in "Found you on" in the WhatsApp message.
(() => {
    const from = new URLSearchParams(window.location.search).get('from');
    if (!['ig', 'fb', 'tt'].includes(from)) return;
    try { sessionStorage.setItem('ms-from', from); } catch { /* storage blocked: leave the line out */ }
})();
