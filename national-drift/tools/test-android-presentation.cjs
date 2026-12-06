const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
const root = path.resolve(__dirname, '..');
const source = ts.transpileModule(fs.readFileSync(path.join(root, 'assets/scripts/AndroidPresentation.ts'), 'utf8'),
 { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;

async function main() {
 const listeners = new Map(), packets = [];
 const context = { exports: {}, require: () => ({ sys: { isNative: true, os: 'Android', OS: { ANDROID: 'Android' } }, native: {
  jsbBridgeWrapper: { addNativeEventListener: (name, fn) => listeners.set(name, fn), removeNativeEventListener: name => listeners.delete(name) },
  reflection: { callStaticMethod: (_class, _method, _signature, packet) => packets.push(JSON.parse(packet)) },
 } }) };
 vm.runInNewContext(source, context);
 const { AndroidPresentation, AndroidHomePresentation, AndroidResultsPresentation } = context.exports;
 const transport = new AndroidPresentation(), home = new AndroidHomePresentation(transport), results = new AndroidResultsPresentation(transport);
 const emit = value => listeners.get('national-drift:ui')(JSON.stringify(value));
 let balance = 500, audio = 0, commands = [], resultCommands = [];
 home.connect({ state: () => ({ selected: 'derby', balance }), models: () => ({ cars: { derby: {} }, attachments: {} }),
  command(action, value) { commands.push([action, value]); if (action === 'buy') balance -= 100; }, unlockAudio() { audio++; } });
 results.connect({ state: () => ({ key: '1', phase: 'result' }), models: () => ({ trophy: {}, cars: {} }), command: action => resultCommands.push(action) });
 home.open('home'); assert.equal(home.active, true);
 home.sync(); const afterSync = packets.length; home.sync(); assert.equal(packets.length, afterSync, 'Unchanged state is not retransmitted');
 emit({ type: 'home-command', action: 'buy', value: 'feiyan' }); home.sync();
 assert.equal(packets.at(-1).state.balance, 400, 'Cocos-owned purchase state returns to UI');
 emit({ type: 'home-command', action: 'navigate', value: 'garage' }); assert.equal(home.page, 'garage');
 emit({ type: 'unlock-audio' }); assert.equal(audio, 1);
 assert.equal(transport.transition(() => {}), false, 'Unready UI uses synchronous fallback');
 emit({ type: 'ready' }); await home.ready;
 let committed = 0, completed = 0;
 assert.equal(transport.transition(() => committed++, () => completed++), true);
 const transition = packets.at(-1);
 emit({ type: 'transition-commit', id: transition.id }); assert.equal(committed, 1); assert.equal(completed, 0);
 emit({ type: 'transition-complete', id: transition.id }); assert.equal(completed, 1);
 results.sync(); results.sync(); assert.equal(packets.filter(p => p.type === 'result-models').length, 1);
 emit({ type: 'result-command', action: 'continue' }); assert.deepEqual(resultCommands, ['continue']);
 home.hide(); assert.equal(home.active, false); results.hide(); assert.equal(results.active, false);
 home.destroy(); results.destroy(); assert.equal(listeners.size, 0, 'Native event listeners are released');

 const posted = [], events = [];
 let connectedHome, connectedResults, page = 'home', active = false;
 const browser = { NativeDrift: { postMessage: message => posted.push(JSON.parse(message)) }, Event: class { constructor(type) { this.type = type; } },
  window: { DriftFrontEnd: { ready: Promise.resolve(), connect(host) { connectedHome = host; },
   open(next) { page = next; active = true; }, hide() { active = false; }, sync() {}, updateModels() {},
   transition(commit, complete) { commit(); complete(); return true; } },
   DriftRaceResults: { connect(host) { connectedResults = host; }, sync() {}, hide() {} }, dispatchEvent(event) { events.push(event.type); } },
  document: { dispatchEvent() {}, getElementById() { return null; } }, KeyboardEvent: class {} };
 vm.runInNewContext(fs.readFileSync(path.join(root, 'tools/home-front/android-bridge.js'), 'utf8'), browser);
 const receive = browser.window.NativeDriftUI.receive;
 receive({ type: 'home-connect', state: { balance: 500 }, models: { cars: {} } });
 await Promise.resolve(); assert.equal(posted.at(-1).type, 'ready');
 receive({ type: 'home-state', state: { balance: 400 } }); assert.equal(connectedHome.state().balance, 400);
 connectedHome.command('buy', 'feiyan'); assert.equal(posted.at(-1).action, 'buy');
 receive({ type: 'home-open', page: 'garage', state: { balance: 400 } }); assert.equal(page, 'garage'); assert.equal(active, true);
 receive({ type: 'result-models', models: { trophy: 'native-trophy' } }); assert.equal(connectedResults.models().trophy, 'native-trophy');
 receive({ type: 'transition', id: 7 }); assert.deepEqual(posted.slice(-2).map(p => p.type), ['transition-commit', 'transition-complete']);
 receive({ type: 'game-ready' }); assert.deepEqual(events, ['national-drift:ready']);
 receive({ type: 'home-hide' }); assert.equal(active, false);
 console.log('PASS Android presentation: authoritative state, commands, navigation, transitions, results, readiness, cleanup.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
