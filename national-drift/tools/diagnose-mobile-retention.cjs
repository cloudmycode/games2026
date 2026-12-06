/* Production web-mobile build in desktop Chrome emulation, not a physical phone/native APK. Node.js 22+. */
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const trackId = 'mountain';
const folder = path.resolve('build/web-home-release'), out = path.resolve('output/review/mobile-retention-diagnosis',process.argv.includes('--after')?'after':'before');
fs.mkdirSync(out, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms));
let server, chrome, ws, seq = 0;
const failures = [], jobs = new Map();
async function main() {
    server = http.createServer((req, res) => {
        const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
        const f = path.resolve(folder, name);
        if (!f.startsWith(folder + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404).end(); return; }
        const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png' };
        res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const profile = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'drift-scenery-'));
    chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
        '--enable-webgl', '--use-gl=angle', ...(process.argv.includes('--swiftshader')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]), '--js-flags=--max-old-space-size=192', '--disable-background-timer-throttling', '--no-first-run', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
    let port;
    for (let i = 0; i < 100 && !port; i++) { try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await pause(100); } }
    assert(port);
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    ws.addEventListener('message', e => {
        const d = JSON.parse(e.data);
        if (d.method === 'Runtime.exceptionThrown') failures.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
        if (d.method === 'Inspector.targetCrashed') failures.push('Browser renderer crashed');
        if (d.method === 'Network.responseReceived' && d.params.response.status >= 400 && !d.params.response.url.endsWith('/favicon.ico')) failures.push(d.params.response.status + ' ' + d.params.response.url);
        const j = jobs.get(d.id); if (j) { jobs.delete(d.id); d.error ? j.reject(Error(d.error.message)) : j.resolve(d.result); }
    });
    const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; jobs.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async expression => {
        const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails)); return r.result.value;
    };
    const query = code => ev('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");if(!app?.hud)return null;' + code + '})()');
    const wait = async expression => {
        for (let i = 0; i < 600; i++) { assert.deepEqual(failures, []); if (await ev(expression)) return; await pause(100); }
        throw Error('Timed out: ' + expression);
    };
    const game = expression => wait('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");return app?.hud&&(' + expression + ');})()');
    const shot = async name => { const r = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
    await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await call('Page.addScriptToEvaluateOnNewDocument', { source: 'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});' });
    await call('Page.addScriptToEvaluateOnNewDocument', {source: '('+trackGL.toString()+')()'});
    await call('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',platform:'Linux armv8l'});
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await call('Page.navigate', { url });
    await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');
    await pause(1200);
    await ev('document.querySelector("[data-front-menu=start]").click()');
    await game('app.tracksOpen');
    await wait('!document.querySelector("#checker")?.classList.contains("running")');
    // Later-stage qualification is earned only inside this disposable browser profile.
    if (trackId !== 'harbor') await query('const p=app.progression;p.settle(p.nextRaceId(),1,65,"harbor");while(p.pendingUnlock)p.acknowledgeUnlock();app.draw();return true;');
    if (trackId === 'mountain') await query('const p=app.progression;p.settle(p.nextRaceId(),1,94,"quarry");while(p.pendingUnlock)p.acknowledgeUnlock();app.draw();return true;');
    await query('app.selectedTrack=' + JSON.stringify(trackId) + ';app.runAction("confirmTrack");return true;');
    await game('!app.tracksOpen&&!app.garageOpen&&(!app.front||!app.front.active)');
    await wait('!document.querySelector("#checker")?.classList.contains("running")');
    await game('app.tutorial.stage==="welcome"||app.race.phase==="racing"');
    if (await query('return app.tutorial.stage==="welcome";')) await query('app.runAction("skipTutorial");return true;');
    await game('app.race.phase==="racing"');
    await call('Emulation.setCPUThrottlingRate',{rate:4});
    await query('app.race.phase="ready";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();for(const r of app.race.racers)r.car.restart(app.track.length*.704+r.id*4,0);app.world.sync(app.race.racers,0,true);app.draw();return true;');
    await pause(1500);
    await ev('cc.game.pause();true');
    const results=[];
    const snapshot=async label=>{
        await call('HeapProfiler.collectGarbage');await call('HeapProfiler.collectGarbage');
        const heap=await call('Runtime.getHeapUsage');
        const state=await query('return {audio:[...app.audio.sources].map(([name,s])=>({name,loaded:s._isLoaded,playing:s.playing,volume:s.volume,beforeLoading:s._operationsBeforeLoading.length,queued:s._player?._player?._operationQueue?.length})),hud:{labels:app.hud.labels.size,fitted:app.hud.fittedSizes.size},water:{...app.world.mountainWater.stats},gpu:{...cc.director.root.device.memoryStatus}};');
        results.push({label,heap,...state});fs.writeFileSync(path.join(out,'retention.json'),JSON.stringify(results,null,2));
        console.log(label,'heap MiB',heap.usedSize/1048576,'queued audio',state.audio.reduce((s,a)=>s+a.beforeLoading+(a.queued||0),0));
    };
    await snapshot('before');
    for(let i=0;i<5;i++) {
        await query('for(let i=0;i<3600;i++)app.update(1/60);return true;');await pause(50);await snapshot('after '+((i+1)*60)+' simulated seconds');
    }
    assert.deepEqual(failures,[]);
}
function trackGL(){}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;})
    .finally(()=>{ws?.close();chrome?.kill();server?.close();});
