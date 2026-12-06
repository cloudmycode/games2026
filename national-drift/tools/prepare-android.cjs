const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const build = path.resolve(process.argv[2] || path.join(root, 'build/android'));
const data = path.join(build, 'data');
const ui = path.join(data, 'native-ui');
if (!fs.existsSync(path.join(data, 'src/settings.json'))) throw new Error('Export current Cocos Android assets before preparing the presentation.');
fs.mkdirSync(ui, { recursive: true });
fs.writeFileSync(path.join(ui, 'index.html'), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><link rel="icon" href="data:,"><title>National Drift</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#GameCanvas{display:none}</style></head><body><canvas id="GameCanvas" tabindex="-1"></canvas><!-- Polyfills bundle. --><script src="android-bridge.js"></script></body></html>`);
require('./prepare-home.cjs')(ui);
fs.copyFileSync(path.join(__dirname, 'home-front/android-bridge.js'), path.join(ui, 'android-bridge.js'));
fs.copyFileSync(path.join(__dirname, 'android-privacy.html'), path.join(ui, 'privacy.html'));
fs.mkdirSync(path.join(ui, 'loading'), { recursive: true });
fs.copyFileSync(path.join(root, 'output/loading/missile-chase.png'), path.join(ui, 'loading/missile-chase.png'));
// Android shows the same loading artwork natively until the game and current UI are ready.
const settingsFile = path.join(data, 'src/settings.json');
const settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
settings.splashScreen = { totalTime: 0 };
fs.writeFileSync(settingsFile, JSON.stringify(settings));
const uiManifest = JSON.parse(fs.readFileSync(path.join(ui, 'home-ui/manifest.json'), 'utf8'));
const scriptFile = path.join(data, 'assets/main/index.js');
const script = fs.readFileSync(scriptFile, 'utf8');
if (!script.includes('com/cocos/game/NativePresentation')) throw new Error('Android export is stale: current presentation bridge is missing.');
const manifest = { builtAt: new Date().toISOString(), uiHash: uiManifest.hash, uiRevision: uiManifest.reviewRevision,
 gameScriptSha256: crypto.createHash('sha256').update(script).digest('hex'),
 startup: 'native-ui/loading/missile-chase.png', icon: 'approved version 1', runtime: 'native Cocos gameplay / shared approved UI' };
fs.writeFileSync(path.join(data, 'android-build-info.json'), JSON.stringify(manifest, null, 2));
console.log('Prepared current Android UI and custom loading artwork:', uiManifest.hash);
