// RGB stores sea, sand, and grass weights in the same UV space as the coastal painting.
const sharp = require('sharp');

const folder = 'assets/map/theme-paintings';
const width = 512;
const height = 768;
// Waterline and edge of meadow, sampled from top to bottom of coast-shoreline.jpg.
const boundaries = [
    [0.31, 0.50], [0.37, 0.55], [0.43, 0.64], [0.42, 0.58],
    [0.43, 0.60], [0.50, 0.63], [0.52, 0.63], [0.39, 0.60],
    [0.31, 0.55], [0.36, 0.54], [0.38, 0.52], [0.41, 0.54],
    [0.40, 0.54], [0.32, 0.51], [0.30, 0.54], [0.39, 0.58],
    [0.43, 0.58], [0.42, 0.56], [0.40, 0.54], [0.33, 0.53],
    [0.30, 0.58], [0.34, 0.61], [0.39, 0.57], [0.38, 0.54],
    [0.31, 0.49],
];

function smoothstep(low, high, value) {
    const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

async function buildMask() {
    const painting = await sharp(folder + '/coast-shoreline.jpg').resize(width, height).removeAlpha().raw().toBuffer();
    const mask = Buffer.alloc(painting.length);
    for (let y = 0; y < height; y++) {
        const row = y * (boundaries.length - 1) / (height - 1);
        const i = Math.min(Math.floor(row), boundaries.length - 2);
        const seaEdge = lerp(boundaries[i][0], boundaries[i + 1][0], row - i);
        const grassEdge = lerp(boundaries[i][1], boundaries[i + 1][1], row - i);
        for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 3;
            const r = painting[index], g = painting[index + 1], b = painting[index + 2];
            const u = x / (width - 1);
            const seaDistance = u - seaEdge;
            const grassDistance = u - grassEdge;
            const waterColor = smoothstep(4, 36, b - r) * smoothstep(7, 39, g - r);
            const grassColor = smoothstep(-20, 12, g - r) * (1 - smoothstep(0, 31, b - r));
            // Near a border, follow the actual painted colors. Keep offshore rocks in the ocean zone.
            const sea = lerp(1 - smoothstep(-0.028, 0.028, seaDistance), waterColor,
                0.86 * (1 - smoothstep(0.042, 0.105, Math.abs(seaDistance))));
            const grass = (1 - sea) * lerp(smoothstep(-0.043, 0.043, grassDistance), grassColor,
                0.75 * (1 - smoothstep(0.063, 0.13, Math.abs(grassDistance))));
            mask[index] = Math.round(255 * sea);
            mask[index + 2] = Math.round(255 * grass);
            mask[index + 1] = 255 - mask[index] - mask[index + 2];
        }
    }
    await sharp(mask, { raw: { width, height, channels: 3 } })
        .blur(5.2).png({ compressionLevel: 9 }).toFile(folder + '/coast-mask.png');
}

buildMask().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
