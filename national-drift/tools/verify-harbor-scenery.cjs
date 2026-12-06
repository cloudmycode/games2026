/* Real Cocos rendering and driving, with a disposable browser save. Requires Node.js 22+. */
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const trackId = process.argv.includes('--mountain') ? 'mountain' : process.argv.includes('--quarry') ? 'quarry' : 'harbor';
const revision = process.argv.includes('--v3') ? 3 : process.argv.includes('--v2') ? 2 : 1;
const folder = path.resolve(process.argv.find(arg=>arg.startsWith('--build='))?.slice(8) || 'build/web-home-release'), out = path.resolve('output/review/' + trackId + '-scenery-v' + revision);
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
        '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--no-first-run', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
    let port;
    for (let i = 0; i < 100 && !port; i++) { try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await pause(100); } }
    assert(port);
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    ws.addEventListener('message', e => {
        const d = JSON.parse(e.data);
        if (d.method === 'Runtime.exceptionThrown') failures.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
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
    const shot = async name => { if(trackId==='mountain'){await query('app.world.mountainWater?.update(1/30,app.world.camera);return true;');await pause(45);} const r = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
    await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
    await call('Page.addScriptToEvaluateOnNewDocument', { source: 'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});' });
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
    const scenery = await query('return app.world.world.getChildByName(' + JSON.stringify(trackId==='mountain'?'Mountain alpine scenery':'Expanded course scenery') + ').children.map(n=>{const m=n.components.find(c=>c.mesh)?.mesh;return {name:n.name,vertices:m?.struct.vertexBundles[0]?.view.count,indices:m?.struct.primitives[0]?.indexView?.count};});');
    fs.writeFileSync(path.join(out, 'scenery-meshes.json'), JSON.stringify(scenery, null, 2));
    await shot('01-start-driving');
    if (trackId === 'harbor') {
        assert(scenery.some(x => x.name.includes('woodland pond')));
        assert(scenery.filter(x => x.name.includes('grove')).length === 6);
    } else if(trackId==='quarry') {
        for (const term of ['excavation pit', 'groundwater', 'excavator', 'haul truck', 'crusher']) assert(scenery.some(x => x.name.includes(term)));
        assert(scenery.filter(x => x.name.includes('red-rock terraces')).length === 4);
    } else {
        for(const term of ['deep gorge','waterfall','steel gorge bridge','timing hut','scenic lookout']) assert(scenery.some(x=>x.name.includes(term)));
        assert(scenery.filter(x=>x.name.includes('layered pine forest')).length===8);
    }
    assert(scenery.every(x => x.vertices > 0 && x.vertices < 65535));
    let waterfallRendering=null;
    if(trackId==='mountain'&&revision>=2) {
        waterfallRendering=await query('const nodes=app.world.world.getChildByName("Mountain alpine scenery").children;for(const n of nodes){const mesh=n.components.find(c=>c.mesh)?.mesh;if(!mesh)continue;const p=mesh.readAttribute(0,"a_position");if(!p||Array.from(p).some(v=>!Number.isFinite(v)))throw Error("Invalid scenery vertices: "+n.name);}const w=app.world.mountainWater,n=nodes.find(n=>n.name==="Mountain fine waterfall spray"),r=w?w.mist.renderer:n.components.find(c=>c.mesh),c=w?w.mist.colors:r.mesh.readAttribute(0,"a_color"),pass=r.sharedMaterials[0].passes[0];if(w)w.writeMist();let min=1,max=0;for(let i=3;i<c.length;i+=4){min=Math.min(min,c[i]);max=Math.max(max,c[i]);}return {finiteGeometry:true,minAlpha:min,maxAlpha:max,blending:pass.blendState.targets[0].blend,depthWrite:pass.depthStencilState.depthWrite};');
        assert.equal(waterfallRendering.minAlpha,0);
        assert(waterfallRendering.maxAlpha>.05&&waterfallRendering.maxAlpha<.25);
        assert.equal(waterfallRendering.blending,true);assert.equal(waterfallRendering.depthWrite,false);
    }
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
    await pause(1300);
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
    const speed = await query('return app.sim.speed;'); assert(speed > 0);
    const audioAfterGesture=await query('return {active:app.audio.engine.active,state:app.audio.engine.context?.state,voices:app.audio.engine.voices.size};');
    assert(audioAfterGesture.active,'Engine audio did not activate after the real keyboard gesture');
    await shot('02-accelerating');
    // Freeze simulation for consistent visual comparisons at native gameplay zoom.
    await query('app.race.phase="ready";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();app.world.resetEffects();return true;');
    const views = trackId === 'harbor' ? [['03-cargo-bend', .18], ['04-harbor-coast', .32], ['05-pine-bend', .53], ['06-pond-return', .83]]
        : trackId==='quarry' ? [['03-loading-straight', .16], ['04-crusher-bend', .36], ['05-sandstone-turn', .60], ['06-excavation-return', .89]]
        : [['03-first-hairpin',.404],['04-second-hairpin',.551],['05-gorge-bridge',.704],['06-forest-return',.905]];
    for (const [name, fraction] of views) {
        const lane=trackId==='mountain'&&name==='05-gorge-bridge'?'0':'(r.id%2)*2';
        await query('for(const r of app.race.racers)r.car.restart(app.track.length*' + fraction + '+r.id*4,'+lane+');app.world.sync(app.race.racers,0,true);app.draw();return true;');
        await pause(250); await shot(name);
    }
    if(trackId==='mountain') {
        const bypass=await query('const m=app.track.mountain,d=m.start+(m.end-m.start)*.50;for(const r of app.race.racers){r.car.restart(d+r.id*3,0);r.car.safeDistance=d+r.id*3;r.car.safeRoute="outer";r.car.recover(0);}app.world.sync(app.race.racers,0,true);app.draw();return app.race.racers.every(r=>r.car.trackRoute==="outer");');
        assert(bypass);await pause(250);await shot('13-bypass-driving');
    }
    await call('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
    await query('for(const r of app.race.racers)r.car.restart(r.id*4,(r.id%2)*2);app.world.sync(app.race.racers,0,true);app.draw();return true;');
    await pause(400); await shot('07-phone-driving');
    await call('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1050, deviceScaleFactor: 1, mobile: false });
    // Overview is only a capture pose; normal play uses the close follow camera.
    await pause(400);
    await query('app.enabled=false;app.hud.root.active=false;const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight='+(trackId==='quarry'?114:99)+';camera.far=600;app.world.cameraBase.set(-10,210,140);app.world.cameraAim.set(-10,0,0);app.world.clearScreenShake();return true;');
    await pause(300); await shot('08-island-overview');
    await query(trackId==='mountain'
        ? 'const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=23;app.world.cameraBase.set(-6,24,0);app.world.cameraAim.set(-23,-4,-33);app.world.clearScreenShake();return true;'
        : trackId==='quarry'
        ? 'const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=12.5;app.world.cameraBase.set(-24,24,45);app.world.cameraAim.set(-46,2,19);app.world.clearScreenShake();return true;'
        : 'const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=10.5;app.world.cameraBase.set(6,19,37);app.world.cameraAim.set(-12,1,16);app.world.clearScreenShake();return true;');
    await pause(250); await shot(trackId==='mountain'?'09-steel-bridge-detail':trackId==='quarry'?'09-excavator-detail':'09-container-detail');
    if(trackId==='mountain') {
        for(const [name,pose] of [
            ['10-timing-hut-detail',{height:11.5,eye:[-28,16,62],aim:[-42,1.3,43]}],
            ['11-lookout-detail',{height:14,eye:[-14,17,-32],aim:[-31.85,1,-57]}],
            ['12-hairpin-detail',{height:19,eye:[16,24,20],aim:[-6,1,1]}]
        ]) {
            await query('const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight='+pose.height+';app.world.cameraBase.set('+pose.eye.join(',')+');app.world.cameraAim.set('+pose.aim.join(',')+');app.world.clearScreenShake();return true;');
            await pause(250);await shot(name);
        }
        if(revision>=2)for(const [name,pose] of [
            ['14-natural-canyon-detail',{height:19,eye:[-5,14,-2],aim:[-24,-5,-33]}],
            ['15-waterfall-detail',{height:10.5,eye:[-7,13,-39],aim:[-24,-5,-51]}]
        ]) {
            await query('const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight='+pose.height+';app.world.cameraBase.set('+pose.eye.join(',')+');app.world.cameraAim.set('+pose.aim.join(',')+');app.world.clearScreenShake();return true;');
            await pause(250);await shot(name);
        }
    }
    if (trackId==='quarry') {
        await query('const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=15;app.world.cameraBase.set(69,28,22);app.world.cameraAim.set(47,1,-7);app.world.clearScreenShake();return true;');
        await pause(250);await shot('10-crusher-detail');
        if(revision===2){
            await query('const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=16;app.world.cameraBase.set(-1,29,22);app.world.cameraAim.set(-23,-1,-4);app.world.clearScreenShake();return true;');
            await pause(250);await shot('11-mine-pool-detail');
            await query('const camera=app.world.camera.components.find(c=>c.orthoHeight!==undefined);camera.orthoHeight=17;app.world.cameraBase.set(18,30,97);app.world.cameraAim.set(-2,3,77);app.world.clearScreenShake();return true;');
            await pause(250);await shot('12-sandstone-detail');
        }
    }
    await query('app.world.camera.components.find(c=>c.orthoHeight!==undefined).orthoHeight=21;app.enabled=true;app.hud.root.active=true;return true;');
    // Rebuild the course twice to ensure its meshes are disposed and recreated correctly.
    const cycles = [];
    for (const id of [trackId==='harbor'?'quarry':'harbor', trackId, trackId==='mountain'?'quarry':'mountain', trackId]) {
        cycles.push(await query('app.switchTrack(' + JSON.stringify(id) + ');app.raceStartDelay=null;app.world.sync(app.race.racers,0,true);app.draw();return {id:app.track.id,meshCount:app.world.meshes.length,materials:app.world.materials.size};'));
        await pause(150);
    }
    assert.equal(cycles[1].meshCount, cycles[3].meshCount);
    assert.equal(cycles[1].materials, cycles[3].materials);
    assert.deepEqual(failures, []);
    const result = { checkedAt: new Date().toISOString(), environment: 'isolated desktop Chrome / SwiftShader; physical phone GPU not measured',
        trackId, keyboardAcceleration: speed, audioAfterGesture, scenery, nativeDrivingZoom: 21, mobileViewport: [844, 390], cycles, waterfallRendering, failures };
    fs.writeFileSync(path.join(out, 'render-check.json'), JSON.stringify(result, null, 2));
    const failureFile = path.join(out, 'failure.json');
    if (fs.existsSync(failureFile)) fs.unlinkSync(failureFile);
    console.log(JSON.stringify({ result: 'PASS', sceneryMeshes: scenery.length, sceneryVertices: scenery.reduce((sum, x) => sum + x.vertices, 0), speed, out }));
}
main().catch(e => { console.error(e); fs.writeFileSync(path.join(out, 'failure.json'), JSON.stringify({ error: String(e), failures }, null, 2)); process.exitCode = 1; })
    .finally(() => { ws?.close(); chrome?.kill(); server?.close(); });
