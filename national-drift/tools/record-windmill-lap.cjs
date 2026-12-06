/* One complete lap of the real local Cocos build, recorded in a disposable browser. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.resolve(root,process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'output/video/windmill-single-lap');fs.mkdirSync(out,{recursive:true});
const trackId=process.argv.find(a=>a.startsWith('--track='))?.slice(8)||'windmill';assert(['windmill','town','oasis','snow','twilight'].includes(trackId));
const url=trackId==='twilight'?'http://127.0.0.1:8780/twilight-preview.html':trackId==='snow'?'http://127.0.0.1:8779/snow-preview.html':trackId==='oasis'?'http://127.0.0.1:8778/oasis-preview.html':trackId==='town'?'http://127.0.0.1:8777/town-preview.html':'http://127.0.0.1:8776/windmill-preview.html',pause=ms=>new Promise(r=>setTimeout(r,ms));
let chrome,ws,seq=0;const jobs=new Map(),failures=[];
const hook=`(()=>{
 const taps=new Map(),connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(destination,...args){
  const value=connect.call(this,destination,...args);
  if(destination===this.context.destination){let tap=taps.get(this.context);if(!tap){tap=this.context.createMediaStreamDestination();taps.set(this.context,tap);}connect.call(this,tap,args[0]||0,0);}
  return value;
 };
 window.DriftLapCapture={
  async start(){
   const canvas=document.querySelector('#GameCanvas'),stream=canvas.captureStream(30),mix=new AudioContext(),dest=mix.createMediaStreamDestination();await mix.resume();
   for(const [context,tap]of taps){await context.resume();mix.createMediaStreamSource(tap.stream).connect(dest);}
   for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
   const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
   this.parts=[];this.recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6500000,audioBitsPerSecond:128000});
   this.recorder.ondataavailable=e=>{if(e.data.size)this.parts.push(e.data);};this.recorder.start(1000);this.started=performance.now();
   return {mime,audioContexts:taps.size,width:canvas.width,height:canvas.height};
  },
  async stop(){await new Promise(resolve=>{this.recorder.onstop=resolve;this.recorder.stop();});this.bytes=new Uint8Array(await new Blob(this.parts,{type:this.recorder.mimeType}).arrayBuffer());return {bytes:this.bytes.length,duration:(performance.now()-this.started)/1000};},
  chunk(start,length){let text='';const bytes=this.bytes.subarray(start,start+length);for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
 };
})();`;
const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const ev=async expression=>{const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
const query=code=>ev('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");'+code+'})()');
async function wait(expression){for(let i=0;i<600;i++){if(failures.length)throw Error(failures.join('\n'));if(await ev(expression))return;await pause(100);}throw Error('Timed out '+expression);}
async function main(){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'drift-windmill-lap-'));
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-gpu','--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required','--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<100&&!port;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await pause(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')failures.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);if(d.method==='Network.responseReceived'&&d.params.response.status>=400&&!d.params.response.url.endsWith('/favicon.ico'))failures.push(d.params.response.status+' '+d.params.response.url);const job=jobs.get(d.id);if(job){jobs.delete(d.id);d.error?job.reject(Error(d.error.message)):job.resolve(d.result);}});
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:hook+'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});'});
 await call('Page.navigate',{url});await wait('(window.DriftVillagePreview?.ready||window.DriftTownPreview?.ready||window.DriftOasisPreview?.ready||window.DriftSnowPreview?.ready||window.DriftTwilightPreview?.ready)&&!document.querySelector("#race-loading")');
 const setup=await query(`
  app.switchTrack('${trackId}',true);app.raceStartDelay=null;app.garageOpen=app.equipmentOpen=app.tracksOpen=app.controlsOpen=false;app.tutorial.dismiss();app.applyVehicle();
  const car=app.sim;car.restart(0,0);app.race.phase='ready';app.audio.unlock();app.world.sync(app.race.racers,0,true);app.draw();
  const step=app.race.step.bind(app.race),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  window.DriftLapRun={started:false,ended:false,visited:new Set(),samples:[],initialEpoch:car.mudEpoch};
  app.race.step=function(dt,input){
   const run=window.DriftLapRun;
   if(run.ended)return step(dt,{steer:0,throttle:false,brake:true});
   if(!run.started)return step(dt,input);
   const track=app.track,at=track.at(car.trackDistance),future=track.at(car.trackDistance+8+car.speed*.54),ahead=track.at(car.trackDistance+5+car.speed*.28);
   const bend=Math.acos(clamp(at.tx*future.tx+at.tz*future.tz,-1,1)),heading=Math.atan2(ahead.x-car.x,car.z-ahead.z),turn=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading));
   const pace=Math.min(car.vehicle.topSpeed+car.speedModifier,21-10*clamp(bend/.9,0,1)),drive={steer:clamp(turn/.55,-1,1),throttle:car.speed<pace-.12,brake:car.speed>pace+1};
   app.keys.delete(87);app.keys.delete(32);app.keys.delete(65);app.keys.delete(68);if(drive.throttle)app.keys.add(87);if(drive.brake)app.keys.add(32);if(drive.steer>.08)app.keys.add(68);if(drive.steer<-.08)app.keys.add(65);
   step(dt,drive);run.visited.add(car.nextGate);if(!run.samples.length||car.time-run.samples[run.samples.length-1].time>=1)run.samples.push({time:car.time,distance:car.trackDistance,speed:car.speed});
   if(car.completedLaps>=1){run.ended=true;run.finishedAt=performance.now();run.result={lapTime:car.time,laps:car.completedLaps,checkpoints:[...run.visited],wallContacts:car.wallContacts,recoveries:car.mudEpoch-run.initialEpoch,driftSeconds:app.race.stats.driftSeconds};app.clearControls();}
  };
  const gl=document.querySelector('#GameCanvas').getContext('webgl2')||document.querySelector('#GameCanvas').getContext('webgl');
  return {track:app.track.name,trackId:app.track.id,vehicle:car.vehicle.name,length:app.track.length,mode:'solo practice',renderer:gl?.getParameter(gl.RENDERER)};
 `);
 await pause(600);const capture=await ev('DriftLapCapture.start()');console.log('RECORDING '+JSON.stringify({setup,capture}));
 await pause(700);await query('window.DriftLapRun.started=true;app.audio.beginRace();app.race.start();return true;');
 const started=Date.now();let reported=-1;
 while(true){
  if(failures.length)throw Error(failures.join('\n'));
  const state=await query('return {ended:window.DriftLapRun.ended,time:app.sim.time,distance:app.sim.trackDistance,speed:app.sim.speed,walls:app.sim.wallContacts};');
  const report=Math.floor(state.time/10);if(report>reported){reported=report;console.log('LAP '+JSON.stringify(state));}
  if(state.ended)break;if(Date.now()-started>120000)throw Error('Lap did not finish within 120 seconds');await pause(250);
 }
 await pause(950);const recording=await ev('DriftLapCapture.stop()');const fd=fs.openSync(path.join(out,'windmill-single-lap.webm'),'w');
 try{for(let offset=0;offset<recording.bytes;offset+=524288){const chunk=await ev('DriftLapCapture.chunk('+offset+',524288)');fs.writeSync(fd,Buffer.from(chunk,'base64'));}}finally{fs.closeSync(fd);}
 const run=await ev('({result:DriftLapRun.result,samples:DriftLapRun.samples})');assert.equal(run.result.laps,1);assert.equal(run.result.recoveries,0);assert.equal(run.result.checkpoints.length,trackId==='windmill'?7:8);assert.deepEqual(failures,[]);
 const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'finish.png'),Buffer.from(shot.data,'base64'));
 fs.writeFileSync(path.join(out,'recording.json'),JSON.stringify({url,setup,capture,recording,...run,failures,method:'Actual Cocos physics and camera, deterministic steering inputs, continuous canvas/audio capture. No teleports or fast-forward.'},null,2));console.log('RECORDED '+JSON.stringify({recording,result:run.result}));
}
main().catch(e=>{console.error(e);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();});
