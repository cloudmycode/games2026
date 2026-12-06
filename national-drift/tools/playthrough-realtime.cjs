/* One-speed production WebGL playthrough in an empty browser profile.
 * Controls go through the game's touch/keyboard handlers. Shop commands use the
 * same UI router as buttons. Never grants coins, awards results, changes physics
 * time, teleports cars, or writes save data. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const {createDriver}=require('./playthrough-driver.cjs'),plan=require('./playthrough-plan.cjs');
const folder=path.resolve(process.argv.find(x=>x.startsWith('--output='))?.slice(9)||'output/qa-fixes-20261115/realtime/run-02');fs.mkdirSync(folder,{recursive:true});
const resuming=process.argv.includes('--resume');
let report={method:'production WebGL; normal engine clock; automated touch/keyboard; legal UI purchases; empty save; 32 tasks + 8 challenges + 24 cumulative trophies',startedAt:new Date().toISOString(),races:[],errors:[],consoleErrors:[],screens:[]};
if(resuming){report=JSON.parse(fs.readFileSync(path.join(folder,'playthrough.json'),'utf8'));const ended=Date.parse(report.finishedAt),now=Date.now(),blocked=report.failure?.includes('Timed out')?40000:0;(report.interruptions??=[]).push({reason:'automation navigation repair; same saved career, no save edits',from:new Date(ended-blocked).toISOString(),to:new Date(now).toISOString(),seconds:(now-ended+blocked)/1000,previousFailure:report.failure});delete report.failure;delete report.finishedAt;}
const save=()=>fs.writeFileSync(path.join(folder,'playthrough.json'),JSON.stringify(report,null,2));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let chrome,ws,serial=0;const jobs=new Map();
async function main(){
 const profile=resuming?report.profile:fs.mkdtempSync(path.join(os.tmpdir(),'drift-career-realtime-'));report.profile=profile;
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling','--no-first-run','--window-size=1280,720','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port,targets;for(let i=0;i<100&&!targets;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];const response=await fetch('http://127.0.0.1:'+port+'/json/list');if(response.ok)targets=await response.json()}catch{}if(!targets)await sleep(100)}if(!targets)throw Error('Chrome CDP not ready');
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')report.errors.push(d.params.exceptionDetails.exception?.description??d.params.exceptionDetails.text);if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')report.consoleErrors.push(d.params.args.map(a=>a.value??a.description).join(' '));const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result)}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value};
 const prefix='const a=cc.director.getScene().getChildByName("Race Controller").getComponent("RacePrototype");';
 const q=code=>ev('(()=>{'+prefix+code+'})()');
 const until=async(expression,timeout=40000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expression))return;await sleep(100)}throw Error('Timed out '+expression)};
 const gameUntil=(expression,timeout)=>until('(()=>{'+prefix+'return '+expression+'})()',timeout);
 const idle=()=>until('!document.querySelector("#checker")?.classList.contains("running")');
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(r.data,'base64'));report.screens.push(name+'.png');save()};
 const click=async selector=>{const p=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||e.disabled)throw Error("Disabled/missing '+selector+'");e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect();if(r.width<1||r.height<1)throw Error("Hidden '+selector+'");return{x:r.x+r.width/2,y:r.y+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p})};
 const hud=async action=>{await idle();await gameUntil('a.hud.actions.has('+JSON.stringify(action)+')');const p=await q('const b=a.hud.actions.get('+JSON.stringify(action)+'),r=document.querySelector("#GameCanvas").getBoundingClientRect();return{x:r.x+(b.x+b.w/2)/a.hud.width*r.width,y:r.y+(1-(b.y+b.h/2)/a.hud.height)*r.height}');await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p})};
 const key=async name=>{const codes={Enter:13,ArrowLeft:37,ArrowRight:39};await call('Input.dispatchKeyEvent',{type:'keyDown',key:name,code:name,windowsVirtualKeyCode:codes[name]});await sleep(40);await call('Input.dispatchKeyEvent',{type:'keyUp',key:name,code:name,windowsVirtualKeyCode:codes[name]})};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator,"language",{get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{get:()=>["zh-CN"]});'});
 const wallStart=Date.now();await call('Page.navigate',{url:'http://127.0.0.1:8897/'});await until('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await idle();await sleep(500);
 const entry=await q('return {balance:a.progression.balance,car:a.progression.selectedCar,career:a.progression.career,savePresent:localStorage.getItem("national-drift/harbor-progress-v1")!==null,version:document.querySelector("meta[name=national-drift-release]").content}');
 if(!resuming){report.entry=entry;if(entry.balance!==0||entry.savePresent||entry.car!=='derby')throw Error('Not a fresh save');report.loadWallSeconds=(Date.now()-wallStart)/1000;await shot('01-empty-save');}else{(report.resumeEntries??=[]).push(entry);const expected=report.races.at(-1).shopping?.after??report.races.at(-1).balance;if(entry.balance!==expected)throw Error('Resumed balance differs from persisted career');await shot('04-saved-career-resumed');}
 await q('globalThis.__createDriver='+createDriver.toString()+';globalThis.__goalsFor='+plan.goalsFor.toString()+';globalThis.__shop='+plan.shop.toString()+';globalThis.__nextTrack='+plan.nextTrack.toString()+';return true');
 // The wrapper supplies only the same inputs accepted by the on-screen controls.
 await q(`
  globalThis.__qa={enabled:false,training:false,recoveries:0,gaps:[],lastFrame:0};
  const update=a.update.bind(a);let drive=null,lastRace=null;
  a.update=function(dt){
   const qa=globalThis.__qa;
   if(qa.enabled){
    if(lastRace!==a.race||qa.driverRevision!==qa.revision){lastRace=a.race;qa.driverRevision=qa.revision;drive=__createDriver(a.race,qa.goals??{})}
    let i={steer:0,throttle:false,brake:false,fire:false,nitro:false,recover:false};
    if(qa.training&&a.race.practice){const stage=a.tutorial.stage,c=a.sim;
     if(stage==='drive')i={...i,throttle:true,steer:.45};
     if(stage==='brake')i={...i,throttle:c.speed<10&&!c.drifting,brake:c.speed>=10||c.drifting,steer:.7};
     if(stage==='nitro')i={...i,throttle:true,steer:.2,nitro:true};
     if(stage==='fire')i={...i,throttle:true,steer:.2,fire:true};
    }else if(!qa.training)i=drive(dt);
    const steerActive=a.race.phase==='racing'&&a.tutorial.stage!=='complete';
    const event=(x,y)=>({getID:()=>91,getUILocation:out=>out.set(x,y)});
    if(steerActive){const heading=a.sim.heading+i.steer*.56,right=a.world.camera.right,up=a.world.camera.up,forward=a.world.camera.forward,rx=right.x-forward.x*right.y/forward.y,rz=right.z-forward.z*right.y/forward.y,ux=up.x-forward.x*up.y/forward.y,uz=up.z-forward.z*up.y/forward.y,det=rx*uz-rz*ux,dx=Math.sin(heading),dz=-Math.cos(heading);let x=(dx*uz-dz*ux)/det,y=(rx*dz-rz*dx)/det;const len=Math.hypot(x,y);x=a.hud.wheel.x+x/len*71;y=a.hud.wheel.y+y/len*71;if(a.steeringTouch===null)a.onTouchStart(event(a.hud.wheel.x,a.hud.wheel.y));a.onTouchMove(event(x,y));}
    else if(a.steeringTouch===91)a.onTouchEnd(event(a.hud.wheel.x,a.hud.wheel.y));
    for(const [code,on]of [[87,i.throttle],[32,i.brake],[69,i.fire],[78,i.nitro&&a.sim.nitroReady]]){if(on&&!a.keys.has(code))a.onKeyDown({keyCode:code});if(!on&&a.keys.has(code))a.onKeyUp({keyCode:code})}
    if(i.recover){a.onKeyDown({keyCode:67});a.onKeyUp({keyCode:67});qa.recoveries++;}
   }
   update(dt);
   const now=performance.now();if(a.race.phase==='racing'&&qa.lastFrame)qa.gaps.push(now-qa.lastFrame);qa.lastFrame=now;
  };return true;`);
 const home=async()=>{await until('window.DriftFrontEnd?.active');await idle();if(await ev('DriftFrontEnd.page')==='equipment'){await q('a.homeCommand("closeEquipment");return true');await idle();}if(await ev('DriftFrontEnd.page')!=='home'){await ev('document.querySelector(".showroom-back[data-front-go=home]").click();true');await until('DriftFrontEnd.page==="home"');}await idle();};
 const enter=async track=>{await home();await ev('document.querySelector("[data-front-menu=start]").click();true');await gameUntil('a.tracksOpen');await idle();await sleep(150);const order=['harbor','quarry','mountain','windmill','town','oasis','snow','twilight'],selected=await q('return a.selectedTrack'),delta=order.indexOf(track)-order.indexOf(selected);for(let i=0;i<Math.abs(delta);i++)await key(delta<0?'ArrowLeft':'ArrowRight');await hud('confirmTrack');await gameUntil('!a.tracksOpen');};
 if(!resuming){const tutorialStart=Date.now();await enter('harbor');await gameUntil('a.tutorial.stage==="welcome"');report.tutorialOffered=true;await shot('02-first-tutorial-offer');await key('Enter');await q('globalThis.__qa.enabled=true;globalThis.__qa.training=true;return true');await gameUntil('a.tutorial.stage==="complete"',60000);report.tutorialWallSeconds=(Date.now()-tutorialStart)/1000;report.tutorialCompleted=await q('return {stage:a.tutorial.stage,practice:a.race.practice,key:localStorage.getItem("national-drift/driving-tutorial-v1")}');await shot('03-tutorial-complete');await q('globalThis.__qa.training=false;globalThis.__qa.goals=__goalsFor(a.progression,"harbor");return true');await key('Enter');}
 const gearMeta=JSON.parse(fs.readFileSync(path.resolve('output/qa-full-playtest-20261115/catalog.json'))).gear;
 async function equipmentItem(id){const item=gearMeta.find(x=>x.id===id);await q('a.homeCommand("gear",'+JSON.stringify('slot'+item.slot[0].toUpperCase()+item.slot.slice(1))+');return true');const index=gearMeta.filter(x=>x.slot===item.slot).findIndex(x=>x.id===id);await q('a.homeCommand("gear","gearDot'+index+'");return true');await sleep(80);}
 async function equipment(){if(await ev('DriftFrontEnd.page')!=='equipment'){await home();await ev('document.querySelector("[data-front-menu=equipment]").click();true');await until('DriftFrontEnd.page==="equipment"');await idle();}}
 async function shopping(){await until('window.DriftFrontEnd?.active');const target=await q('const data=new Map(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])),s={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},p=new a.progression.constructor(s),purchases=__shop(p);return {purchases,selected:p.library.selected,car:p.selectedCar,balance:p.balance}');
  const before=await q('return a.progression.balance');for(const buy of target.purchases){
   if(buy.item.startsWith('car:')){if(await ev('DriftFrontEnd.page')==='equipment')await q('a.homeCommand("closeEquipment");return true');await idle();await home();await ev('document.querySelector("[data-front-menu=garage]").click();true');await until('DriftFrontEnd.page==="garage"');await idle();const car=buy.item.slice(4);await q('a.homeCommand("preview",'+JSON.stringify(car)+');return true');await sleep(100);await q('a.homeCommand("buy",'+JSON.stringify(car)+');return true');}
   else{await equipment();await equipmentItem(buy.item);const level=await q('return a.progression.library.owned['+JSON.stringify(buy.item)+']');await q('a.homeCommand("gear",'+JSON.stringify(level?'gearUpgrade':'gearMain')+');return true');}
   await sleep(180);
  }
  for(const [slot,id]of Object.entries(target.selected)){if(!id)continue;if(await q('return a.progression.library.selected['+JSON.stringify(slot)+']')!==id){await equipment();await equipmentItem(id);await q('a.homeCommand("gear","gearMain");return true');await sleep(100)}}
  if(await ev('DriftFrontEnd.page')==='equipment')await q('a.homeCommand("closeEquipment");return true');await idle();await home();
  const actual=await q('return {balance:a.progression.balance,car:a.progression.selectedCar,selected:a.progression.library.selected}');if(actual.balance!==target.balance||actual.car!==target.car||JSON.stringify(actual.selected)!==JSON.stringify(target.selected))throw Error('Shop UI differs from planned legal purchases '+JSON.stringify({target,actual}));return {before,after:actual.balance,purchases:target.purchases};
 }
 let currentTrack='harbor',raceStarted=Date.now();if(resuming){currentTrack=await q('return __nextTrack(a.progression,["harbor","quarry","mountain","windmill","town","oasis","snow","twilight"])');const goals=await q('return __goalsFor(a.progression,'+JSON.stringify(currentTrack)+')');await q('globalThis.__qa.goals='+JSON.stringify(goals)+';return true');await enter(currentTrack);raceStarted=Date.now();await q('globalThis.__qa.enabled=true;return true');save();}
 for(let index=report.races.length;index<55;index++){
  await gameUntil('a.race.phase==="finished"',420000);await q('globalThis.__qa.enabled=false;return true');const ended=Date.now();
  const row=await q('const p=a.progression,g=globalThis.__qa.gaps.slice().sort((x,y)=>x-y);return {track:a.track.id,car:p.selectedCar,finished:a.sim.finished,destroyed:a.sim.destroyed,seconds:a.sim.time,place:a.reward?.place??a.resultPlace,reward:a.reward,stats:{...a.race.stats,hits:a.race.weapons.playerHits,healthRatio:a.sim.health/a.sim.maxHealth},balance:p.balance,tasks:p.completedTaskCount,completed:p.career.completed,progress:["harbor","quarry","mountain","windmill","town","oasis","snow","twilight"].map(id=>({track:id,...p.trackProgress(id),tasks:p.achievementsFor(id)})),recoveries:globalThis.__qa.recoveries,frames:g.length,p95Ms:g[Math.floor(g.length*.95)],maxMs:g.length?g[g.length-1]:0,heap:performance.memory?.usedJSHeapSize,save:JSON.parse(localStorage.getItem("national-drift/harbor-progress-v1"))}');
  row.race=index+1;row.wallSeconds=(ended-raceStarted)/1000;report.races.push(row);save();console.log(JSON.stringify({race:row.race,track:row.track,place:row.place,finished:row.finished,tasks:row.tasks,simulationSeconds:+row.seconds.toFixed(1),wallSeconds:row.wallSeconds}));
  await gameUntil('a.resultFlow.phase==="reward"');await until('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await shot('race-'+String(index+1).padStart(2,'0')+'-'+row.track+'-reward');await click('#drift-results [data-result-action=continue]');
  for(let n=0;n<30;n++){const phase=await q('return a.resultFlow.phase');if(phase==='complete')break;await until('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');await sleep(120);await click('#drift-results [data-result-action=continue]');}
  await gameUntil('a.resultFlow.phase==="complete"');
  currentTrack=await q('return __nextTrack(a.progression,["harbor","quarry","mountain","windmill","town","oasis","snow","twilight"])');
  if(!currentTrack){report.complete=true;report.final=await q('return {tasks:a.progression.completedTaskCount,careerComplete:a.progression.careerComplete,tasksComplete:a.progression.tasksComplete,display:a.resultState(),save:JSON.parse(localStorage.getItem("national-drift/harbor-progress-v1"))}');await shot('99-all-tasks-completed');break;}
  await click('#drift-results .rr-footer [data-result-action=garage]');await until('window.DriftFrontEnd?.active');await idle();row.shopping=await shopping();
  const goals=await q('return __goalsFor(a.progression,'+JSON.stringify(currentTrack)+')');await q('globalThis.__qa.goals='+JSON.stringify(goals)+';globalThis.__qa.revision=(globalThis.__qa.revision??0)+1;globalThis.__qa.recoveries=0;globalThis.__qa.gaps=[];return true');
  await enter(currentTrack);raceStarted=Date.now();await q('globalThis.__qa.enabled=true;return true');save();
 }
 report.finishedAt=new Date().toISOString();report.totalWallSeconds=(Date.now()-Date.parse(report.startedAt))/1000;report.excludedAutomationPauseSeconds=(report.interruptions??[]).reduce((s,x)=>s+x.seconds,0);report.activeWallSeconds=report.totalWallSeconds-report.excludedAutomationPauseSeconds;report.raceWallSeconds=report.races.reduce((s,r)=>s+r.wallSeconds,0);report.raceClockSeconds=report.races.reduce((s,r)=>s+r.seconds,0);save();if(!report.complete)throw Error('Fresh career did not complete within 55 played races');console.log('COMPLETE '+JSON.stringify({races:report.races.length,totalMinutes:report.totalWallSeconds/60,raceMinutes:report.raceClockSeconds/60,tasks:report.final.tasks}));
}
main().catch(e=>{report.failure=String(e.stack??e);report.finishedAt=new Date().toISOString();save();console.error(e);process.exitCode=1}).finally(()=>{ws?.close();chrome?.kill()});
