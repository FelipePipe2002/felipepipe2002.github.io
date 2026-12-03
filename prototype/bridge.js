// Talks to a prototype page open in the browser, through devserver.js.
//
//   node prototype/bridge.js status                 is a page connected?
//   node prototype/bridge.js stats                  frame times, CPU per frame, GPU, captures…
//   node prototype/bridge.js info                   GPU, screen, pixel ratio, browser
//   node prototype/bridge.js turn dir=1 count=3     turn pages (count presses, gap ms apart)
//   node prototype/bridge.js riffle count=10
//   node prototype/bridge.js cover open=false
//   node prototype/bridge.js bench kind=riffle      idle | turn | stacked | riffle | captures: stats over that action
//   node prototype/bridge.js set pixelRatio=1       pixelRatio, parallax, hud, compare, quality knobs
//   node prototype/bridge.js screenshot             saves what the page shows (canvas) to a file
//   node prototype/bridge.js eval code="..."        runs JS in the page and returns the result
//   node prototype/bridge.js log [n]                the page's console (last n lines)
//
// Values are parsed as JSON when they can be (numbers, true/false), else kept as text.

const PORT = Number(process.env.PORT) || 8000;
const base = `http://127.0.0.1:${PORT}/__bridge/`;
const [cmd = 'status', ...rest] = process.argv.slice(2);

const args = {};
for (const part of rest) {
    const i = part.indexOf('=');
    if (i < 0) { args._ = part; continue; }
    const key = part.slice(0, i);
    const raw = part.slice(i + 1);
    try { args[key] = JSON.parse(raw); } catch { args[key] = raw; }
}

(async () => {
    try {
        if (cmd === 'status' || cmd === 'stats') {
            console.log(JSON.stringify(await (await fetch(base + cmd)).json(), null, 2));
        } else if (cmd === 'log') {
            process.stdout.write(await (await fetch(base + 'log?n=' + (args._ || 60))).text());
        } else {
            const res = await fetch(base + 'run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cmd, args, timeout: args.timeout || 60000 })
            });
            console.log(JSON.stringify(await res.json(), null, 2));
        }
    } catch (error) {
        console.error('Bridge not reachable: is `node prototype/devserver.js` running?', error.message);
        process.exitCode = 1;
    }
})();
