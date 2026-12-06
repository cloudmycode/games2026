const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const output = path.resolve(process.argv[2] || 'build/web-release');
const android = process.argv.includes('--android');
const index = path.join(output, 'index.html');
if (!fs.existsSync(index)) throw new Error('Web build index.html is missing: ' + output);
let html = fs.readFileSync(index, 'utf8').replace(/<title>[^<]*<\/title>/, android ? '<title>Squad Breakout</title>' : '<title>火力突围</title>');
// Clear the actual engine startup settings, including the embedded default logo.
// Rehash every changed file and update its importer, preserving MD5 cache busting.
function rewriteHashed(dir, pattern, transform) {
    const name = fs.readdirSync(dir).find(n => pattern.test(n));
    if (!name) throw new Error('Missing build artifact: ' + pattern);
    const body = transform(fs.readFileSync(path.join(dir, name), 'utf8'));
    const hash = crypto.createHash('md5').update(body).digest('hex').slice(0, 5);
    const next = name.replace(/\.[a-f0-9]{5}(?=\.)/, '.' + hash);
    fs.writeFileSync(path.join(dir, next), body);
    if (name !== next) fs.unlinkSync(path.join(dir, name));
    return { name, next };
}
const settings = rewriteHashed(path.join(output, 'src'), /^settings\.[a-f0-9]+\.json$/, body => {
    const data = JSON.parse(body);
    data.splashScreen = { totalTime: 0, displayRatio: 1, autoFit: true, logo: { type: 'none' }, background: { type: 'default', color: { x: .063, y: .102, z: .22, w: 1 } } };
    return JSON.stringify(data);
});
const app = rewriteHashed(output, /^application\.[a-f0-9]+\.js$/, body => body.split(settings.name).join(settings.next));
const entry = rewriteHashed(output, /^index\.[a-f0-9]+\.js$/, body => body.split(app.name).join(app.next));
html = html.split(entry.name).join(entry.next);
const web = path.join(__dirname, 'web');
fs.cpSync(path.join(web, 'fonts'), path.join(output, 'fonts'), { recursive: true });
for (const file of ['startup.webp', 'boot.css', 'boot.js']) fs.copyFileSync(path.join(web, file), path.join(output, file));
const version = crypto.createHash('md5').update(fs.readFileSync(path.join(web, 'boot.js'))).update(fs.readFileSync(path.join(web, 'boot.css'))).update(fs.readFileSync(path.join(web, 'startup.webp'))).update(fs.readFileSync(path.join(web, 'fonts/breakout-cn.woff'))).update(fs.readFileSync(path.join(web, 'fonts/breakout-en.woff'))).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(output, 'boot.css'), fs.readFileSync(path.join(web, 'boot.css'), 'utf8').replace('./startup.webp', './startup.webp?v=' + version).replace(/breakout-(cn|en)\.woff/g, '$&?v=' + version));
if (!html.includes('id="game-boot"')) {
    html = html.replace('</head>', '<link rel="preload" as="image" href="./startup.webp?v=' + version + '"><link rel="preload" as="font" type="font/woff" crossorigin href="./fonts/breakout-cn.woff?v=' + version + '"><link rel="preload" as="font" type="font/woff" crossorigin href="./fonts/breakout-en.woff?v=' + version + '"><link rel="stylesheet" href="./boot.css?v=' + version + '"></head>');
    html = html.replace('<body>', '<body>\n' + fs.readFileSync(path.join(web, 'boot.html'), 'utf8') + '\n<script src="./boot.js?v=' + version + '"></script>');
    html = html.replace('console.error(err);', 'console.error(err); window.gameBoot && window.gameBoot.fail();');
} else {
    html = html.replace(/(boot\.(?:js|css)\?v=)[a-f0-9]+/g, '$1' + version).replace(/(startup\.webp\?v=)[a-f0-9]+/g, '$1' + version);
    html = html.replace(/(breakout-(?:cn|en)\.woff\?v=)[a-f0-9]+/g, '$1' + version);
}
fs.writeFileSync(index, html, 'utf8');
const review = path.resolve(__dirname, '../audio-review');
if (!android && fs.existsSync(review)) fs.cpSync(review, path.join(output, 'audio-review'), { recursive: true });
const zip = path.resolve(__dirname, '../build/audio-review.zip');
if (!android && fs.existsSync(zip)) fs.copyFileSync(zip, path.join(output, 'audio-review.zip'));
console.log('Prepared web release: ' + output);
