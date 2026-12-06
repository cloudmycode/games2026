const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'temp/music-program-tests');
execFileSync(process.execPath, ['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',
    path.join(root, 'assets/scripts/MusicShuffle.ts'), '--target', 'ES2017', '--module', 'commonjs',
    '--outDir', out, '--skipLibCheck']);
const { MusicShuffle } = require(path.join(out, 'MusicShuffle.js'));
const { raceMusicIds, parseAudioProfile, soundLevel, musicLevel } = require(path.join(out, 'SoundCatalog.js'));
for (const random of [() => 0, () => .99999, Math.random]) {
    const songs = new MusicShuffle(random);
    let last = null;
    for (let round = 0; round < 50; round++) {
        const bag = [];
        for (let i = 0; i < 4; i++) {
            const peek = songs.peek(); assert.equal(songs.peek(), peek);
            const song = songs.take(); assert.equal(song, peek); assert.notEqual(song, last);
            last = song; bag.push(song);
        }
        assert.deepEqual([...bag].sort(), [...raceMusicIds].sort());
    }
}
const legacy = parseAudioProfile(JSON.stringify({ version: 1, master: .6, engine: .3, effects: .4, choices: { start: 'classic' } }));
assert.equal(legacy.music, .35); assert.equal(legacy.master, .6); assert.equal(legacy.choices.start, 'classic');
const silentMusic = parseAudioProfile(JSON.stringify({ ...legacy, music: 0 }));
assert.equal(musicLevel(silentMusic), 0); assert(soundLevel('start-go', silentMusic) > 0);
assert(soundLevel('engine-idle', legacy) < legacy.master * legacy.engine);
assert(soundLevel('gunshot', legacy) < legacy.master * legacy.effects * .22);
assert.equal(parseAudioProfile(JSON.stringify({ ...legacy, music: 2 })).music, 1);
console.log('PASS 600 race selections, complete shuffled cycles, no boundary repeats, legacy volume migration and independent quiet music control.');
