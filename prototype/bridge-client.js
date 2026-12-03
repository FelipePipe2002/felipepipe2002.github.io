// The page's end of the dev bridge (see devserver.js / bridge.js): mirrors the console and
// errors to the server, posts stats every 2 s, and runs commands sent from a terminal.
// Does nothing when the page isn't served by devserver.js.

const ENDPOINT = '/__bridge/';
const buffer = [];

function record(level, parts) {
    const text = parts.map(p => {
        if (p instanceof Error) return p.stack || p.message;
        if (typeof p === 'object') { try { return JSON.stringify(p); } catch { return String(p); } }
        return String(p);
    }).join(' ');
    buffer.push({ t: Date.now(), level, text });
}

function mirrorConsole() {
    ['log', 'info', 'warn', 'error'].forEach(level => {
        const original = console[level].bind(console);
        console[level] = (...parts) => { record(level, parts); original(...parts); };
    });
    window.addEventListener('error', e => record('error', [`${e.message} (${e.filename}:${e.lineno})`]));
    window.addEventListener('unhandledrejection', e => record('error', ['Unhandled rejection:', e.reason]));
}

const post = (route, body) => fetch(ENDPOINT + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
}).catch(() => null);

export async function startBridge(api) {
    if (new URLSearchParams(window.location.search).has('nobridge')) return; // (test browsers)
    try {
        const res = await fetch(ENDPOINT + 'status');
        if (!res.ok) return;
    } catch { return; }
    mirrorConsole();
    console.info('[bridge] connected');

    // Console lines every second; stats and page info every two.
    let tick = 0;
    setInterval(() => {
        tick++;
        const body = { entries: buffer.splice(0) };
        if (tick % 2 === 0) {
            try { body.stats = api.stats(); } catch (e) { body.stats = { error: String(e) }; }
            if (tick === 2 || tick % 10 === 0) body.info = api.info();
        }
        if (body.entries.length || body.stats) post('log', body);
    }, 1000);

    // Commands: long-poll the server, run each, reply with its result.
    for (;;) {
        let commands = [];
        try {
            commands = await (await fetch(ENDPOINT + 'poll', { cache: 'no-store' })).json();
        } catch {
            await new Promise(r => setTimeout(r, 2000));
            continue;
        }
        for (const { id, cmd, args } of commands) {
            try {
                const fn = api.commands[cmd];
                if (!fn) throw new Error(`unknown command "${cmd}" (known: ${Object.keys(api.commands).join(', ')})`);
                const result = await fn(args || {});
                await post('reply', { id, ok: true, result: result === undefined ? null : result });
            } catch (error) {
                await post('reply', { id, ok: false, error: String(error && error.stack || error) });
            }
        }
    }
}
