/* Run with node --experimental-websocket on Node 20, or Node 22+. Uses the connected emulator. */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'output/android');
const adb = 'C:/Users/wang/AppData/Local/Android/Sdk/platform-tools/adb.exe';
const device = process.env.DRIFT_ANDROID_DEVICE || 'emulator-5554';
const shell = (...args) => execFileSync(adb, ['-s', device, ...args], { encoding: 'utf8', windowsHide: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket, serial = 0;
const requests = new Map(), errors = [];
async function main() {
 const pid = shell('shell', 'pidof', 'com.nationaldrift.prototype').trim(); assert(pid, 'Start the Android game first');
 shell('forward', 'tcp:9223', 'localabstract:webview_devtools_remote_' + pid);
 let target;
 for(let attempt=0;attempt<100&&!target;attempt++){
  try{const response=await fetch('http://127.0.0.1:9223/json/list');if(response.ok)target=(await response.json()).find(item=>item.url==='https://national-drift.local/index.html');}catch{}
  if(!target)await pause(200);
 }
 assert(target, 'Current native presentation is present');
 socket = new WebSocket(target.webSocketDebuggerUrl);
 await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
 socket.addEventListener('message', event => { const message = JSON.parse(event.data), request = requests.get(message.id);
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  if (request) { requests.delete(message.id); message.error ? request.reject(Error(message.error.message)) : request.resolve(message.result); }
 });
 const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; requests.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
 const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value;
 };
 const wait = async expression => { for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await pause(200); } throw Error('Timed out: ' + expression); };
 const tap = async selector => { await wait('!document.querySelector("#checker").classList.contains("running")');
  const point = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)throw Error('Missing active control');const r=e.getBoundingClientRect();return {x:Math.round((r.x+r.width/2)*devicePixelRatio),y:Math.round((r.y+r.height/2)*devicePixelRatio)};})()`);
  shell('shell', 'input', 'tap', String(point.x), String(point.y));
 };
 const screenshot = name => { const remote = '/sdcard/Download/drift-' + name + '.png'; shell('shell', 'screencap', '-p', remote); shell('pull', remote, path.join(out, name + '.png')); };
 await call('Runtime.enable');
 await wait('window.DriftFrontEnd?.active && window.DriftFrontEnd.page === "home"');
 assert.equal((await evaluate('window.NativeDriftUI.inspect()')).cars, 14); screenshot('home');
 await tap('[data-front-menu="garage"]'); await wait('window.DriftFrontEnd.page === "garage"'); await pause(900);
 assert.equal(await evaluate('document.querySelectorAll("[data-front-car]").length'), 14); screenshot('garage');
 shell('shell', 'input', 'keyevent', '4'); await wait('window.DriftFrontEnd.page === "home"'); await pause(600);
 await tap('[data-front-menu="equipment"]'); await wait('window.DriftFrontEnd.page === "equipment" && document.querySelector("#drift-front-root").dataset.workshop === "open"');
 await tap('#wk-tab-weapon'); await wait('document.querySelector("#wk-tab-weapon").getAttribute("aria-selected") === "true" && /13$/.test(document.querySelector("[data-wk=category]").textContent.trim())'); await pause(1800); screenshot('equipment');
 assert.match(await evaluate('document.querySelector("[data-wk=category]").textContent'), /13$/);
 await tap('.wk-back'); await wait('window.DriftFrontEnd.page === "home"'); await pause(1000);
 await tap('[data-front-menu="options"]'); await wait('window.DriftFrontEnd.page === "options"'); screenshot('options');
 shell('shell', 'input', 'keyevent', '4'); await wait('window.DriftFrontEnd.page === "home"'); await pause(600);
 await tap('[data-front-menu="start"]'); await wait('!window.DriftFrontEnd.active'); await pause(1200); screenshot('track-selection');
 assert.deepEqual(errors, []);
 fs.writeFileSync(path.join(out, 'ui-verification.json'), JSON.stringify({ device, passed: true, currentHome: true, carCount: 14, weaponCount: 13,
  tested: ['home', 'garage', 'equipment', 'options', 'native track selection', 'Android back navigation'], errors }, null, 2));
 console.log('PASS installed Android UI: current home, 14 cars, 13 weapons, options, native track selection, back navigation.');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => socket?.close());
