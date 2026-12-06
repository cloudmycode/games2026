/* Isolated-browser integration of the real Cocos build, with a disposable save. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const pause=ms=>new Promise(r=>setTimeout(r,ms)),folder=path.resolve(process.argv.find(a=>a.startsWith('--build='))?.slice(8)||'build/web-twilight-preview'),out=path.resolve(process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'output/review/twilight-v1');fs.mkdirSync(out,{recursive:true});
let server,chrome,ws,debugCapture;const failures=[],jobs=new Map();let seq=0;
async function main(){
 let url=process.argv.slice(2).find(v=>/^https?:/.test(v));if(!url){server=http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/national-drift\//,'')||'index.html',f=path.resolve(folder,name);if(!f.startsWith(folder+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp'};res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port+'/national-drift/';}
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'drift-review-alignment-'));
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<80&&!port;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await pause(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')failures.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);if(d.method==='Network.responseReceived'&&d.params.response.status>=400&&!d.params.response.url.endsWith('/favicon.ico'))failures.push(d.params.response.status+' '+d.params.response.url);const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const query=code=>ev('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");if(!app?.hud)return null;'+code+'})()');
 const wait=async expression=>{for(let i=0;i<600;i++){if(failures.length)throw Error(failures.join('\n'));if(await ev(expression))return;await pause(100);}throw Error('Timed out '+expression);};
 const waitGame=async expression=>wait('(()=>{const app=globalThis.cc?.director?.getScene()?.getChildByName("Race Controller")?.getComponent("RacePrototype");return app?.hud&&('+expression+');})()');
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 debugCapture=async()=>{await shot('failure');console.error(await ev('JSON.stringify({title:document.title,url:location.href,ready:document.readyState,loading:!!document.querySelector("#race-loading"),front:window.DriftFrontEnd?.active,page:window.DriftFrontEnd?.page,frames:window.cc?.director?.getTotalFrames(),body:document.body.innerText.slice(0,1200)})'));console.error(await query('return {available:app.progression.available,track:app.track.id,phase:app.race.phase,tracksOpen:app.tracksOpen};'));};
 const click=async selector=>{const p=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||e.disabled)throw Error("Missing/enabled element: "+'+JSON.stringify(selector)+');const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});};
 const hud=async action=>{await wait('!document.querySelector("#checker")?.classList.contains("running")');await waitGame('app.hud.actions.has('+JSON.stringify(action)+')');const p=await query('const b=app.hud.actions.get('+JSON.stringify(action)+'),r=document.querySelector("#GameCanvas").getBoundingClientRect();return {x:r.x+(b.x+b.w/2)/app.hud.width*r.width,y:r.y+(1-(b.y+b.h/2)/app.hud.height)*r.height};');await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});await pause(35);await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pause(160);};
 const homePage=async page=>{await wait('window.DriftFrontEnd?.active&&window.DriftFrontEnd.page==='+JSON.stringify(page));await pause(1000);};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 const locale=await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"zh-CN"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["zh-CN"]});'});
 const bootStarted=Date.now();await call('Page.navigate',{url});
 if(process.argv.includes('--eight-fixtures')){
  await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
  await require('./eight-maps-fixtures.cjs')({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures});
 }else if(process.argv.includes('--eight-maps')){
  await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
  await require('./eight-maps-release-cases.cjs')({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures,startupMs:Date.now()-bootStarted});
 }else if(url.includes('twilight-preview.html')){
 await wait('window.DriftTwilightPreview?.ready&&!document.querySelector("#race-loading")');
 await require('./twilight-game-cases.cjs')({ev,query,pause,shot,call,fs,path,out,failures});
 }else if(process.argv.includes('--canal')){
  await wait('window.DriftVillagePreview?.ready&&!document.querySelector("#race-loading")');
  await require('./windmill-canal-cases.cjs')({ev,query,pause,shot,call,fs,path,out,failures,baseline:process.argv.includes('--baseline')});
 }else if(process.argv.includes('--scenery')){
  await wait('window.DriftVillagePreview?.ready&&!document.querySelector("#race-loading")');
  await require('./windmill-scenery-cases.cjs')({ev,query,wait,waitGame,pause,shot,call,fs,path,out,failures});
 }else if(url.includes('windmill-preview.html')){
  await wait('window.DriftVillagePreview?.ready&&!document.querySelector("#race-loading")');
  await require('./windmill-preview-cases.cjs')({ev,query,wait,waitGame,pause,shot,call,fs,path,out,failures});
 }else{
  await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
  await require('./twilight-selection-cases.cjs')({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures});
 }

}
main().catch(async e=>{console.error(e);try{await debugCapture?.();}catch{}fs.writeFileSync(path.join(out,'review-alignment-failure.json'),JSON.stringify({error:String(e),failures},null,2));process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();server?.close();});
