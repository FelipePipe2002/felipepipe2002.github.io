// Motion for the book: the wand spell, sparks, wax seals, the raven post, ink reveal,
// and the backdrop (floating candles, raven constellation, opening light, dust, candlelight).
// Everything checks prefers-reduced-motion (and soft quality, util.calmEffects) and does nothing
// (or the plain result) when it's on.
(function () {
    'use strict';

    const { util, art } = window.Portfolio;
    const reduced = () => util.calmEffects();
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

    // A raven comes for the letter: in through the library window (inside the WebGL scene; off the
    // top-right corner otherwise), swooping down to it with steady wingbeats. It hovers while the
    // letter folds and seals, grips it, and climbs back out the way it came, smaller as it goes,
    // shedding a feather; a few sparks where it leaves.
    async function sendRaven(layer, button) {
        const letterEl = button.querySelector('.raven-letter');
        if (reduced() || !letterEl || button.classList.contains('is-sending')) return;
        button.classList.add('is-sending');
        const { x, y, rect } = centerOf(letterEl);
        const away = window.Portfolio.scene?.windowPoint?.() || { x: window.innerWidth + 90, y: -90 };
        const size = Math.max(78, rect.width * 3.2);
        const perch = { x, y: y - rect.height * 0.95 };

        const flight = document.createElement('div');
        flight.className = 'raven-flight';
        flight.style.cssText = `left:0;top:0;width:${size}px`;
        flight.innerHTML = `${art.flyingRaven('flying-raven')}<div class="raven-claws">${art.letter('raven-letter is-carried')}</div>`;
        const claws = flight.querySelector('.raven-claws');
        claws.style.width = `${rect.width}px`;
        layer.appendChild(flight);

        // Along a curve, banking with it, facing the way it flies, growing as it nears.
        const along = (p0, c1, c2, p1, s0, s1, fade = false) => {
            const frames = [];
            const point = t => [0, 1].map(k => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t ** 2 * c2[k] + t ** 3 * p1[k]);
            for (let i = 0; i <= 24; i++) {
                const t = i / 24;
                const [px, py] = point(t);
                const [qx, qy] = point(Math.min(1, t + 0.02));
                const [ox, oy] = point(Math.max(0, t - 0.02));
                const dx = qx - ox;
                const facing = dx < 0 ? -1 : 1;
                const bank = Math.max(-28, Math.min(28, Math.atan2(qy - oy, Math.abs(dx) + 0.001) * 180 / Math.PI));
                const s = s0 + (s1 - s0) * t;
                frames.push({
                    transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) rotate(${(bank * facing).toFixed(1)}deg) scale(${(s * facing).toFixed(3)}, ${s.toFixed(3)})`,
                    opacity: fade ? Math.min(1, (1 - t) * 4) : Math.min(1, t * 5)
                });
            }
            return frames;
        };
        const p = v => [v.x, v.y];
        const dir = away.x > x ? 1 : -1;

        // In: down from the window, a swoop past the letter and back to hover over it.
        await flight.animate(along(p(away), [away.x - dir * 160, away.y + 220], [x + dir * 170, perch.y - 140], p(perch), 0.3, 1),
            { duration: 1150, easing: 'cubic-bezier(.3,.1,.35,1)', fill: 'forwards' }).finished.catch(() => null);
        // It hovers, bobbing, while the letter folds and seals.
        flight.classList.add('is-hovering');
        button.classList.add('is-sealed');
        await wait(520);
        // It grips the letter.
        letterEl.style.visibility = 'hidden';
        claws.classList.add('is-holding');
        flight.classList.remove('is-hovering');
        await wait(120);
        // Out: up and away, back the way it came, shedding a feather.
        feather(layer, perch.x, perch.y + 6, dir);
        setTimeout(() => feather(layer, perch.x + dir * 40, perch.y - 30, dir), 260);
        await flight.animate(along(p(perch), [x - dir * 50, perch.y - 150], [away.x - dir * 220, away.y + 120], p(away), 1, 0.28, true),
            { duration: 1500, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' }).finished.catch(() => null);
        if (away.x < window.innerWidth && away.y > 0) sparks(layer, away.x, away.y, { count: 10, spread: 45 });
        flight.remove();

        letterEl.style.visibility = '';
        button.classList.remove('is-sealed');
        letterEl.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
        button.classList.remove('is-sending');
    }

    // A dark feather drifting down, swaying, fading.
    function feather(layer, x, y, dir = 1, phoenix = false) {
        const el = document.createElement('span');
        el.className = phoenix ? 'raven-feather phoenix-feather' : 'raven-feather';
        el.style.cssText = `left:${x}px;top:${y}px`;
        layer.appendChild(el);
        const sway = 26 * dir;
        el.animate([
            { transform: 'translate(-50%, -50%) rotate(-20deg)', opacity: 0 },
            { transform: `translate(calc(-50% + ${sway}px), calc(-50% + 30px)) rotate(25deg)`, opacity: 0.9, offset: 0.25 },
            { transform: `translate(calc(-50% - ${sway * 0.6}px), calc(-50% + 70px)) rotate(-18deg)`, opacity: 0.8, offset: 0.55 },
            { transform: `translate(calc(-50% + ${sway * 0.4}px), calc(-50% + 115px)) rotate(14deg)`, opacity: 0 }
        ], { duration: phoenix ? 4400 : 2400, easing: 'ease-in-out' }).finished.then(() => el.remove());
    }

    function phoenixFeather(layer, book) {
        if (reduced()) return;
        const { x, rect } = centerOf(book);
        feather(layer, x, Math.max(26, rect.top + 35), 1, true);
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
        window.Portfolio.scene?.pageInked();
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

    // Specks of gold dust drifting up from the open book and fading, on their own clocks.
    function createMotes(stage) {
        const motes = document.createElement('div');
        motes.className = 'book-motes';
        motes.setAttribute('aria-hidden', 'true');
        motes.innerHTML = Array.from({ length: 14 }, (_, i) => {
            const r = k => { const v = Math.sin((i + 1) * 91.7 + k * 13.3) * 43758.5453; return v - Math.floor(v); };
            return `<span class="gold-mote" style="--x:${(r(1) * 180 - 90).toFixed(1)};--y:${(55 + r(2) * 40).toFixed(1)}%;--d:${(7 + r(3) * 7).toFixed(1)}s;--t:${(-r(4) * 14).toFixed(1)}s;--dx:${((r(5) - 0.5) * 60).toFixed(0)}px;--s:${(3 + r(6) * 3).toFixed(1)}px"></span>`;
        }).join('');
        stage.appendChild(motes);
        return motes;
    }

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

        // (It follows the pointer a little; not in soft quality, where it holds still.)
        if (window.matchMedia('(hover: hover)').matches && !util.renderQuality().soft) {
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

    async function unfurlToCV(scroll) {
        const cover = document.createElement('div');
        cover.className = 'cv-transition';
        cover.setAttribute('aria-hidden', 'true');
        cover.innerHTML = '<div class="cv-transition-paper"></div><div class="cv-transition-color"></div>';
        document.body.appendChild(cover);

        const w = scroll.width / window.innerWidth;
        const h = scroll.height / window.innerHeight;
        const paper = cover.querySelector('.cv-transition-paper');
        await paper.animate([
            { opacity: 0, transform: `translate(${scroll.x}px, ${scroll.y}px) scale(${w}, ${h})` },
            {
                opacity: 1,
                transform: `translate(${scroll.x * 0.82}px, ${scroll.y * 0.56}px) scale(${w + (1 - w) * 0.22}, ${h + 0.3})`,
                offset: 0.53
            },
            { opacity: 1, transform: 'translate(0, 0) scale(1)' }
        ], { duration: 650, easing: 'cubic-bezier(.36,.04,.2,1)', fill: 'forwards' }).finished;
        await cover.querySelector('.cv-transition-color').animate(
            [{ opacity: 0 }, { opacity: 1 }], { duration: 170, fill: 'forwards' }).finished;
    }

    window.Portfolio.motion = { castSpell, speak, sparks, createMotes, breakSeal, mendSeal, sendRaven, phoenixFeather, unfurlToCV, inkPage, createBackdrop, bindCandlelight, dust, wait };
})();
