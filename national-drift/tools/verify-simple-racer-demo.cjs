/* Verify parsed glTF/GLB integrity and the standalone viewer in disposable Chrome. Node 22+. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const root=path.resolve('output/simple-racer-demo-preview'),pause=ms=>new Promise(r=>setTimeout(r,ms));let chrome,ws,seq=0;const jobs=new Map(),errors=[];
async function main(){
 const g=JSON.parse(fs.readFileSync(path.join(root,'scene.gltf'),'utf8')),bin=fs.readFileSync(path.join(root,'scene.bin')),summary=g.extras;
 assert.equal(summary.sourcePrefabInstances,950);assert.equal(summary.resolvedPrefabInstances,947);assert.equal(summary.missingPrefabs.length,3);assert.deepEqual(summary.meshProblems,[]);assert.equal(summary.layouts.length,4);
 for(const a of g.accessors){const v=g.bufferViews[a.bufferView],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],bytes=4*a.count*width;assert(bytes<=v.byteLength);assert((v.byteOffset||0)+v.byteLength<=bin.length);}
 for(const mesh of g.meshes)for(const p of mesh.primitives){const count=g.accessors[p.attributes.POSITION].count,a=g.accessors[p.indices],v=g.bufferViews[a.bufferView];for(let i=0;i<a.count;i++)assert(bin.readUInt32LE(v.byteOffset+i*4)<count);}
 const glb=fs.readFileSync(path.join(root,'SimpleRacerDemo.glb'));assert.equal(glb.readUInt32LE(0),0x46546c67);assert.equal(glb.readUInt32LE(4),2);assert.equal(glb.readUInt32LE(8),glb.length);const packed=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());assert(packed.images.every(i=>i.bufferView!==undefined&&!i.uri));assert(!packed.buffers[0].uri);
 for(const [file,hash]of Object.entries(summary.existingGameFiles))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex'),hash,'Game changed: '+file);
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'simple-racer-demo-'));
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<90&&!port;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{await pause(100);}}assert(port);
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);if(d.method==='Network.responseReceived'&&d.params.response.status>=400)errors.push(d.params.response.status+' '+d.params.response.url);const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<300;i++){assert.deepEqual(errors,[]);if(await ev(expression))return;await pause(100);}throw Error('Timeout '+expression);};
 const click=selector=>ev('document.querySelector('+JSON.stringify(selector)+').click();true');
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,name+'.png'),Buffer.from(r.data,'base64'));};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
 const url=process.argv[2]||'http://127.0.0.1:8792/';await call('Page.navigate',{url});await wait('window.SimpleRacerDemoPreview?.ready');await pause(200);await shot('overview');
 const views=[];for(const id of ['paved','oval','stunt','arena']){await click('[data-view='+id+']');await pause(180);const stats=await ev('SimpleRacerDemoPreview.stats()');assert.equal(stats.currentView,id);assert(stats.triangles>5000);views.push(stats);await shot(id);}
 await click('[data-view=all]');await pause(150);const before=await ev('SimpleRacerDemoPreview.stats()');
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:560,y:450});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:560,y:450});await call('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:650,y:490});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:650,y:490});
 const rotated=await ev('SimpleRacerDemoPreview.stats()');assert.notDeepEqual(rotated.camera,before.camera);
 await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:560,y:450,deltaX:0,deltaY:-240});await pause(200);assert.notDeepEqual(await ev('SimpleRacerDemoPreview.stats().camera'),rotated.camera);
 await click('[data-layer=vehicles]');await pause(150);assert.equal(await ev('SimpleRacerDemoPreview.stats().visible.vehicles'),false);await click('[data-layer=vehicles]');await click('#wireframe');assert.equal(await ev('document.querySelector("#wireframe").getAttribute("aria-pressed")'),'true');await click('#wireframe');await click('#reset');
 const car=g.nodes.find(n=>n.extras.category==='vehicles'&&n.extras.source.includes('StreetCar')&&!n.name.includes('Wheel'));assert(car);const parts=g.nodes.filter(n=>n.extras.entity===car.extras.entity);assert(parts.length>=5);
 const lo=[0,1,2].map(i=>Math.min(...parts.map(n=>n.extras.bounds[0][i]))),hi=[0,1,2].map(i=>Math.max(...parts.map(n=>n.extras.bounds[1][i])));
 await ev('SimpleRacerDemoPreview.focusBounds('+JSON.stringify(lo)+','+JSON.stringify(hi)+');true');await pause(160);await shot('vehicle-detail');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await click('[data-view=oval]');await pause(200);assert(await ev('document.documentElement.scrollWidth<=innerWidth'));await shot('phone');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await click('[data-view=all]');await pause(200);assert(await ev('document.documentElement.scrollWidth<=innerWidth'));await shot('portrait');
 const download=await fetch(new URL('SimpleRacerDemo.glb',url));assert(download.ok);assert.equal(+download.headers.get('content-length')||glb.length,glb.length);
 await ev('SimpleRacerDemoPreview.dispose();true');assert(await ev('SimpleRacerDemoPreview.stats().disposed'));
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(root,'verification.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),resolvedInstances:947,missingInstances:3,layouts:summary.layouts,views,glbBytes:glb.length,validAccessorsAndIndices:true,rotateAndZoom:true,layerFilters:true,wireframe:true,mobileViewports:[[844,390],[390,844]],gameFilesUnchanged:true,resourcesDisposed:true,errors},null,2));console.log('PASS source scene, mesh bindings, GLB, four layout views, orbit/zoom, filters, mobile layouts and unchanged game files.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();chrome?.kill();});
