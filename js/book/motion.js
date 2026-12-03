// Motion for the book: the wand spell, sparks, wax seals, the raven post, ink reveal,
// and the backdrop (floating candles, raven constellation, opening light, dust, candlelight).
// Everything checks prefers-reduced-motion and does nothing (or the plain result) when it's on.
(function () {
    'use strict';

    const { util, art } = window.Portfolio;
    const reduced = () => util.prefersReducedMotion();
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const SPARK_COLORS = ['#e6c876', '#fff3cc', '#8fb0ff', '#c9a24a', '#cfdcff'];

    function centerOf(element) {
        const rect = element.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rect };
    }

    // ---------- sparks and words ----------

    function sparks(layer, x, y, { count = 18, spread = 90, duration = 750 } = {}) {
        for (let i = 0; i < count; i++) {
            const spark = document.createElement('span');
            const angle = Math.random() * Math.PI * 2;
            const distance = spread * (0.35 + Math.random() * 0.65);
            const size = 2 + Math.random() * 3.5;
            spark.className = 'spark';
            spark.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${SPARK_COLORS[i % SPARK_COLORS.length]}`;
            layer.appendChild(spark);
            spark.animate([
                { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance + 20}px)) scale(0.2)`, opacity: 0 }
            ], { duration: duration * (0.6 + Math.random() * 0.6), easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => spark.remove());
        }
    }

    function incantation(layer, x, y, word) {
        const text = document.createElement('span');
        text.className = 'incantation';
        text.textContent = word;
        text.style.cssText = `left:${x}px;top:${y}px`;
        layer.appendChild(text);
        text.animate([
            { opacity: 0, transform: 'translate(-50%, 6px)', letterSpacing: '0.05em' },
            { opacity: 1, transform: 'translate(-50%, -6px)', letterSpacing: '0.25em', offset: 0.35 },
            { opacity: 0, transform: 'translate(-50%, -22px)', letterSpacing: '0.4em' }
        ], { duration: 1500, easing: 'ease-out' }).finished.then(() => text.remove());
    }

    // ---------- the wand ----------

    // A wand rises beside `origin`, flicks, throws sparks and speaks `word`.
    // Resolves after the flick; the wand fades out on its own afterwards.
    async function castSpell(layer, origin, word, { mirror = false } = {}) {
        if (reduced() || !origin) return;
        const { x, y } = centerOf(origin);
        const length = Math.max(110, Math.min(170, window.innerWidth * 0.18));
        const angle = mirror ? -45 : -135; // direction from handle to tip
        const radians = angle * Math.PI / 180;
        const tip = { x: x + (mirror ? -18 : 18), y: y - 14 };
        const handle = { x: tip.x - Math.cos(radians) * length, y: tip.y - Math.sin(radians) * length };
        const swing = mirror ? -1 : 1;

        const wandEl = document.createElement('div');
        wandEl.className = 'spell-wand';
        wandEl.innerHTML = art.wand();
        wandEl.style.cssText = `left:${handle.x}px;top:${handle.y - 10}px;width:${length}px`;
        layer.appendChild(wandEl);

        const rotate = (deg, dx = 0, dy = 0) => `translate(${dx}px, ${dy}px) rotate(${deg}deg)`;
        const flick = wandEl.animate([
            { transform: rotate(angle + 28 * swing, 24, 40), opacity: 0 },
            { transform: rotate(angle + 28 * swing), opacity: 1, offset: 0.3 },
            { transform: rotate(angle + 34 * swing), offset: 0.48 },
            { transform: rotate(angle - 18 * swing), offset: 0.68, easing: 'cubic-bezier(.2,.9,.3,1)' },
            { transform: rotate(angle + 3 * swing), offset: 0.86 },
            { transform: rotate(angle), opacity: 1 }
        ], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });

        await wait(600);
        sparks(layer, tip.x, tip.y, { count: 22, spread: 110 });
        if (word) incantation(layer, tip.x, tip.y - 26, word);
        await flick.finished.catch(() => null);

        wandEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 150, fill: 'forwards' })
            .finished.then(() => wandEl.remove());
    }

    // A spell said over `origin` without the wand: a few sparks and the word.
    function speak(layer, origin, word) {
        if (reduced() || !origin) return;
        const { x, y } = centerOf(origin);
        sparks(layer, x, y, { count: 14, spread: 80 });
        incantation(layer, x, y - 34, word);
    }

    // ---------- wax seals ----------

    function breakSeal(button) {
        if (reduced() || !button?.querySelector('.wax-seal')) return Promise.resolve();
        button.classList.add('is-breaking');
        return wait(380);
    }

    function mendSeal(button) {
        button?.classList.remove('is-breaking');
    }

    // ---------- the raven post ----------

    async function sendRaven(layer, button) {
        const letterEl = button.querySelector('.raven-letter');
        if (reduced() || !letterEl || button.classList.contains('is-sending')) return;
        button.classList.add('is-sending', 'is-sealed');
        await wait(450);

        const { x, y, rect } = centerOf(letterEl);
        const flight = document.createElement('div');
        flight.className = 'raven-flight';
        flight.style.cssText = `left:${x}px;top:${y}px;width:${rect.width}px`;
        flight.innerHTML = `${art.flyingRaven('flying-raven')}${art.letter('raven-letter is-carried')}`;
        layer.appendChild(flight);
        letterEl.style.visibility = 'hidden';

        const dx = window.innerWidth - x + 120;
        const dy = -(y + 160);
        await flight.animate([
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
            { transform: 'translate(calc(-50% + 18px), calc(-50% - 34px)) scale(1.05)', offset: 0.2 },
            { transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.35}px)) scale(0.8)`, offset: 0.6 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.45)`, opacity: 0.9 }
        ], { duration: 1900, easing: 'cubic-bezier(.45,.05,.55,.95)' }).finished.catch(() => null);
        flight.remove();

        letterEl.style.visibility = '';
        button.classList.remove('is-sealed');
        letterEl.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
        button.classList.remove('is-sending');
    }

    // ---------- ink reveal ----------

    // A newly opened page's ornaments draw themselves, its gilding fills in, its candles light (the text is there already).
    function inkPage(page) {
        if (!page || !page.classList.contains('awaits-ink')) return;
        const body = page.querySelector('.page-body');
        const container = body?.querySelector(':scope > .title-page, :scope > .contents, :scope > .colophon') || body;
        Array.from(container?.children || []).forEach((child, n) => child.style.setProperty('--n', n));
        page.classList.remove('awaits-ink');
        page.classList.add('is-inking');
        setTimeout(() => page.classList.remove('is-inking'), 2200);
    }

    // ---------- backdrop ----------

    const CANDLES = [
        { x: 7, y: 20, s: 1, d: 1.1 },
        { x: 91, y: 13, s: 0.72, d: 0.6 },
        { x: 13, y: 70, s: 0.62, d: 0.45 },
        { x: 86, y: 66, s: 0.95, d: 1.25 },
        { x: 34, y: 7, s: 0.5, d: 0.35 },
        { x: 66, y: 86, s: 0.55, d: 0.4 }
    ];

    function createBackdrop(root) {
        const backdrop = document.createElement('div');
        backdrop.className = 'backdrop';
        backdrop.setAttribute('aria-hidden', 'true');
        const twinkles = Array.from({ length: 12 }, (_, i) =>
            `<span class="twinkle" style="--x:${(i * 37 + 11) % 100}%;--y:${(i * 53 + 7) % 60}%;--t:${(i % 7) * 0.7}s;--s:${1 + (i % 3)}px"></span>`).join('');
        backdrop.innerHTML = `
            ${twinkles}
            ${art.constellation()}
            ${CANDLES.map(c => `<div class="float-candle" style="--x:${c.x}%;--y:${c.y}%;--s:${c.s};--d:${c.d}">${art.candle('candle')}</div>`).join('')}`;
        root.prepend(backdrop);

        if (window.matchMedia('(hover: hover)').matches) {
            let frame = null;
            window.addEventListener('pointermove', event => {
                if (frame) return;
                frame = requestAnimationFrame(() => {
                    frame = null;
                    // Only the backdrop uses these, so only the backdrop gets them.
                    backdrop.style.setProperty('--mx', ((event.clientX / window.innerWidth) * 2 - 1).toFixed(2));
                    backdrop.style.setProperty('--my', ((event.clientY / window.innerHeight) * 2 - 1).toFixed(2));
                });
            }, { passive: true });
        }
        return backdrop;
    }

    // Warm light that follows the pointer over the pages (desktop only).
    function bindCandlelight(book) {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        let frame = null;
        book.addEventListener('pointermove', event => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = null;
                const light = book.querySelector('.candlelight');
                if (!light) return;
                const rect = book.getBoundingClientRect();
                light.style.setProperty('--cx', `${Math.round(event.clientX - rect.left)}px`);
                light.style.setProperty('--cy', `${Math.round(event.clientY - rect.top)}px`);
            });
        }, { passive: true });
    }

    function dust(count = 18) {
        return `<div class="dust" aria-hidden="true">${Array.from({ length: count }, (_, i) =>
            `<span class="mote" style="--x:${(i * 41 + 13) % 100}%;--y:${(i * 29 + 31) % 100}%;--t:${(i % 6) * 0.9}s;--s:${1.5 + (i % 3)}px"></span>`).join('')}</div>`;
    }

    window.Portfolio.motion = { castSpell, speak, sparks, breakSeal, mendSeal, sendRaven, inkPage, createBackdrop, bindCandlelight, dust, wait };
})();
