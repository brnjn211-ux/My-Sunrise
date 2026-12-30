// Phones: show the fixed "Check your dates" bar after the first screen, and hide it beside the final button.
(() => {
    const bar = document.getElementById('book-bar');
    const seen = new Map();
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        bar.classList.toggle('is-on', !seen.get('hero') && !seen.get('final'));
    });
    observer.observe(document.getElementById('hero'));
    observer.observe(document.getElementById('final'));
})();
