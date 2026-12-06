/* The trial keeps an independent comparison preference for the shared production projection. */
(() => {
    'use strict';
    window.installDriftPlanarPreview = function(app, status) {
        const preference = 'national-drift/trial-planar-shadows';
        status.planarShadows = localStorage.getItem(preference) !== 'off';
        const prepare = view => view.setCarShadowsEnabled(status.planarShadows);
        const prototype = Object.getPrototypeOf(app.world), sync = prototype.sync;
        prototype.sync = function(...args) { const result = sync.apply(this, args); prepare(this); return result; };
        status.setPlanarShadows = enabled => {
            status.planarShadows = !!enabled;
            localStorage.setItem(preference, enabled ? 'on' : 'off');
            prepare(app.world);
        };
        prepare(app.world);
    };
})();
