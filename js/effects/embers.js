// Slow rising embers behind the book. Pure CSS animation; hidden with reduced motion.
(function () {
    'use strict';

    const EMBER_COUNT = 4; // a calm background leaves the frame time to the turning pages

    function createEmbers(container) {
        for (let i = 0; i < EMBER_COUNT; i++) {
            const ember = document.createElement('span');
            const duration = 10 + Math.random() * 8;
            ember.className = 'ember';
            ember.style.setProperty('--size', `${4 + Math.random() * 6}px`);
            ember.style.setProperty('--left', `${Math.random() * 100}%`);
            ember.style.setProperty('--duration', `${duration}s`);
            ember.style.setProperty('--drift', `${(Math.random() * 2 - 1) * 130}px`);
            ember.style.setProperty('--delay', `${-Math.random() * duration}s`);
            container.appendChild(ember);
        }
    }

    window.Portfolio.createEmbers = createEmbers;
})();
