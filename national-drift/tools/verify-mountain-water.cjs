/* Real Cocos rendering and driving, with a disposable browser save. Requires Node.js 22+. */
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const trackId = 'mountain';
const folder = path.resolve('build/web-home-release'), out = path.resolve('output/review/mountain-water-v1');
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
    const shot = async name => { const r = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
    await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 810, deviceScaleFactor: 1, mobile: false });
    await call('Page.addScriptToEvaluateOnNewDocument', { source: 'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});' });
    await call('Page.addScriptToEvaluateOnNewDocument', {source: '('+trackGL.toString()+')()'});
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
    await query('app.race.phase="ready";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();app.enabled=false;app.hud.root.active=false;return true;');
    const cameraPose=async (height,eye,aim)=>query('const c=app.world.camera.components.find(c=>c.orthoHeight!==undefined);c.orthoHeight='+height+';app.world.cameraBase.set('+eye+');app.world.cameraAim.set('+aim+');app.world.clearScreenShake();return true;');
    await call('Emulation.setDeviceMetricsOverride',{width:960,height:630,deviceScaleFactor:1,mobile:false});
    await cameraPose(10.5,[-7,13,-39],[-24,-5,-51]);
    await query('app.world.mountainWater.update(1/30,app.world.camera);return true;');
    await pause(150);await shot('01-waterfall-motion');
    const budget=await query('const w=app.world.mountainWater;return {...w.stats};');
    assert.equal(budget.meshes,3);assert.equal(budget.materials,1);assert(budget.vertices<2500);assert(budget.bufferBytes<80000);
    const rendering=await query('const w=app.world.mountainWater;let alpha=0;for(let i=3;i<w.mist.colors.length;i+=4)alpha=Math.max(alpha,w.mist.colors[i]);return {finite:[w.flow,w.spray,w.mist].every(m=>m.positions.every(Number.isFinite)),alpha,blend:w.material.passes[0].blendState.targets[0].blend,depthWrite:w.material.passes[0].depthStencilState.depthWrite};');
    assert(rendering.finite&&rendering.blend&&!rendering.depthWrite&&rendering.alpha>0&&rendering.alpha<.11);
    console.log('Water geometry and transparent rendering passed',budget);
    // Every animation slot crosses its lifetime, and the 120-second clock wraps repeatedly.
    const snapshots=[];
    const resourceSnapshot=async label=>{
        await call('HeapProfiler.collectGarbage');await pause(50);
        const heap=await call('Runtime.getHeapUsage');
        const resources=await query('const d=cc.director.root.device;return {gpu:{...d.memoryStatus},gl:structuredClone(window.__waterGL),water:{...app.world.mountainWater.stats},nodes:app.world.world.children.length};');
        const value={label,heap,...resources};snapshots.push(value);return value;
    };
    // Warm shader, renderer and JS compilation caches before taking the baseline.
    await query('const w=app.world.mountainWater;for(let i=0;i<3000;i++)w.update(1/30,app.world.camera);return true;');
    await pause(300);const before=await resourceSnapshot('warm-baseline');
    const timings=[];
    for(let batch=0;batch<12;batch++) {
        timings.push(await query('const w=app.world.mountainWater,a=w.flow.positions,b=w.spray.positions,c=w.mist.positions;const t=performance.now();for(let i=0;i<10000;i++)w.update(1/30,app.world.camera);if(a!==w.flow.positions||b!==w.spray.positions||c!==w.mist.positions)throw Error("Water buffers changed identity");return (performance.now()-t)/10000;'));
        if(batch%3===2){await resourceSnapshot('simulation-'+((batch+1)*10000/30).toFixed(0)+'s');console.log('Water soak',batch+1,'of 12 batches');}
    }
    const after=snapshots.at(-1);
    assert(after.heap.usedSize-before.heap.usedSize<2*1024*1024,'Retained JS heap grew during water simulation');
    assert(after.heap.backingStorageSize-before.heap.backingStorageSize<512*1024,'Retained ArrayBuffer storage grew during water simulation');
    assert.deepEqual(after.gpu,before.gpu,'GPU allocation grew during simulation');
    assert.deepEqual(after.gl,before.gl,'WebGL resources changed during animation');
    // Guard against hidden-frame catch-up, invalid time, and live updates after destruction.
    const guards=await query('const w=app.world.mountainWater;const t=w.clock;w.update(60,app.world.camera);const clamped=(w.clock-t+120)%120;const s=w.stats.updates;w.update(NaN,app.world.camera);w.update(Infinity,app.world.camera);w.update(-1,app.world.camera);app.world.setVisible(false);w.update(1,app.world.camera);const hidden=w.stats.updates===s;app.world.setVisible(true);return {clamped,hidden};');
    assert(Math.abs(guards.clamped-.1)<1e-5&&guards.hidden);
    await cameraPose(21,[180,43,190],[180,0,160]);
    const culling=await query('const w=app.world.mountainWater,u=w.stats.uploads;for(let i=0;i<60;i++)w.update(1/30,app.world.camera);return {uploads:w.stats.uploads-u,culled:w.stats.culledFrames};');
    assert.equal(culling.uploads,0);assert(culling.culled>0);
    await cameraPose(10.5,[-7,13,-39],[-24,-5,-51]);
    // The normal game loop must stop water when the race is paused.
    await query('app.enabled=true;app.race.phase="paused";return true;');await pause(200);
    const paused=await query('return app.world.mountainWater.stats.updates;');await pause(600);
    assert.equal(await query('return app.world.mountainWater.stats.updates;'),paused);
    await query('app.race.phase="ready";app.raceStartDelay=null;return true;');await pause(600);
    assert(await query('return app.world.mountainWater.stats.updates;')>paused);
    await query('app.enabled=false;return true;');
    // GPU counts are captured on both tracks after one warm rebuild. Only weak references observe old water.
    const cycles=[];
    for(let i=0;i<24;i++) {
        const id=['harbor','mountain','quarry','mountain'][i%4];
        await query('const old=app.world.mountainWater,random=Math.random;try{Math.random=()=>.42;app.switchTrack('+JSON.stringify(id)+');}finally{Math.random=random;}app.raceStartDelay=null;app.enabled=false;app.hud.root.active=false;if(old){if(!old.stats.disposed||old.flow.renderer.mesh)throw Error("Old water not released");const n=old.stats.updates;old.destroy();old.update(1/30,app.world.camera);if(n!==old.stats.updates)throw Error("Disposed water updated");window.__oldWaterRefs??=[];window.__oldWaterRefs.push(new WeakRef(old));}app.world.sync(app.race.racers,0,true);app.draw();return true;');
        await pause(160);await call('HeapProfiler.collectGarbage');await pause(50);
        const cycle=await query('return {id:app.track.id,gpu:{...cc.director.root.device.memoryStatus},gl:structuredClone(window.__waterGL),vehicleCache:app.vehicleModels.meshes.size,weaponCache:app.vehicleModels.weaponModels.mounts.size,water:app.world.mountainWater?{...app.world.mountainWater.stats}:null,oldWaterRetained:(window.__oldWaterRefs||[]).filter(r=>r.deref()).length};');
        cycle.heap=await call('Runtime.getHeapUsage');cycles.push(cycle);
        fs.writeFileSync(path.join(out,'resource-cycles.json'),JSON.stringify(cycles,null,2));
        console.log('Track resource cycle',i+1,id);
    }
    for(const id of ['harbor','mountain','quarry']) {
        const matching=cycles.filter(c=>c.id===id).slice(1),baseline=matching[0];
        for(const c of matching){assert.deepEqual(c.gpu,baseline.gpu,'GPU bytes grew across '+id+' rebuilds');assert.deepEqual(liveGL(c.gl),liveGL(baseline.gl),'Live GPU objects grew across '+id+' rebuilds');}
        assert(matching.at(-1).heap.usedSize-baseline.heap.usedSize<3*1024*1024,'Heap grew across '+id+' rebuilds');
    }
    assert.equal(cycles.at(-1).oldWaterRetained,0,'An old water system remains reachable');
    await query('app.switchTrack("mountain");app.raceStartDelay=null;app.enabled=false;app.hud.root.active=false;return true;');
    await pause(200);await cameraPose(10.5,[-7,13,-39],[-24,-5,-51]);
    console.log('Starting 30-second real-render soak');
    const realBefore=await resourceSnapshot('realtime-before');
    const realtime=await query('return new Promise(resolve=>{const samples=new Float32Array(12000),frames=new Float32Array(12000);let count=0,last=performance.now();const start=last;const frame=now=>{const dt=(now-last)/1000;last=now;const begin=performance.now();app.world.mountainWater.update(dt,app.world.camera);if(count<samples.length){samples[count]=performance.now()-begin;frames[count]=dt*1000;count++;}if(now-start<30000){requestAnimationFrame(frame);return;}const cpu=Array.from(samples.subarray(0,count)).sort((a,b)=>a-b),frameTimes=Array.from(frames.subarray(0,count)).sort((a,b)=>a-b);resolve({wallSeconds:(now-start)/1000,frames:count,waterCpuMeanMs:cpu.reduce((s,n)=>s+n,0)/count,waterCpuP95Ms:cpu[Math.floor(count*.95)],frameP95Ms:frameTimes[Math.floor(count*.95)]});};requestAnimationFrame(frame);});');
    console.log('Real-render soak complete',realtime);
    const realAfter=await resourceSnapshot('realtime-after');
    assert.deepEqual(realAfter.gpu,realBefore.gpu,'GPU allocation grew during real rendering');
    assert.deepEqual(realAfter.gl,realBefore.gl,'WebGL resources changed during real rendering');
    assert(realtime.waterCpuP95Ms<2,'Water CPU update exceeded the desktop 2ms P95 budget');
    // Record engine-rendered frames with deterministic 30 Hz water steps, not an artist animation.
    async function record(name,frames,height,eye,aim) {
        await cameraPose(height,eye,aim);
        const framesDir=path.join(out,name+'-frames');fs.mkdirSync(framesDir,{recursive:true});
        for(let i=0;i<frames;i++) {
            await query('app.world.mountainWater.update(1/30,app.world.camera);app.world.mountainWater.update(1/30,app.world.camera);return true;');
            await pause(40);
            const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(framesDir,String(i).padStart(4,'0')+'.png'),Buffer.from(r.data,'base64'));
        }
        console.log('Recorded',name,frames,'frames at 15 fps');
    }
    if(!process.argv.includes('--no-video')) {
        await record('waterfall',90,10.5,[-7,13,-39],[-24,-5,-51]);
        await record('creek',90,15,[-3,17,-4],[-28,-10,-31]);
    }
    await cameraPose(15,[-3,17,-4],[-28,-10,-31]);await query('app.world.mountainWater.update(1/30,app.world.camera);return true;');await pause(80);await shot('02-creek-motion');
    await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
    await query('for(const r of app.race.racers)r.car.restart(app.track.length*.704+r.id*4,0);app.world.sync(app.race.racers,0,true);app.world.camera.components.find(c=>c.orthoHeight!==undefined).orthoHeight=21;app.hud.root.active=true;app.world.mountainWater.update(1/30,app.world.camera);app.draw();return true;');
    await pause(250);await shot('03-mobile-driving');
    assert.deepEqual(failures,[]);
    const sorted=timings.slice().sort((a,b)=>a-b);
    const result={checkedAt:new Date().toISOString(),environment:'isolated Chrome / SwiftShader, 960x630 and emulated 844x390; physical phone GPU not measured',budget,rendering,
        simulatedSeconds:123000/30,simulationHeapGrowth:after.heap.usedSize-before.heap.usedSize,updateMeanMs:timings.reduce((s,v)=>s+v,0)/timings.length,slowestBatchMeanMs:sorted.at(-1),
        snapshots,guards,culling,pausedUpdatesStopped:true,realtime,cycles,opponentSelection:'fixed during synchronous test rebuilds to isolate resource disposal from the finite lazy vehicle cache',failures};
    fs.writeFileSync(path.join(out,'performance-memory-check.json'),JSON.stringify(result,null,2));
    const failureFile=path.join(out,'failure.json');if(fs.existsSync(failureFile))fs.unlinkSync(failureFile);
    console.log(JSON.stringify({result:'PASS',simulatedSeconds:result.simulatedSeconds,heapGrowth:result.simulationHeapGrowth,updateMeanMs:result.updateMeanMs,out}));
}

function liveGL(stats){return Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v.live]));}
function trackGL(){
    window.__waterGL={};
    for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype]) {
        if(!proto)continue;
        for(const kind of ['Buffer','Texture','Program','Shader','Framebuffer','Renderbuffer','VertexArray']) {
            const create=proto['create'+kind],remove=proto['delete'+kind];if(!create||!remove||create.__tracked)continue;
            const stat=window.__waterGL[kind]??={created:0,deleted:0,live:0},alive=new WeakSet();
            const wrapper=function(...args){const value=create.apply(this,args);if(value){alive.add(value);stat.created++;stat.live++;}return value;};wrapper.__tracked=true;
            proto['create'+kind]=wrapper;
            proto['delete'+kind]=function(value){if(value&&alive.delete(value)){stat.deleted++;stat.live--;}return remove.call(this,value);};
        }
    }
}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;})
    .finally(()=>{ws?.close();chrome?.kill();server?.close();});
