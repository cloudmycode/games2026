/* Real Cocos/WebGL sample verification. Uses a disposable Chrome profile and save. Run with Node 22+. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const pause=ms=>new Promise(r=>setTimeout(r,ms)),out=path.resolve(process.argv.includes('--weapon-entry')?'output/release/car-order/weapon-game':process.argv.includes('--car-order')?'output/release/car-order/game':process.argv.includes('--first-win')?'output/release/fresh-save/game':process.argv.includes('--car-trial')?'output/car-trial/verification':process.argv.includes('--speed-grades')?'output/release/speed-grades/game':process.argv.includes('--fourteen-cars')?'output/release/fourteen-cars/game':'output/simple-racer-sample');fs.mkdirSync(out,{recursive:true});
let chrome,ws,debugCapture;const jobs=new Map(),failures=[];let seq=0;
async function main(){
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'drift-simple-racer-'));
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<80&&!port;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await pause(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')failures.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);if(d.method==='Network.responseReceived'&&d.params.response.status>=400&&!d.params.response.url.endsWith('/favicon.ico'))failures.push(d.params.response.status+' '+d.params.response.url);const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const query=code=>ev('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");if(!app?.hud)return null;'+code+'})()');
 const wait=async expression=>{for(let i=0;i<600;i++){if(failures.length)throw Error(failures.join('\n'));if(await ev(expression))return;await pause(100);}throw Error('Timed out '+expression);};
 const waitGame=expression=>wait('(()=>{const app=cc.director.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");return app?.hud&&('+expression+');})()');
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 debugCapture=async()=>{await shot('failure');console.error(await ev('JSON.stringify({title:document.title,ready:document.readyState,loading:document.querySelector("#race-loading")?.outerHTML,front:window.DriftFrontEnd?.active,frames:window.cc?.director?.getTotalFrames(),body:document.body.innerText.slice(0,1000)})'));};
 const click=async selector=>{await wait('!document.querySelector("#checker")?.classList.contains("running")');const p=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||e.disabled)throw Error("Missing/enabled element: "+'+JSON.stringify(selector)+');const r=e.getBoundingClientRect();if(!r.width)throw Error("Hidden element");return {x:r.x+r.width/2,y:r.y+r.height/2};})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});};
 const homePage=async name=>{await wait('window.DriftFrontEnd?.active&&DriftFrontEnd.page==='+JSON.stringify(name));await pause(900);};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});'});
 const url=process.argv[2]||'http://127.0.0.1:8790/';
 const trial=process.argv.includes('--weapon-entry')?require('./weapon-entry-game-cases.cjs'):process.argv.includes('--car-order')?require('./car-order-game-cases.cjs'):process.argv.includes('--first-win')?require('./first-win-game-cases.cjs'):process.argv.includes('--vehicle-rendering')?require('./vehicle-rendering-game-cases.cjs'):process.argv.includes('--car-trial')?require('./car-trial-game-cases.cjs'):process.argv.includes('--speed-grades')?require('./speed-grades-game-cases.cjs'):null,fixture=trial?await trial.prepare({call,url,ev,query,wait,homePage}):null;
 await call('Page.navigate',{url});await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');
 if(trial){await trial({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures,fixture});return;}
 await homePage('home');
 if(process.argv.includes('--fourteen-cars')){await require('./fourteen-cars-game-cases.cjs')({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures});return;}
 if(process.argv.includes('--harbor-circuit')){await require('./harbor-circuit-game-cases.cjs')({call,ev,query,wait,waitGame,click,pause,failures,url});return;}
 if(url.endsWith('/sample-preview.html')){
  await wait('window.SimpleRacerPreview?.ready');
  assert(await query('return app.homeState().cars.every(c=>c.owned);'));
  assert.equal(await query('return app.progression.suggestedTrack();'),'harbor');
  const keys=await ev('Object.keys(localStorage)');assert(keys.some(k=>k.startsWith('simple-racer-sample/national-drift/')));assert(!keys.includes('national-drift/harbor-progress-v1'));
  await click('[data-front-menu=garage]');await homePage('garage');await click('[data-front-car=leiting]');await pause(800);await shot('preview-four-car-garage');
  await call('Page.navigate',{url:new URL('index.html',url).href});await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
  assert.deepEqual(await query('return {balance:app.progression.balance,owned:app.homeState().cars.filter(c=>c.owned).length};'),{balance:0,owned:1});
  assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'preview-verification.json'),JSON.stringify({url,fourCarsAvailable:true,defaultTrack:'harbor',separateSave:true,normalSaveUnaffected:true,failures},null,2));console.log('PASS preview opens all four cars and harbor while preserving the normal fresh save.');return;
 }
 const source=await query('const m=app.homeModels();return Object.entries(m.cars).map(([id,c])=>({id,source:c.source,vertices:c.positions.length/3,uvs:c.uvs.length/2,atlas:c.texture.startsWith("data:image/png;base64,")}));');
 assert.deepEqual(source.map(c=>c.id),['feiyan','jifeng','leiting','gale']);for(const c of source){assert(c.source.startsWith('SR_Veh_'));assert.equal(c.vertices,c.uvs);assert(c.atlas);}
 await shot('home-feiyan');await click('[data-front-menu=garage]');await homePage('garage');await click('[data-front-car=gale]');await pause(300);assert.equal(await ev('document.querySelectorAll(".model-tile.locked img[data-appearance=silhouette]").length'),3);await shot('garage-locked');
 // Earn and buy through production APIs, entirely within this disposable preview save.
 const inventory=await query('const p=app.progression;for(const track of ["harbor","quarry","mountain"])for(let i=0;i<8;i++)p.settle(p.nextRaceId(),1,70+i,track);while(p.pendingUnlock)p.acknowledgeUnlock();for(const id of ["jifeng","leiting","gale"])p.purchaseCar(id,false);app.draw();return app.homeState().cars.map(c=>({id:c.id,owned:c.owned}));');assert(inventory.every(c=>c.owned));
 for(const id of ['feiyan','jifeng','leiting','gale']){await click('[data-front-car='+id+']');await pause(1000);await shot('garage-'+id);}
 await click('[data-front-car=feiyan]');await click('.showroom-back');await homePage('home');
 const gear=await query('const p=app.progression;for(const id of ["rifle","sport","steel"]){p.purchaseGear(id);p.equipGear(id);}app.applyVehicle();app.draw();return p.loadout;');assert(gear.weapon>0&&gear.tires>0&&gear.armor>0);
 await pause(1000);await shot('home-equipped');
 // Native meshes must also have four independently animated wheels and the same atlas.
 const native=[];
 for(const id of ['feiyan','jifeng','leiting','gale']){
  const data=await query('app.progression.selectCar("'+id+'");app.applyVehicle();const body=app.world.cars[0].getChildByName("Player Body");const wheels=body.children.filter(n=>n.name.startsWith("Simple Racer "));const renderer=body.getComponent("cc.MeshRenderer");app.vehicleModels.simple.animate(renderer,10,.5,.05);return {id:app.sim.vehicle.id,wheels:wheels.map(n=>({name:n.name,rotation:[n.eulerAngles.x,n.eulerAngles.y,n.eulerAngles.z]})),atlas:app.vehicleModels.simple.material.getProperty("mainTexture").width};');
  assert.equal(data.id,id);assert.equal(data.wheels.length,4);assert.equal(data.atlas,1024);assert(data.wheels.some(w=>Math.abs(w.rotation[1])>1));native.push(data);
 }
 const wreck=await query('app.sim.health=0;app.world.sync(app.race.racers,0,true);const body=app.world.cars[0].getChildByName("Player Body"),parts=body.getComponentsInChildren("cc.MeshRenderer");const dark=parts.every(p=>p.getSharedMaterial(0)===app.vehicleModels.simple.wreckMaterial);app.sim.health=app.sim.maxHealth;app.world.sync(app.race.racers,0,true);return {parts:parts.length,dark,restored:parts.every(p=>p.getSharedMaterial(0)===app.vehicleModels.simple.material)};');assert.deepEqual(wreck,{parts:5,dark:true,restored:true});
 await query('app.progression.selectCar("feiyan");app.applyVehicle();app.draw();return true;');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');
 await query('app.selectedTrack="harbor";app.runAction("confirmTrack");return true;');await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await query('app.runAction("skipTutorial",false);return true;');await waitGame('app.race.phase==="racing"');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(2200);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 assert(await query('return app.sim.speed>0;'));await shot('harbor-race');
 const sample=await query('return {track:app.track.id,art:app.world.harborArt,distance:app.sim.trackDistance,scenery:app.world.world.getChildByName("Expanded course scenery").children.map(n=>n.name)};');assert.equal(sample.track,'harbor');assert.equal(sample.art,null);assert(sample.scenery.some(n=>n.includes('woodland pond')));assert.equal(sample.scenery.filter(n=>n.includes('grove')).length,6);
 // Hold an actual race frame at the service apron to inspect the full sample.
 await query('for(const r of app.race.racers)r.car.restart(26+r.id*4,r.id%2?2.4:-2.4);app.world.sync(app.race.racers,0,true);return true;');await pause(120);await ev('cc.director.pause();true');await shot('harbor-service-apron');await ev('cc.director.resume();true');
 // Finish at the real finish gate to inspect the live-track settlement presentation.
 await query('for(const r of app.race.racers){const d=app.track.length-3-r.id*8;r.car.restart(d,r.id%2?2.4:-2.4);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=60;const p=app.track.at(d);r.car.vx=p.tx*15;r.car.vz=p.tz*15;r.car.speed=15;}app.world.sync(app.race.racers,0,true);return true;');
 await waitGame('app.resultFlow.active&&app.resultFlow.phase==="result"');await wait('!!DriftRaceResults.state().renderer&&!DriftRaceResults.state().modelPending');await pause(800);await shot('harbor-results');await waitGame('app.resultFlow.phase==="reward"');await pause(300);await shot('harbor-rewards');
 assert.deepEqual(failures,[]);fs.rmSync(path.join(out,'failure.json'),{force:true});fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),source,inventory,gear,native,wreck,sample,actualDriving:true,actualPhysicsFinish:true,failures},null,2));console.log('PASS four source cars, UV atlas in web/native views, silhouettes, purchases, independent wheels, wreck/restore, actual harbor driving and settlement.');
}
main().catch(async e=>{console.error(e);try{await debugCapture?.();}catch{}fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();});
