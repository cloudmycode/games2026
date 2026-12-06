const fs = require('node:fs');
const path = require('node:path');

const project = path.resolve(__dirname, '..');
const output = path.join(project, 'build', 'web-release');
const coverMeta = JSON.parse(fs.readFileSync(path.join(project, 'assets', 'resources', 'HarborCover.png.meta'), 'utf8'));
const nativeFolder = ['assets', 'resources', 'native', coverMeta.uuid.slice(0, 2)];
const candidates = fs.readdirSync(path.join(output, ...nativeFolder))
    .filter(file => file.startsWith(coverMeta.uuid + '.') && file.endsWith('.png'));
if (candidates.length !== 1) throw new Error('Expected one exported HarborCover texture');

const coverUrl = './' + [...nativeFolder, candidates[0]].join('/');
const index = path.join(output, 'index.html');
const html = fs.readFileSync(index, 'utf8');
const placeholder = '__TIDE_DOCK_BOOT_COVER__';
if (html.includes(placeholder)) {
    fs.writeFileSync(index, html.replace(placeholder, coverUrl), 'utf8');
} else if (!html.includes(`data-src="${coverUrl}"`)) {
    throw new Error('Could not find the loading cover in the exported HTML');
}
console.log(`Loading cover reuses ${coverUrl}`);
fs.copyFileSync(path.join(project, 'native/engine/android/res/mipmap-xxxhdpi/ic_launcher.png'), path.join(output, 'tidedock-icon-v1.png'));
fs.copyFileSync(path.join(project, 'native/engine/ios/Images.xcassets/AppIcon.appiconset/180.png'), path.join(output, 'tidedock-touch-v1.png'));
fs.copyFileSync(path.join(project, 'privacy/android.html'), path.join(output, 'privacy.html'));
