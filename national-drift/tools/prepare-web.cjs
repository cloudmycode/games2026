const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const build = path.resolve(process.argv[2] || path.join(root, 'build/web-quiet-race'));
const compiled = path.join(root, 'temp/sound-catalog');
fs.mkdirSync(compiled, { recursive: true });
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js', path.join(root,'assets/scripts/SoundCatalog.ts'), '--target','ES2017','--module','commonjs','--outDir',compiled,'--skipLibCheck'], {stdio:'inherit'});
const catalog = '(function(exports){\n' + fs.readFileSync(path.join(compiled,'SoundCatalog.js'),'utf8') + '\n})(window.NationalDriftAudioCatalog={});';
const name = 'catalog.'+crypto.createHash('sha256').update(catalog).digest('hex').slice(0,12)+'.js';
const library = path.join(root,'output/sound-library');
for (const file of fs.readdirSync(library)) if (/^catalog\.[a-f0-9]+\.js$/.test(file)) fs.unlinkSync(path.join(library,file));
fs.writeFileSync(path.join(library,name),catalog);
fs.writeFileSync(path.join(library,'index.html'),fs.readFileSync(path.join(root,'tools/audio/sound-library.template.html'),'utf8').replace('__CATALOG_JS__',name).replace('__SOUND_LOCALE__',fs.readFileSync(path.join(root,'tools/audio/sound-library-locale.js'),'utf8')));
for(const folder of ['sound-library','engine-audition','loading','music-audition']) fs.cpSync(path.join(root,'output',folder),path.join(build,folder),{recursive:true});
const index = path.join(build,'index.html');
let html = fs.readFileSync(index,'utf8');
// Replace the project's own loading fragment so repeated preparation stays idempotent.
html = html.replace(/<style id="race-loading-style">[\s\S]*?<\/style>/g, '');
html = html.replace(/<style>\s*#race-loading[\s\S]*?<\/style>/, '');
html = html.replace(/<div id="race-loading"[\s\S]*?<\/script>/, '');
html = html.replace(/<title>.*?<\/title>/, '<title>VELOCITY DRIFT</title>');
html = html.replace(/<link[^>]+rel=["']icon["'][^>]*>/g, '');
html = html.replace('</head>', '<link rel="icon" type="image/svg+xml" href="favicon.svg">\n</head>');
fs.copyFileSync(path.join(root, 'tools/home-front/favicon.svg'), path.join(build, 'favicon.svg'));
html = html.replace('<body>', '<body>\n' + fs.readFileSync(path.join(root,'tools/loading-screen.html'),'utf8'));
// Our ready-event loading page already covers initialization. Cocos's hidden splash
// advances with clamped frame time, so slow renderers can otherwise wait minutes.
const bootstrapName = html.match(/System\.import\('\.\/([^']+)'\)/)?.[1];
if (!bootstrapName) throw new Error('Cocos bootstrap entry is missing');
const bootstrapFile = path.join(build, bootstrapName), bootstrapSource = fs.readFileSync(bootstrapFile, 'utf8');
const applicationName = bootstrapSource.match(/\.\/(application\.[^"']+\.js)/)?.[1];
if (!applicationName) throw new Error('Cocos application module is missing');
const applicationSource = fs.readFileSync(path.join(build, applicationName), 'utf8');
if (!applicationSource.includes('splashScreen: { totalTime: 0 }')) {
    const applicationNext = applicationSource.replace('overrideSettings: {', 'overrideSettings: {\n                splashScreen: { totalTime: 0 },');
    if (applicationNext === applicationSource) throw new Error('Cannot configure the Cocos loading override');
    const applicationNextName = 'application.' + crypto.createHash('sha256').update(applicationNext).digest('hex').slice(0,12) + '.js';
    fs.writeFileSync(path.join(build, applicationNextName), applicationNext);
    const bootstrapNext = bootstrapSource.replaceAll(applicationName, applicationNextName);
    const bootstrapNextName = 'index.' + crypto.createHash('sha256').update(bootstrapNext).digest('hex').slice(0,12) + '.js';
    fs.writeFileSync(path.join(build, bootstrapNextName), bootstrapNext);
    html = html.replace('./' + bootstrapName, './' + bootstrapNextName);
}
fs.writeFileSync(index,html);
require('./prepare-home.cjs')(build);
fs.writeFileSync(path.join(build,'loading-preview.html'), '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>横屏加载画面预览</title></head><body>' + fs.readFileSync(path.join(root,'tools/loading-screen.html'),'utf8') + '</body></html>');
console.log('Prepared landscape loading scene and sound library:',name);
