'use strict';

const fs = require('node:fs');
const path = require('node:path');

exports.throwError = true;

exports.onBeforeCompressSettings = function (options, result) {
    if (!result.settings) throw new Error('Missing runtime settings for the harbor startup screen');

    // The HTML loading page already displays the cover and real download progress.
    const web = options.platform === 'web-mobile' || options.platform === 'web-desktop';
    const background = web
        ? { type: 'color', color: { x: 20 / 255, y: 88 / 255, z: 124 / 255, w: 1 } }
        : {
            type: 'custom',
            base64: 'data:image/png;base64,' + fs.readFileSync(
                path.resolve(__dirname, '../../assets/resources/HarborCover.png'),
            ).toString('base64'),
        };

    // Apply before settings compression so exported filenames include the correct content hash.
    result.settings.splashScreen = {
        displayRatio: 1,
        totalTime: web ? 0 : 500,
        watermarkLocation: 'default',
        autoFit: true,
        logo: { type: 'none' },
        background,
    };
};
