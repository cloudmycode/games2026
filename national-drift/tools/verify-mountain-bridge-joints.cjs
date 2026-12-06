/* Real Cocos rendering and driving, with a disposable browser save. Requires Node.js 22+. */
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const trackId = 'mountain';
const folder = path.resolve('build/web-home-release'), out = path.resolve('output/review/mountain-bridge-joints-v1',process.argv.includes('--after')?'after':'before');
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
    await query('app.enabled=false;app.race.phase="ready";app.raceStartDelay=null;app.tutorial.dismiss();app.clearControls();app.hud.root.active=false;app.world.resetEffects();for(const n of app.world.cars)n.active=false;return true;');
    await call('Emulation.setDeviceMetricsOverride',{width:960,height:630,deviceScaleFactor:1,mobile:false});
    const geometry=await query('const n=app.world.world.getChildByName("Mountain alpine scenery").getChildByName("Mountain riveted steel gorge bridge and stone piers"),m=n.components.find(c=>c.mesh).mesh,p=m.readAttribute(0,"a_position"),ix=m.readIndices(0);let coplanar=0,maxY=-Infinity;for(let i=1;i<p.length;i+=3)maxY=Math.max(maxY,p[i]);for(let i=0;i<ix.length;i+=3)if(Math.abs(p[ix[i]*3+1])<1e-6&&Math.abs(p[ix[i+1]*3+1])<1e-6&&Math.abs(p[ix[i+2]*3+1])<1e-6)coplanar++;return {vertices:p.length/3,indices:ix.length,coplanarRoadTriangles:coplanar,maxY};');
    if(process.argv.includes('--after')){assert.equal(geometry.coplanarRoadTriangles,0);assert(geometry.maxY<-.10);}
    else assert(geometry.coplanarRoadTriangles>0,'Baseline did not reproduce the overlapping bridge caps');
    const frames=[];
    for(const end of ['entry','exit']) {
        for(let i=0;i<48;i++) {
            const t=i/47*2*Math.PI,dx=Math.sin(t)*.14,dz=Math.cos(t)*.09;
            const projection=await query('const m=app.track.mountain,d=m.'+(end==='entry'?'bridgeStart':'bridgeEnd')+',p=app.track.at(d),c=app.world.camera.components.find(c=>c.orthoHeight!==undefined);c.orthoHeight=8.5;app.world.cameraBase.set(p.x+6+'+dx+',17.5,p.z+18+'+dz+');app.world.cameraAim.set(p.x+'+dx+',-.1,p.z+'+dz+');app.world.clearScreenShake();const points=[];for(const offset of [-.4,-.2,.2,.4])for(const lateral of [-1,-.6,.6,1]){const r=app.track.at(d+offset),v=c.worldToScreen(new cc.Vec3(r.x-r.tz*lateral,0,r.z+r.tx*lateral));points.push([v.x,630-v.y]);}return points;');
            await pause(40);
            const name=end+'-'+String(i).padStart(3,'0'),r=await call('Page.captureScreenshot',{format:'png'});
            fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));frames.push({end,index:i,file:name+'.png',points:projection});
        }
    }
    await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true});
    for(const end of ['entry','exit']){
        await query('const p=app.track.at(app.track.mountain.'+(end==='entry'?'bridgeStart':'bridgeEnd')+');app.world.camera.components.find(c=>c.orthoHeight!==undefined).orthoHeight=21;app.world.cameraBase.set(p.x,43,p.z+26);app.world.cameraAim.set(p.x,0,p.z-2.2);app.world.clearScreenShake();return true;');
        await pause(100);await shot('mobile-'+end);
    }
    assert.deepEqual(failures,[]);
    fs.writeFileSync(path.join(out,'bridge-joint-check.json'),JSON.stringify({checkedAt:new Date().toISOString(),geometry,frames,mobileViewport:[844,390],dpr:2,failures},null,2));
    console.log(JSON.stringify({status:'PASS',geometry,out}));
}
function trackGL(){}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;})
    .finally(()=>{ws?.close();chrome?.kill();server?.close();});
