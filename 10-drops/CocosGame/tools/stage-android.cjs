const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Gradle resolves junctions before checking for non-ASCII project paths on Windows.
const root = path.resolve(__dirname, '..');
const staging = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'pop-it-for-me-android-staging'));
if (!/^[\x20-\x7e]+$/.test(staging)) throw new Error('Use a staging directory with an ASCII path.');
if (staging === root || staging.startsWith(root + path.sep)) throw new Error('Use a stage outside the Creator project.');
const inputs = ['native/engine/android', 'native/engine/common', 'build/android/data', 'build/android/proj'];
for (const name of inputs) {
  const from = path.join(root, name);
  const to = path.join(staging, name);
  fs.cpSync(from, to, {recursive: true, filter: file => {
    if (file === from) return true;
    return !['.gradle', '.idea', 'build', '.cxx'].includes(path.basename(file));
  }});
}
const android = path.join(staging, 'build/android').replace(/\\/g, '/');
const native = path.join(staging, 'native/engine/android').replace(/\\/g, '/');
const config = path.join(android, 'proj/gradle.properties');
const original = fs.readFileSync(config, 'utf8');
fs.writeFileSync(config, original.replace(/^RES_PATH=.*$/m, `RES_PATH=${android}`).replace(/^NATIVE_DIR=.*$/m, `NATIVE_DIR=${native}`));
console.log(path.join(android, 'proj'));
