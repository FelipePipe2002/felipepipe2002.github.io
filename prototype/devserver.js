// Dev server for the WebGL prototype: serves the site (like `python -m http.server`) and adds a
// small bridge so a page open in your browser can be driven and measured from a terminal.
//
//   node prototype/devserver.js            (http://localhost:8000/prototype/#skills)
//   node prototype/bridge.js stats         (from another terminal; see bridge.js)
//
// Only listens on 127.0.0.1. No dependencies.

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8000;
const OUT = process.env.BRIDGE_DIR || path.join(os.tmpdir(), 'grimoire-bridge');
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
    '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

// ---------- bridge state ----------

const queue = [];             // commands waiting for the page
let poller = null;            // the page's pending long-poll
let lastSeen = 0;             // when the page last polled
let pageInfo = null;
let lastStats = null;
const pending = new Map();    // command id -> waiting terminal request
const logs = [];              // console lines mirrored from the page
let nextId = 1;

const json = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
};
const readBody = req => new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
        try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
});
function flushQueue() {
    if (!poller || !queue.length) return;
    const res = poller;
    poller = null;
    json(res, 200, queue.splice(0));
}
// Screenshots arrive as data URLs; they're saved to files and replaced by the file path.
function saveImages(value, name) {
    if (typeof value === 'string' && value.startsWith('data:image/')) {
        const ext = value.startsWith('data:image/png') ? 'png' : 'jpg';
        const file = path.join(OUT, `${name}-${Date.now()}.${ext}`);
        fs.writeFileSync(file, Buffer.from(value.split(',')[1], 'base64'));
        return file;
    }
    if (value && typeof value === 'object') for (const k of Object.keys(value)) value[k] = saveImages(value[k], k);
    return value;
}

async function bridge(req, res, route, query) {
    if (route === 'status') {
        return json(res, 200, { connected: Date.now() - lastSeen < 30000, lastSeenSecondsAgo: lastSeen ? Math.round((Date.now() - lastSeen) / 1000) : null, page: pageInfo });
    }
    if (route === 'poll') {
        lastSeen = Date.now();
        if (poller) json(poller, 200, []);
        poller = res;
        flushQueue();
        setTimeout(() => { if (poller === res) { poller = null; json(res, 200, []); } }, 20000);
        req.on('close', () => { if (poller === res) poller = null; });
        return;
    }
    if (route === 'reply' && req.method === 'POST') {
        const body = await readBody(req);
        const waiting = pending.get(body.id);
        if (waiting) {
            pending.delete(body.id);
            clearTimeout(waiting.timer);
            json(waiting.res, 200, { ok: body.ok, result: saveImages(body.result, waiting.cmd), error: body.error });
        }
        return json(res, 200, { ok: true });
    }
    if (route === 'log' && req.method === 'POST') {
        const body = await readBody(req);
        lastSeen = Date.now();
        (body.entries || []).forEach(e => logs.push(`${new Date(e.t).toISOString().slice(11, 23)} [${e.level}] ${e.text}`));
        if (logs.length > 1000) logs.splice(0, logs.length - 1000);
        if (body.stats) lastStats = body.stats;
        if (body.info) pageInfo = body.info;
        return json(res, 200, { ok: true });
    }
    if (route === 'log') {
        const n = Number(query.get('n')) || 60;
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(logs.slice(-n).join('\n') + '\n');
    }
    if (route === 'stats') return json(res, 200, lastStats || { error: 'no stats yet' });
    if (route === 'run' && req.method === 'POST') {
        const body = await readBody(req);
        if (Date.now() - lastSeen > 30000) return json(res, 503, { ok: false, error: 'no page connected: open http://localhost:' + PORT + '/prototype/ in the browser' });
        const id = nextId++;
        const timeout = Number(body.timeout) || 30000;
        const timer = setTimeout(() => { pending.delete(id); json(res, 504, { ok: false, error: `no reply within ${timeout} ms` }); }, timeout);
        pending.set(id, { res, timer, cmd: body.cmd });
        queue.push({ id, cmd: body.cmd, args: body.args || {} });
        return flushQueue();
    }
    json(res, 404, { error: 'unknown bridge route' });
}

// ---------- static files ----------

function serveFile(req, res, pathname) {
    let file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, stat) => {
        if (!err && stat.isDirectory()) {
            if (!pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
            file = path.join(file, 'index.html');
        }
        fs.readFile(file, (readErr, data) => {
            if (readErr) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
            res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
            res.end(data);
        });
    });
}

http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/__bridge/')) {
        bridge(req, res, url.pathname.slice('/__bridge/'.length), url.searchParams).catch(e => json(res, 500, { error: String(e) }));
        return;
    }
    serveFile(req, res, url.pathname);
}).listen(PORT, '127.0.0.1', () => {
    console.log(`Serving ${ROOT} at http://localhost:${PORT}/  (prototype: http://localhost:${PORT}/prototype/#skills)`);
    console.log(`Bridge screenshots go to ${OUT}`);
});
