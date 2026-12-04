// Starts the WebGL scene (full quality only; see util.renderQuality()). Loaded as a module after
// the classic scripts, so it runs before the HTML book is laid out (that waits for its data):
// html.gl-scene makes the book leave room for the desk. If this module can't load (no WebGL,
// three.js missing) the class is never set and the HTML book is simply the site; if the scene
// fails to start, the class is removed and the book lays itself out again without it.

import { startScene } from './scene.js';

const Portfolio = window.Portfolio;
if (!Portfolio.bookExit.signal.aborted && !Portfolio.util.renderQuality().lite) {
    const root = document.documentElement;
    root.classList.add('gl-scene');
    // (The canvas whose context passed the quality check, if there is one: no second context.)
    const canvas = Portfolio.util.takeGlCanvas() || document.createElement('canvas');
    canvas.className = 'gl-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    Portfolio.sceneReady = startScene({ canvas })
        .then(scene => (Portfolio.scene = scene))
        .catch(async error => {
            console.error('The WebGL scene could not start; showing the book on its own.', error);
            canvas.remove();
            root.classList.remove('gl-scene', 'gl-active');
            const html = await Portfolio.bookReady;
            html?.rebuild();
            return null;
        });
}
