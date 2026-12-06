const fs = require('node:fs');
const path = require('node:path');
const source = __dirname;
const project = path.resolve(source, '../../..');
const output = path.join(project, 'output/review/workshop-v1');
const destination = 'C:/Users/wang/.codex/visualizations/2026/11/10/01a1c438-d720-73a0-b6bf-d4499f4bcc9e/equipment-workshop-review.html';
let html = fs.readFileSync(path.join(source, 'template.html'), 'utf8');
const values = {
    FONT_CN: fs.readFileSync(path.join(project, 'tools/home-front/approved/fonts/drift-chinese-ui-v6.ttf')).toString('base64'),
    FONT_LATIN: fs.readFileSync(path.join(project, 'tools/home-front/approved/fonts/drift-latin.ttf')).toString('base64'),
    BG: fs.readFileSync(path.join(output, 'workshop-background.webp')).toString('base64'),
    CATALOG: fs.readFileSync(path.join(output, 'catalog.json'), 'utf8'),
    WEAPONS: fs.readFileSync(path.join(output, 'weapon-stats.json'), 'utf8'),
    WORKSHOP_JS: fs.readFileSync(path.join(source, 'workshop.js'), 'utf8'),
};
for (const [key, value] of Object.entries(values)) html = html.replace('__' + key + '__', () => value);
html = html.replace('__MODELS__', () => fs.readFileSync(path.join(output, 'models-packed.txt'), 'utf8'));
html = html.replace('__MODEL_FUNCTIONS__', () => fs.readFileSync(path.join(output, 'model-functions.js'), 'utf8'));
if (/__[A-Z_]+__/.test(html)) throw Error('Unresolved template value');
if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|<!doctype|<html[ >]|<body[ >]/i.test(html)) throw Error('Inline contract violation');
if (Buffer.byteLength(html) >= 1_000_000) throw Error('Inline preview exceeds 1 MB');
fs.writeFileSync(destination, html);
fs.writeFileSync(path.join(output, 'equipment-workshop-review.html'), html);
fs.writeFileSync(path.join(output, 'design-notes.json'), JSON.stringify({
    scope: 'review-only; production game and public site unchanged',
    composition: 'distant car and round platform upper left; foreground part on rectangular maintenance pedestal; indicators right',
    scene: 'single perspective camera for both live 3D platforms and models; backdrop extends same blue pixel room into maintenance bay',
    interactions: ['four categories', 'arrow/chip selection', 'drag rotates current part', 'automatic car and part rotation', 'local equip/purchase/upgrade preview', 'zero-to-target staggered metric entry', 'semi-transparent next-upgrade preview', 'garage/equipment shared-scene pullback'],
    assets: {
        background: path.join(output, 'workshop-background-source.png'),
        embeddedWebP: path.join(output, 'workshop-background.webp'),
        generation: 'built-in image_gen editing existing home-showroom-pixel-v3.webp; final elevated composition',
        finalGenerationPrompt: 'Elevated 28-degree pulled-back 16:9 blue pixel garage. Rear wall in top third, two thirds open tiled floor. Reserve upper-left floor for distant car and round stand; center-right foreground for rectangular part stand; darker right for metrics. Retain palms/ocean on left, blue tools/cabinets/shutter on right, no baked cars or platforms.',
        models: 'Existing approved equipment-gallery meshes and game equipment catalog; packed inline',
    },
    destination,
    bytes: Buffer.byteLength(html),
}, null, 2));
console.log(JSON.stringify({ destination, bytes: Buffer.byteLength(html) }));
