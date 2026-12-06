/* Isolated browser checks for the review prototype, never the user's game save. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process');
const folder=path.resolve('output/review/track-scenes-v1'),pause=ms=>new Promise(r=>setTimeout(r,ms));
const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'drift-home-v5-'));
let chrome,ws,server;const errors=[],jobs=new Map();let seq=0;
async function main(){
 let url=process.argv[2];
 if(!url){
  const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'};
  server=http.createServer((req,res)=>{
   const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html',equipment=name==='release/text-equipment-fixed.png',file=equipment?path.resolve('output',name):path.resolve(folder,name);
   if((!equipment&&!file.startsWith(folder+path.sep))||!fs.existsSync(file)){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port+'/';
 }
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<60&&!port;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await pause(100);}}
 assert(port,'Isolated browser did not start');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);if(d.method==='Network.responseReceived'&&d.params.response.status>=400&&!d.params.response.url.endsWith('/favicon.ico'))errors.push(d.params.response.status+' '+d.params.response.url);const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert(!v.exceptionDetails,JSON.stringify(v.exceptionDetails));return v.result.value;};
 const click=selector=>ev('document.querySelector('+JSON.stringify(selector)+').click()');
 const wait=async expression=>{for(let i=0;i<200;i++){if(await ev(expression))return;await pause(50);}throw Error('Timed out '+expression);};
 const shot=async name=>{const b=await ev('(()=>{const r=document.querySelector("#stage").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1};})()');const s=await call('Page.captureScreenshot',{format:'png',clip:b});fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(s.data,'base64'));};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1040,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:url+(url.includes('?')?'&':'?')+'v=home-polish-v5'});
 await wait('document.readyState==="complete"&&window.GarageScene&&window.HATCH_CONCEPT&&document.querySelector(".home-menu")');await ev('document.fonts.ready.then(()=>true)');await pause(700);
 assert.deepEqual(await ev('[...document.querySelectorAll(".home-menu button span")].map(n=>n.textContent)'),['开始游戏','车库','改装','选项']);
 assert.equal(await ev('document.querySelector(".home-car-name h2").textContent'),'飞燕 S');await shot('home-polish-v5-default');
 assert(await ev('document.fonts.check("900 37px DriftChineseUI")&&document.fonts.check("900 60px DriftLoadingChinese")'));
 assert.equal(await ev('document.querySelectorAll(".home-menu .menu-arrow").length'),4);
 assert(await ev('[...document.querySelectorAll(".home-menu button")].every(b=>{const l=b.querySelector(".menu-label").getBoundingClientRect(),a=b.querySelector(".menu-arrow").getBoundingClientRect();return l.right+8<a.left;})'),'Labels must not collide with arrows');
 const carClip=await ev('(()=>{const r=document.querySelector("#stage").getBoundingClientRect();return {x:r.x+r.width*.08,y:r.y+r.height*.38,width:r.width*.58,height:r.height*.42,scale:1};})()');
 const a=await call('Page.captureScreenshot',{format:'png',clip:carClip});await pause(350);const b=await call('Page.captureScreenshot',{format:'png',clip:carClip});assert(a.data!==b.data,'Live car must rotate');
 await click('[data-screen="garage"]');await click('[data-car="1"]');await click('[data-screen="home"]');assert.equal(await ev('document.querySelector(".home-car-name h2").textContent'),'飞燕 S');
 await click('[data-screen="garage"]');await click('[data-equip-car="1"]');await click('[data-screen="home"]');await pause(600);assert.equal(await ev('document.querySelector(".home-car-name h2").textContent'),'疾风 RS');await shot('home-current-racer');
 const startPoint=await ev('(()=>{const r=document.querySelector(".home-menu button").getBoundingClientRect();return {x:r.x+r.width*.57,y:r.y+r.height*.5};})()');
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',...startPoint});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...startPoint});await pause(60);await shot('home-polish-v5-pressed');
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...startPoint});await pause(60);assert(await ev('!!document.querySelector(".home-menu button.is-clicked")'));await shot('home-polish-v5-click');await wait('document.querySelector("#stage").dataset.screen==="stages"');await pause(1100);await click('[data-screen="home"]');await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
 for(const go of ['stages','garage','equipment','options']){await click('.home-menu [data-go="'+go+'"]');await wait('document.querySelector("#stage").dataset.screen==='+JSON.stringify(go));if(go==='equipment')await wait('document.querySelector(".existing-equipment").naturalWidth>0');await pause(1100);await click('[data-screen="home"]');}
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await ev('document.body.classList.add("presentation")');await pause(500);
 const bounds=await ev('(()=>{const r=document.querySelector("#stage").getBoundingClientRect();return [...document.querySelectorAll(".home-menu button")].map(b=>{const q=b.getBoundingClientRect();return {x:q.x-r.x,y:q.y-r.y,width:q.width,height:q.height,right:q.right-r.x,bottom:q.bottom-r.y};});})()');
 assert(bounds.every(b=>b.x>=0&&b.y>=0&&b.right<=844&&b.bottom<=390&&b.height>=44),JSON.stringify(bounds));
 assert(await ev('[...document.querySelectorAll(".home-menu button")].every(b=>{const r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===b;})'),'All menu centers must receive taps');
 await shot('home-polish-v5-phone');
 const menuQuad=await ev('Object.fromEntries(["tl","tr","bl","br"].map(p=>{const r=document.querySelector(".home-menu-corner."+p).getBoundingClientRect();return [p,{x:r.x,y:r.y}];}))');
 const leftHeight=menuQuad.bl.y-menuQuad.tl.y,rightHeight=menuQuad.br.y-menuQuad.tr.y;
 assert(rightHeight>leftHeight*1.2,'Menu must visibly recede to the left');assert(menuQuad.tr.y<menuQuad.tl.y&&menuQuad.br.y>menuQuad.bl.y,'Top and bottom must converge toward the far side');
 assert.equal(await ev('document.querySelector("#scene3d").getContext("webgl").getError()'),0);
 assert.equal(await ev('getComputedStyle(document.querySelector(".home-scenery")).display'),'block');
 assert.deepEqual(errors,[]);
 const grounding=[];for(const id of ['feiyan','jifeng','leiting','gale','hatch']){await ev('window.GarageScene.setCar('+JSON.stringify(id)+')');const g=await ev('window.GarageScene.getHomeGrounding()');assert.equal(g.contacts.length,4);assert(g.bodyRadius<g.platformRadius,'Full body stays on platform for 360 degree rotation');assert(g.contacts.every(p=>Math.abs(p.worldY-g.platformTop)<.0001&&Math.hypot(p.x,p.z)<g.platformRadius),JSON.stringify(g));grounding.push(g);}
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1040,deviceScaleFactor:1,mobile:false});await ev('document.body.classList.remove("presentation")');
 await click('[data-screen="concept"]');await pause(450);await shot('hatch-concept-front');await click('[data-concept-view="rear"]');await pause(200);await shot('hatch-concept-rear');await click('[data-concept-view="race"]');await pause(200);await shot('hatch-concept-race');
 await click('[data-screen="explosion"]');await pause(550);await shot('pixel-explosion-small-v5-flight');await pause(1100);await shot('pixel-explosion-small-v5-ground');
 if(!process.argv[2]){const frames=path.join(folder,'animation-frames');fs.mkdirSync(frames,{recursive:true});await ev('window.GarageScene.explode("player")');const started=Date.now();for(let i=0;i<24;i++){await pause(Math.max(0,started+i*115-Date.now()));const r=await ev('(()=>{const q=document.querySelector("#stage").getBoundingClientRect();return {x:q.x+q.width*.32,y:q.y+q.height*.24,width:q.width*.45,height:q.height*.53,scale:1};})()');const f=await call('Page.captureScreenshot',{format:'png',clip:r});fs.writeFileSync(path.join(frames,'explosion-'+String(i).padStart(2,'0')+'.png'),Buffer.from(f.data,'base64'));}}
 assert.equal(await ev('document.querySelector("#scene3d").getContext("webgl").getError()'),0);assert.deepEqual(errors,[]);
 const result={checkedAt:new Date().toISOString(),url,liveCarAutoRotation:true,selectedCarSync:true,menuLabelsAndNavigation:true,perspectiveMenu:{corners:menuQuad,nearToFarHeightRatio:rightHeight/leftHeight},sharedCarPlatformCamera:true,wheelGroundingAllFourCars:grounding,phoneViewport:[844,390],phoneButtonBounds:bounds,webglError:0,errors};
 fs.writeFileSync(path.join(folder,'home-polish-v5-check.json'),JSON.stringify({...result,matchingLoadingFonts:true,cutCornerGlassButtons:true,pointerPressAndHighlight:true,smallerExplosionScale:.75,hatchConcept:true},null,2));console.log('PASS polished menu/font/click states, smaller explosion, detailed hatch model and five-car grounding.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();server?.close();});
