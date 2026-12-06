/* Production web-mobile build in desktop Chrome emulation, not a physical phone/native APK. Node.js 22+. */
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const trackId = 'mountain';
const folder = path.resolve('build/web-home-release'), out = path.resolve('output/review/mobile-water-v2');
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
    const quick=process.argv.includes('--quick');
    const seconds=quick?12:600, switchCount=quick?8:100, pauseCount=quick?4:100;
    const report={startedAt:new Date().toISOString(),physicalDevice:false,quick,
        caveat:'Desktop Chrome mobile emulation: CPU throttle is synthetic; desktop GPU, thermals and OS memory limits do not represent a phone.',
        retainedMemorySampling:'Pause engine frames, collect garbage twice, read heap before resuming; continuous-run samples do not force GC.',
        soakTargetSeconds:seconds,profiles:[],ab:[],simulation:[],switches:[],pauses:[],background:[],soak:[],failures};
    const save=()=>fs.writeFileSync(path.join(out,'mobile-water-check.json'),JSON.stringify(report,null,2));
    const check=()=>assert.deepEqual(failures,[]);
    const settleFrames=async()=>ev('new Promise(resolve=>{let left=4;const done=()=>{if(--left===0){cc.director.off(cc.Director.EVENT_AFTER_DRAW,done);resolve(true);}};cc.director.on(cc.Director.EVENT_AFTER_DRAW,done);})');
    await ev('('+installProbe.toString()+')()');
    const snapshot=async (label,gc=false)=>{
        // Retained memory must be sampled without new game-frame allocations racing the measurement.
        // An active 80ms wait after GC measures transient HUD/mesh buffers, not just retained objects.
        let wasPaused=true;
        if(gc)wasPaused=await ev('(()=>{const paused=cc.game.isPaused();cc.game.pause();return paused;})()');
        try {
            if(gc){await call('HeapProfiler.collectGarbage');await call('HeapProfiler.collectGarbage');}
            const heap=await call('Runtime.getHeapUsage'),dom=await call('Memory.getDOMCounters');
            return {label,at:new Date().toISOString(),quiescentGc:gc,heap,dom,...await query('return {gpu:{...cc.director.root.device.memoryStatus},gl:structuredClone(window.__waterGL),contextsLost:window.__waterContextLost||0,nodes:app.world.world.children.length,vehicleCache:app.vehicleModels.meshes.size,weaponCache:app.vehicleModels.weaponModels.mounts.size,audioQueued:[...app.audio.sources.values()].reduce((n,s)=>n+s._operationsBeforeLoading.length+(s._player?._player?._operationQueue?.length||0),0),audioLoopRequests:app.audio.requestedLoops.size,water:app.world.mountainWater?{...app.world.mountainWater.stats}:null};')};
        } finally {if(gc&&!wasPaused)await ev('cc.game.resume();true');}
    };
    const park=async()=>query('app.race.phase="ready";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();app.garageOpen=app.equipmentOpen=app.tracksOpen=app.controlsOpen=false;app.enabled=true;app.hud.root.active=true;for(const r of app.race.racers)r.car.restart(app.track.length*.704+r.id*4,0);app.world.sync(app.race.racers,0,true);app.draw();window.__mobileProbe.attach(app);return true;');
    const profiles=[{id:'landscape-dpr2-cpu4',width:844,height:390,dpr:2,cpu:4},
        {id:'landscape-dpr3-cpu4',width:844,height:390,dpr:3,cpu:4},
        {id:'compact-dpr2-cpu6',width:740,height:360,dpr:2,cpu:6}];
    const applyProfile=async p=>{
        await call('Emulation.setCPUThrottlingRate',{rate:p.cpu});
        await call('Emulation.setDeviceMetricsOverride',{width:p.width,height:p.height,deviceScaleFactor:p.dpr,mobile:true,screenOrientation:{type:'landscapePrimary',angle:90}});
        await pause(400);check();
    };
    await park();
    report.pendingAudioRegression=await query('cc.game.pause();app.audio.stopLoops();const a=app.audio,s=a.sources.get("engine-idle"),play=s.play,stop=s.stop;let plays=0,stops=0;s.play=function(){plays++;return play.call(this);};s.stop=function(){stops++;return stop.call(this);};try{for(let i=0;i<1000;i++)a.loop("engine-idle",.3,1/60);for(let i=0;i<1000;i++)a.stopLoops();return {plays,stops,requestedLoops:a.requestedLoops.size};}finally{s.play=play;s.stop=stop;cc.game.resume();}');
    assert.equal(report.pendingAudioRegression.plays,1);assert.equal(report.pendingAudioRegression.stops,1);
    report.environment=await query('const c=document.querySelector("#GameCanvas"),g=c.getContext("webgl2")||c.getContext("webgl"),e=g.getExtension("WEBGL_debug_renderer_info");return {userAgent:navigator.userAgent,isMobile:cc.sys.isMobile,touchPoints:navigator.maxTouchPoints,browserDpr:devicePixelRatio,canvas:[c.width,c.height],engineDpr:cc.view.getDevicePixelRatio(),renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),v8HeapLimit:performance.memory?.jsHeapSizeLimit};');
    assert(report.environment.isMobile&&report.environment.touchPoints>0);
    console.log('Mobile emulation environment',report.environment);save();
    // Warm all resolution-dependent caches before checking retained memory.
    for(const p of profiles){await applyProfile(p);await pause(quick?150:1000);}
    await applyProfile(profiles[0]);await pause(400);
    report.baseline=await snapshot('warm mobile baseline',true);save();
    // Alternate unchanged-scene controls with water enabled; keep the main game update and HUD running.
    for(const p of profiles) {
        await applyProfile(p);
        const viewport=await query('const c=document.querySelector("#GameCanvas");return {browserDpr:devicePixelRatio,canvas:[c.width,c.height],engineDpr:cc.view.getDevicePixelRatio()};');
        report.profiles.push({...p,...viewport});
        for(const enabled of [false,true,true,false]) {
            await query('app.world.mountainWater.root.active='+enabled+';window.__mobileProbe.reset();return true;');
            await pause(quick?600:6000);
            const sample=await ev('window.__mobileProbe.take()');report.ab.push({profile:p.id,enabled,...sample});
            assert(sample.frames>0&&sample.waterCalls>0,'Main game or water update stopped');
            if(enabled)assert(sample.uploadCalls>0,'Visible water did not upload');
            check();save();
        }
        await query('app.world.mountainWater.root.active=true;return true;');
        console.log('A/B complete',p.id);
    }
    // Two hours of deterministic animation time, including repeated 120s clock wrap, under 6x CPU throttle.
    const simBefore=await snapshot('accelerated simulation before',true);
    await query('app.enabled=false;const c=app.world.camera.components.find(c=>c.orthoHeight!==undefined);c.orthoHeight=10.5;app.world.cameraBase.set(-7,13,-39);app.world.cameraAim.set(-24,-5,-51);app.world.clearScreenShake();return true;');
    const batches=quick?2:36,steps=quick?500:6000;
    for(let i=0;i<batches;i++) {
        report.simulation.push(await query('const w=app.world.mountainWater,a=w.flow.positions,b=w.spray.positions,c=w.mist.positions,start=performance.now();for(let i=0;i<'+steps+';i++)w.update(1/30,app.world.camera);if(a!==w.flow.positions||b!==w.spray.positions||c!==w.mist.positions)throw Error("Water buffer identity changed");if(![w.flow,w.spray,w.mist].every(m=>m.positions.every(Number.isFinite)))throw Error("Non-finite water geometry");return {meanUpdateMs:(performance.now()-start)/'+steps+',clock:w.clock,uploads:w.stats.uploads};'));
        if(i%6===5){console.log('Accelerated simulation',i+1,'/',batches);check();save();}
    }
    report.simulatedSeconds=batches*steps/30;
    const simAfter=await snapshot('accelerated simulation after',true);
    assertResources(simBefore,simAfter,'accelerated simulation');
    assert(simAfter.heap.usedSize-simBefore.heap.usedSize<3*1048576);
    assert(simAfter.heap.backingStorageSize-simBefore.heap.backingStorageSize<512*1024);
    report.simulationMemory={before:simBefore,after:simAfter};save();
    // Real game construction/destruction, with fixed opponents to isolate lifecycle from finite lazy caches.
    await applyProfile(profiles[0]);
    for(let i=0;i<switchCount;i++) {
        const id=['harbor','mountain','quarry','mountain'][i%4];
        await query('const old=app.world.mountainWater,random=Math.random;try{Math.random=()=>.42;app.switchTrack('+JSON.stringify(id)+');}finally{Math.random=random;}if(old){if(!old.stats.disposed||old.flow.renderer.mesh)throw Error("Old water resources not detached");old.destroy();window.__oldWaterRefs??=[];window.__oldWaterRefs.push(new WeakRef(old));}app.race.phase="ready";app.raceStartDelay=null;app.enabled=true;app.draw();window.__mobileProbe.attach(app);return true;');
        await pause(quick?80:180);
        await settleFrames();
        const s=await snapshot('map '+i+' '+id,true);
        s.id=id;s.oldWaterRetained=await ev('(window.__oldWaterRefs||[]).filter(r=>r.deref()).length');
        assert.equal(s.oldWaterRetained,0,'Destroyed water still strongly reachable');report.switches.push(s);
        if(i%4===3){console.log('Map switches',i+1,'/',switchCount);save();check();}
    }
    for(const id of ['harbor','mountain','quarry']) {
        const list=report.switches.filter(s=>s.id===id).slice(1);
        if(list.length<2)continue;
        for(const s of list)assertResources(list[0],s,'map '+id);
        assert(list.at(-1).heap.usedSize-list[0].heap.usedSize<6*1048576,'Retained heap grows across maps');
    }
    await park();
    // Use the actual pause/resume actions during a live race; water may not update while paused.
    await query('app.race.phase="racing";for(const r of app.race.racers)r.gun.level=0;return true;');
    report.pauseBefore=await snapshot('pause cycles before',true);
    for(let i=0;i<pauseCount;i++) {
        await query('app.runAction("pause");return true;');
        const a=await query('return {phase:app.race.phase,clock:app.world.mountainWater.clock,updates:app.world.mountainWater.stats.updates,uploads:app.world.mountainWater.stats.uploads};');
        await pause(i%10===0?500:80);
        const b=await query('return {phase:app.race.phase,clock:app.world.mountainWater.clock,updates:app.world.mountainWater.stats.updates,uploads:app.world.mountainWater.stats.uploads};');
        assert.equal(a.phase,'paused');assert.deepEqual(b,a,'Water advanced while race paused');
        await query('app.runAction("resume");return true;');await pause(100);
        const c=await query('return {phase:app.race.phase,updates:app.world.mountainWater.stats.updates,clock:app.world.mountainWater.clock};');
        assert.equal(c.phase,'racing');assert(c.updates>b.updates,'Water did not resume');
        report.pauses.push({cycle:i+1,stopped:true,resumed:true});
        if(i%20===19){console.log('Pause/resume cycles',i+1,'/',pauseCount);save();check();}
    }
    report.pauseAfter=await snapshot('pause cycles after',true);
    save();
    // Pause UI can legitimately allocate fonts/materials once. Repeated water capacities must stay identical.
    assert.equal(report.pauseAfter.water.bufferBytes,report.pauseBefore.water.bufferBytes);
    assert.equal(report.pauseAfter.water.vertices,report.pauseBefore.water.vertices);
    await park();
    // Exercise the engine hide/show route, then an actual browser lifecycle freeze (no invented frame delta).
    for(let i=0;i<(quick?1:10);i++) {
        await query('app.race.phase="racing";cc.game._onHide();return true;');
        const a=await query('return {phase:app.race.phase,updates:app.world.mountainWater.stats.updates,clock:app.world.mountainWater.clock};');
        await call('Page.setWebLifecycleState',{state:'frozen'});await pause(quick?150:1000);
        await call('Page.setWebLifecycleState',{state:'active'});
        const b=await query('return {phase:app.race.phase,updates:app.world.mountainWater.stats.updates,clock:app.world.mountainWater.clock};');
        assert.deepEqual(b,a,'Frozen page advanced water');
        await call('Page.bringToFront');
        // CDP freeze leaves headless Chrome hidden after activation; restore a focused visible page explicitly.
        await call('Emulation.setFocusEmulationEnabled',{enabled:true});
        assert.equal(await ev('document.hidden'),false,'Headless page remained hidden after lifecycle activation');
        await query('cc.game._onShow();app.runAction("resume");return true;');
        let resumed=false;
        for(let attempt=0;attempt<20;attempt++){await pause(100);if(await query('return app.world.mountainWater.stats.updates;')>b.updates){resumed=true;break;}}
        if(!resumed){report.backgroundFailure=await query('return {hidden:document.hidden,phase:app.race.phase,paused:cc.game._paused,pausedByEngine:cc.game._pausedByEngine,enabled:app.enabled,worldActive:app.world.world.active,waterActive:app.world.mountainWater.root.active,portrait:app.hud.portrait.active,front:app.front.active,tracksOpen:app.tracksOpen,garageOpen:app.garageOpen};');save();}
        assert(resumed,'Water did not resume after browser lifecycle activation');
        report.background.push({cycle:i+1,stopped:true,resumed:true});check();
    }
    await park();
    // Visibility and invalid/huge frame intervals must never create catch-up work or new water buffers.
    report.timeGuards=await query('app.enabled=false;const w=app.world.mountainWater,t=w.clock,n=w.stats.updates;w.update(NaN,app.world.camera);w.update(Infinity,app.world.camera);w.update(-10,app.world.camera);if(w.stats.updates!==n)throw Error("Invalid dt accepted");w.update(3600,app.world.camera);const advance=(w.clock-t+120)%120;app.world.setVisible(false);const u=w.stats.updates;for(let i=0;i<1000;i++)w.update(1/30,app.world.camera);const hiddenStopped=w.stats.updates===u;app.world.setVisible(true);return {clampedAdvance:advance,hiddenStopped};');
    assert(Math.abs(report.timeGuards.clampedAdvance-.1)<1e-5&&report.timeGuards.hiddenStopped);
    await park();
    // Warm HUD/ambient state; the following continuous run uses normal game ticks, not accelerated time.
    await applyProfile(profiles[0]);await pause(1000);
    report.soakBefore=await snapshot('continuous mobile render before',true);
    await ev('window.__mobileProbe.reset()');
    const soakStart=Date.now(),block=quick?3000:30000;
    console.log('Starting continuous mobile render',seconds,'actual seconds');
    while(Date.now()-soakStart<seconds*1000) {
        await pause(Math.min(block,Math.max(1,seconds*1000-(Date.now()-soakStart))));
        const s=await snapshot('continuous '+Math.round((Date.now()-soakStart)/1000)+'s');
        s.metrics=await ev('window.__mobileProbe.take()');s.wallSeconds=(Date.now()-soakStart)/1000;
        assert(s.metrics.frames>0&&s.metrics.uploadCalls>0,'Main rendering or water stopped');
        assertResources(report.soakBefore,s,'continuous mobile render');
        assert.equal(s.contextsLost,0,'A WebGL context was lost');
        report.soak.push(s);save();check();
        console.log('Mobile continuous',s.wallSeconds.toFixed(0)+'s','FPS',s.metrics.fps.toFixed(1),'water P95',s.metrics.waterUploadCpuP95Ms.toFixed(2)+'ms','heap MiB',(s.heap.usedSize/1048576).toFixed(1));
    }
    report.soakAfter=await snapshot('continuous mobile render after',true);
    report.soakWallSeconds=(Date.now()-soakStart)/1000;save();
    assertResources(report.soakBefore,report.soakAfter,'continuous mobile render after GC');
    assert(report.soakAfter.heap.usedSize-report.soakBefore.heap.usedSize<4*1048576,'Retained heap grew during continuous rendering');
    assert(report.soakAfter.heap.backingStorageSize-report.soakBefore.heap.backingStorageSize<512*1024,'ArrayBuffer memory grew during continuous rendering');
    assert.equal(report.soakAfter.audioQueued,report.soakBefore.audioQueued,'Pending audio operations grew during continuous rendering');
    report.completedAt=new Date().toISOString();report.status=quick?'QUICK_CHECK_PASS':'PASS';
    const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'mobile-water-final.png'),Buffer.from(r.data,'base64'));
    check();save();const failureFile=path.join(out,'failure.json');if(fs.existsSync(failureFile))fs.unlinkSync(failureFile);
    console.log(JSON.stringify({status:report.status,wallSeconds:report.soakWallSeconds,simulatedSeconds:report.simulatedSeconds,switches:report.switches.length,pauses:report.pauses.length,out}));
}

function assertResources(a,b,label){
    assert.deepEqual(b.gpu,a.gpu,'GPU bytes changed: '+label);
    assert.deepEqual(liveGL(b.gl),liveGL(a.gl),'Live WebGL resources changed: '+label);
}
function liveGL(stats){return Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v.live]));}
function trackGL(){
    window.__waterGL={};window.__waterContextLost=0;
    document.addEventListener('webglcontextlost',()=>window.__waterContextLost++,true);
    for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype]) {
        if(!proto)continue;
        for(const kind of ['Buffer','Texture','Program','Shader','Framebuffer','Renderbuffer','VertexArray']) {
            const create=proto['create'+kind],remove=proto['delete'+kind];if(!create||!remove||create.__tracked)continue;
            const stat=window.__waterGL[kind]??={created:0,deleted:0,live:0},alive=new WeakSet();
            const wrapper=function(...args){const value=create.apply(this,args);if(value){alive.add(value);stat.created++;stat.live++;}return value;};wrapper.__tracked=true;
            proto['create'+kind]=wrapper;proto['delete'+kind]=function(value){if(value&&alive.delete(value)){stat.deleted++;stat.live--;}return remove.call(this,value);};
        }
    }
}
function installProbe(){
    const cc=window.cc;
    class Samples{
        constructor(){this.values=new Float32Array(8192);this.count=0;this.sum=0;this.max=0;}
        add(n){if(this.count<this.values.length)this.values[this.count]=n;this.count++;this.sum+=n;this.max=Math.max(this.max,n);}
        clear(){this.count=0;this.sum=0;this.max=0;}
        summary(){const a=Array.from(this.values.subarray(0,Math.min(this.count,this.values.length))).sort((a,b)=>a-b);return {count:this.count,mean:this.count?this.sum/this.count:0,p95:a.length?a[Math.floor(a.length*.95)]:0,max:this.max,over50:a.filter(v=>v>50).length};}
    }
    const probe={frame:new Samples(),water:new Samples(),upload:new Samples(),last:0,start:performance.now(),
        reset(){this.frame.clear();this.water.clear();this.upload.clear();this.last=0;this.start=performance.now();},
        take(){const f=this.frame.summary(),w=this.water.summary(),u=this.upload.summary(),seconds=(performance.now()-this.start)/1000;const s={seconds,frames:f.count,fps:f.count/seconds,frameMeanMs:f.mean,frameP95Ms:f.p95,frameMaxMs:f.max,framesOver50Ms:f.over50,waterCalls:w.count,waterCpuMeanMs:w.mean,waterCpuP95Ms:w.p95,uploadCalls:u.count,waterUploadCpuMeanMs:u.mean,waterUploadCpuP95Ms:u.p95,waterUploadCpuMaxMs:u.max};this.reset();return s;},
        attach(app){const w=app.world.mountainWater;if(!w||w.__mobileMeasured)return;const update=w.update;w.update=function(dt,camera){const start=performance.now(),n=this.stats.uploads;const result=update.call(this,dt,camera);const cost=performance.now()-start;probe.water.add(cost);if(n!==this.stats.uploads)probe.upload.add(cost);return result;};w.__mobileMeasured=true;}
    };
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{const now=performance.now();if(probe.last)probe.frame.add(now-probe.last);probe.last=now;});
    window.__mobileProbe=probe;
}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;})
    .finally(()=>{ws?.close();chrome?.kill();server?.close();});
