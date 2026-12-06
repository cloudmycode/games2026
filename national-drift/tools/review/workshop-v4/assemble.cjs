const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const wallet=require('../shared-wallet.cjs');
const source=__dirname,project=path.resolve(source,'../../..'),output=path.join(project,'output/review/workshop-v4');
const destination='C:/Users/wang/.codex/visualizations/2026/11/10/01a1c438-d720-73a0-b6bf-d4499f4bcc9e/equipment-workshop-review.html';
const nativeFile=name=>fs.readFileSync(path.join(output,'native',name),'utf8');
const originalBackground='data:image/webp;base64,'+fs.readFileSync(path.join(project,'tools/home-front/approved/home-showroom-pixel-v3.webp')).toString('base64');
let css=nativeFile('home.css').replaceAll('position:fixed','position:absolute');
for(const name of ['drift-chinese.ttf','drift-chinese-ui-v6.ttf','drift-latin.ttf']){
 const data=fs.readFileSync(path.join(project,'tools/home-front/approved/fonts',name)).toString('base64');
 css=css.replaceAll("url('fonts/"+name+"')",'url(data:font/ttf;base64,'+data+')');
}
css=css.replaceAll("url('home-showroom-pixel-v3.webp')",'none');
const scenery=nativeFile('scene-world.js').replace("window.DriftHomeAssetBase+'home-showroom-pixel-v3.webp'",JSON.stringify(originalBackground));
const nativeRenderer=nativeFile('garage-3d.js').replace('function frame(ms){','let lastWorkshopFrame=0;function frame(ms){').replace('if(document.hidden)return;','if(document.hidden)return;if(window.DriftWorkshopCameraActive&&!window.DriftWorkshopCameraMoving&&ms-lastWorkshopFrame<1000/30)return;lastWorkshopFrame=ms;').replace('if(!drag){yaw+=dt*.19;','if(!drag&&(!window.DriftWorkshopCameraActive||window.DriftWorkshopAutoRotate!==false)){yaw+=dt*.19;');
const liveRenderer=nativeRenderer.replace('window.GarageScene.installModels=function(pack){',`window.GarageScene.setReviewVehicle=function(id,data){const fixedScale=homeScales[id],fixedGround=homeGrounding[id];if(meshes[id])for(const k of ['p','c','i'])gl.deleteBuffer(meshes[id][k]);for(const key of attachments[id]||[]){if(meshes[key])for(const k of ['p','c','i'])gl.deleteBuffer(meshes[key][k]);delete meshes[key];}attachments[id]=[];installVehicle(id,data);homeScales[id]=fixedScale;homeGrounding[id]=fixedGround;thumbnailCache.clear();};\nwindow.GarageScene.installModels=function(pack){`);
const scripts=['menu-reference.js','wallet-coin.js'].map(nativeFile).join('\n')+'\n'+scenery+'\n'+liveRenderer+'\n'+nativeFile('front.js');
let garage=fs.readFileSync(path.join(source,'production-garage.js'),'utf8')
 .replace('__NATIVE_PACKED__',()=>fs.readFileSync(path.join(output,'native-packed.txt'),'utf8'))
 .replace('__NATIVE_STATE__',()=>fs.readFileSync(path.join(output,'production-home-state.json'),'utf8'))
 .replace('__NATIVE_SCRIPTS__',()=>scripts);
const code=fs.readFileSync(path.join(source,'workshop.js'),'utf8').replace('__PRODUCTION_GARAGE__',()=>garage+'\n'+fs.readFileSync(path.join(source,'camera-motion.js'),'utf8'));
let html=fs.readFileSync(path.join(source,'template.html'),'utf8');
html=html.replace('</style>',wallet.css({scope:'#drift-workshop-review #drift-front-root',container:'#drift-workshop-review .wk-screen',wallet:'.home-wallet',inverseUiScale:true})+'</style>');
const replacements={NATIVE_HTML:nativeFile('front.html'),NATIVE_CSS:css,
 BG:fs.readFileSync(path.join(output,'workshop-background.webp')).toString('base64'),
 CATALOG:fs.readFileSync(path.join(output,'catalog.json'),'utf8'),WEAPONS:fs.readFileSync(path.join(output,'weapon-stats.json'),'utf8'),WORKSHOP_JS:code};
for(const [key,value]of Object.entries(replacements))html=html.replace('__'+key+'__',()=>value);
html=html.replace('__MODELS__',()=>fs.readFileSync(path.join(output,'models-packed.txt'),'utf8')).replace('__MODEL_FUNCTIONS__',()=>fs.readFileSync(path.join(output,'model-functions.js'),'utf8'));
if(/__[A-Z_]+__/.test(html))throw Error('Unresolved template marker');
if(/\bfetch\s*\(|XMLHttpRequest|WebSocket|<!doctype|<html[ >]|<body[ >]/i.test(html))throw Error('Inline contract violation');
if(Buffer.byteLength(html)>=1_000_000)throw Error('Inline size '+Buffer.byteLength(html));
fs.writeFileSync(destination,html);fs.writeFileSync(path.join(output,'equipment-workshop-review.html'),html);
const publicStyle='<style>html,body{margin:0;padding:0;background:#092039;}#drift-workshop-review .wk-screen{min-height:0;height:max(390px,56.25vw)}@media(max-width:680px){#drift-workshop-review .wk-screen{height:auto}}</style>';
const heightBridge='<script>(()=>{let replay=0;const applyMotion=mode=>{if(mode!=="full"&&mode!=="reduced")return;document.getElementById("drift-workshop-review").dataset.reviewMotion=mode;document.getElementById("drift-front-root").dataset.motion=mode;};applyMotion(new URLSearchParams(location.search).get("motion"));window.addEventListener("message",event=>{if(event.source===parent&&event.origin===location.origin&&event.data?.type==="drift-workshop-motion")applyMotion(event.data.mode);if(event.source===parent&&event.origin===location.origin&&event.data?.type==="drift-workshop-replay"){clearTimeout(replay);window.DriftWorkshopPreview?.openHome();replay=setTimeout(()=>window.DriftWorkshopPreview?.openEquipment(),1500);}});window.addEventListener("pagehide",()=>clearTimeout(replay),{once:true});const report=()=>{if(parent!==window)parent.postMessage({type:"drift-workshop-height",height:Math.ceil(document.querySelector(".wk-screen").getBoundingClientRect().height)},location.origin);};new ResizeObserver(report).observe(document.body);window.addEventListener("load",report);})();</script>';
fs.writeFileSync(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>极速漂移 · 配件库构图修订</title>'+publicStyle+'</head><body>'+html+heightBridge+'</body></html>');
fs.writeFileSync(path.join(output,'design-notes.json'),JSON.stringify({revision:'workshop-layout-v4',scope:'review only; production game unchanged',fixes:['single original wallet node and fixed vertical coin axis on every view','preserve base vehicle scale and wheel grounding while swapping equipment','move metrics up and clarify active category and installed gear'],changes:['same live native car and circular platform retained throughout home/equipment camera movement','car indicators slide in from left screen edge; gear indicators from right edge','home menu retracts before repair view opens; return reverses the camera path','920ms camera motion, staggered 560ms side panels and zero-to-target metrics','two illustrated backdrops blended during motion; not a fully modeled continuous room'],originalGarageSources:{source:'production home-ui/511c387b5fde; inline for comparison',nativeViewUnchanged:true},destination,bytes:Buffer.byteLength(html),sha256:crypto.createHash('sha256').update(html).digest('hex')},null,2));
const notesPath=path.join(output,'design-notes.json'),notes=JSON.parse(fs.readFileSync(notesPath,'utf8'));
notes.currency=wallet.specification;
notes.carName='Upright silver text without a plaque; baseline follows the projected front arc. Vertical strokes remain upright instead of rotating the glyphs onto the tray.';
fs.writeFileSync(notesPath,JSON.stringify(notes,null,2));
console.log(JSON.stringify({destination,bytes:Buffer.byteLength(html)}));
