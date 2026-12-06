const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function audioRuntime(browser = true, stored) {
    let now = 100000;
    const sources = [];
    const pending = [];
    const handlers = new Map();
    const storage = new Map(stored ? [['tide-dock.audio.v1', stored]] : []);
    class Source {
        playing = false;
        plays = 0;
        pauses = 0;
        play() { this.playing = true; this.plays++; }
        pause() { this.playing = false; this.pauses++; }
        stop() { this.playing = false; }
    }
    class Node {
        addChild() {}
        addComponent() { const source = new Source(); sources.push(source); return source; }
        destroy() {}
    }
    const game = {
        on: (event, handler, owner) => handlers.set(event, { handler, owner }),
        off: event => handlers.delete(event),
    };
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync('assets/scripts/DockAudio.ts', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    vm.runInNewContext(code, {
        exports, Date: { now: () => now },
        require: () => ({ Node, AudioSource: Source, AudioClip: class {}, game,
            Game: { EVENT_HIDE: 'hide', EVENT_SHOW: 'show' },
            sys: { isBrowser: browser, localStorage: {
                getItem: key => storage.get(key) ?? null,
                setItem: (key, value) => storage.set(key, value),
            } },
            resources: { load: (path, type, callback) => pending.push(() => callback(null, { name: path })) },
        }),
    });
    const audio = new exports.DockAudio(new Node());
    return { audio, exports, sources, pending, storage, handlers,
        advance: () => { now += 1000; },
        load: () => { for (const load of pending.splice(0)) load(); },
        event: event => { const h = handlers.get(event); h.handler.call(h.owner); },
    };
}

const browser = audioRuntime();
assert.equal(browser.sources[0].plays, 0);
browser.audio.interact();
browser.load();
const music = browser.sources[0];
assert.equal(music.plays, 1, 'The first gesture starts asynchronously loaded music');
assert.equal(music.loop, true);
browser.audio.interact();
assert.equal(music.plays, 1, 'Further taps do not restart the loop');
browser.audio.update(100);
assert.ok(music.volume > 0 && music.volume <= .42);

const voices = browser.sources.length;
browser.audio.play('car');
browser.audio.play('car');
assert.equal(browser.sources.filter(s => s.clip?.name.endsWith('CarBeep')).reduce((n, s) => n + s.plays, 0), 1,
    'Rapid repeated inputs cannot stack identical beep cues');
browser.audio.toggleEffects();
assert.equal(browser.sources.filter(s => s.playing).length, 1, 'Muting effects stops all effect voices immediately');
browser.advance();
browser.audio.play('departure');
assert.equal(browser.sources.filter(s => s.clip?.name.endsWith('ShipDeparture')).reduce((n, s) => n + s.plays, 0), 0);
assert.equal(browser.sources.length, voices, 'Playback does not create audio nodes or players');

browser.audio.suspend('ad', true);
browser.event('hide');
browser.event('show');
assert.equal(music.playing, false, 'Returning to the foreground must not resume over an active ad');
browser.audio.suspend('ad', false);
assert.equal(music.playing, true);
browser.event('hide');
browser.audio.suspend('ad', true);
browser.audio.suspend('ad', false);
assert.equal(music.playing, false, 'Finishing an ad in the background must stay silent');
browser.event('show');
assert.equal(music.playing, true);
browser.audio.toggleMusic();
browser.event('hide');
browser.event('show');
assert.equal(music.playing, false, 'Background recovery preserves a muted preference');
const saved = browser.storage.get('tide-dock.audio.v1');
assert.deepEqual(JSON.parse(saved), { music: false, effects: false, musicVolume: 1, effectsVolume: 1 });
const restored = audioRuntime(false, saved);
restored.load();
assert.equal(restored.sources[0].plays, 0, 'Saved mute preferences survive a relaunch');

const native = audioRuntime(false);
native.load();
assert.equal(native.sources[0].plays, 1, 'Native music can start without a browser gesture');
native.audio.destroy();
assert.equal(native.handlers.size, 0);
assert.equal(native.sources.some(s => s.playing), false);
const destroyedWhileLoading = audioRuntime();
destroyedWhileLoading.audio.destroy();
destroyedWhileLoading.load();
assert.equal(destroyedWhileLoading.sources.length, 1, 'Late callbacks cannot resurrect a disposed audio bank');
const mix = audioRuntime(false);
mix.load();
for (let frame = 0; frame < 20; frame++) mix.audio.update(.1);
const bed = mix.sources[0];
const baseGain = bed.volume;
assert.equal(bed.clip.name, 'audio/HarborStroll', 'The approved unfaded score is the production music');
assert.ok(baseGain > 0 && baseGain < .3, 'Background music leaves room for the foreground effects');
mix.audio.play('car');
assert.ok(bed.volume <= baseGain * .8, 'A starting car gently lowers the music');
mix.audio.play('departure');
const shipGain = bed.volume;
assert.ok(shipGain < baseGain * .7, 'The quieter ship horn remains audible over the music');
mix.audio.play('car');
assert.equal(bed.volume, shipGain, 'A second quieter event must not undo an active ship reduction');
mix.audio.play('victory');
const fanfareGain = bed.volume;
assert.ok(fanfareGain < baseGain * .25, 'All four victory horn hits have a quiet background');
for (let frame = 0; frame < 31; frame++) mix.audio.update(.1);
assert.equal(bed.volume, fanfareGain, 'Music must not swell over the last sustained horn');
for (let frame = 0; frame < 3; frame++) mix.audio.update(.1);
assert.ok(bed.volume > fanfareGain && bed.volume < baseGain, 'The music returns gradually after the horn tail');
for (let frame = 0; frame < 10; frame++) mix.audio.update(.1);
assert.equal(bed.volume, baseGain);
for (const asset of ['CarBeep', 'ShipArrival', 'ShipDeparture', 'Victory']) {
    const voice = mix.sources.find(s => s.clip?.name.endsWith(asset));
    assert.ok(voice.volume > baseGain * 1.8, `${asset} must remain audible over the music`);
}
mix.audio.destroy();
const controls = audioRuntime(false);
controls.load();
controls.audio.setMusicVolume(.4);
controls.audio.setEffectsVolume(.7);
for (let frame = 0; frame < 20; frame++) controls.audio.update(.1);
assert.ok(Math.abs(controls.sources[0].volume - baseGain * .4) < 1e-8);
const arrival = controls.sources.find(s => s.clip?.name.endsWith('ShipArrival'));
assert.ok(Math.abs(arrival.volume - .5 * .7) < 1e-8, 'Effect volume is separate from the music channel');
const previousSave = controls.storage.get('tide-dock.audio.v1');
controls.audio.setMusicVolume(.25, false);
assert.equal(controls.storage.get('tide-dock.audio.v1'), previousSave, 'Dragging updates playback without synchronous writes');
controls.audio.setMusicVolume(.25);
controls.audio.toggleMusic();
assert.equal(controls.audio.musicVolume, .25, 'Muting keeps the selected music level');
controls.audio.toggleMusic();
assert.equal(controls.audio.musicVolume, .25, 'Unmuting restores the chosen music level');
controls.audio.setEffectsVolume(0);
assert.equal(controls.audio.effectsEnabled, false);
assert.equal(controls.audio.musicEnabled, true, 'Muting effects cannot mute the background music');
controls.audio.setEffectsVolume(.6);
const volumes = audioRuntime(false, controls.storage.get('tide-dock.audio.v1'));
volumes.load();
assert.equal(volumes.audio.musicVolume, .25);
assert.equal(volumes.audio.effectsVolume, .6);
volumes.audio.setMusicVolume(0);
assert.equal(volumes.sources[0].playing, false, 'A zero music slider pauses its source');
assert.equal(volumes.audio.effectsEnabled, true);
volumes.audio.toggleMusic();
assert.equal(volumes.audio.musicEnabled, true, 'The switch can recover a channel set to zero');
const legacy = audioRuntime(false, '{"music":false,"effects":true}');
legacy.load();
assert.equal(legacy.audio.musicEnabled, false);
assert.equal(legacy.audio.effectsEnabled, true);
assert.equal(legacy.audio.musicVolume, 1, 'Older on/off-only saves migrate without changing their switches');
const clamped = browser.exports.readAudioPreference('{"musicVolume":3,"effectsVolume":-2}');
assert.equal(clamped.musicVolume, 1);
assert.equal(clamped.effectsVolume, 0);
controls.audio.destroy();
volumes.audio.destroy();
legacy.audio.destroy();
for (const raw of [null, 'bad', 'null', '[]']) {
    const value = browser.exports.readAudioPreference(raw);
    assert.equal(value.music, true);
    assert.equal(value.effects, true);
}
console.log('Audio playback, independent channel levels, drag persistence, legacy settings, mute, background/ad suspension, foreground mix and four-horn reduction passed.');
