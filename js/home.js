(() => {
    // Phones: show the fixed button after the first screen, and hide it beside the last one.
    const bar = document.getElementById('book-bar');
    const seen = new Map();
    const watch = new IntersectionObserver((entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        bar.classList.toggle('is-on', !seen.get('hero') && !seen.get('final'));
    });
    watch.observe(document.getElementById('hero'));
    watch.observe(document.getElementById('final'));

    // Clips load and play only while on screen. With reduced motion or data saver they wait for a tap.
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;
    document.querySelectorAll('.clip').forEach((clip) => {
        const video = clip.querySelector('video');
        const button = clip.querySelector('button');
        let wanted = !still;
        const play = () => { if (!video.src) video.src = video.dataset.src; video.play().catch(() => {}); };
        const label = () => { button.textContent = video.paused ? 'Play' : 'Pause'; };
        button.hidden = false;
        label();
        video.addEventListener('play', label);
        video.addEventListener('pause', label);
        button.addEventListener('click', () => { wanted = video.paused; if (wanted) play(); else video.pause(); });
        new IntersectionObserver(([e]) => {
            if (e.isIntersecting && wanted) play();
            else if (!e.isIntersecting) video.pause();
        }, { threshold: 0.2 }).observe(clip);
    });
})();
