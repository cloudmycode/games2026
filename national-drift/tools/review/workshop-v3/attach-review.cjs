const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),review=path.join(root,'output/review/track-scenes-v1'),out=path.join(root,'output/review/workshop-v3');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
let index=fs.readFileSync(fs.existsSync(path.join(out,'review-index-before.html'))?path.join(out,'review-index-before.html'):path.join(review,'index.html'),'utf8'),script=fs.readFileSync(path.join(review,'review.js'),'utf8'),renderer=fs.readFileSync(path.join(review,'garage-3d.js'),'utf8');
if(sha(index)!=='dcd6ff61e6c124b2360101fd77a6e37c6add44eba49bba8025580418229d6d45')throw Error('Unexpected base review index');
fs.writeFileSync(path.join(out,'review-index-before.html'),index);
index=index.replace('<button data-screen="garage">车库展开</button>','<button data-screen="garage">车库展开</button><button data-screen="workshop">配件库 · 修订</button>');
index=index.replace('</head>','<link rel="stylesheet" href="workshop-review-v3.css?v=camera-v3c"></head>');
index=index.replace('garage-3d.js?v=wallet-thick-v14','garage-3d-workshop-v3.js?v=camera-v3c').replace('src="review.js?v=wallet-thick-v14','src="review-workshop-v3.js?v=camera-v3c');
index=index.replace('此独立演示不修改游戏存档；','新增“配件库 · 修订”可查看首页与维修区的连续镜头、左右参数框滑入；原车库保留。此独立演示不修改游戏存档；');
index=index.replace('../../../?v=20261113-home-garage-options-r2','../../../?v=20261113-workshop');
script=script.replace('const captions={','const captions={workshop:"配件库镜头联动：返回首页后点击改装，赛车与圆台连续拉远移向左上，赛车指标从左侧滑入、配件指标从右侧滑入；无需格子转场。也可点击重播查看完整动效。切换分类、拖动物品、装备和升级可查看指标变化。本页只作设计评审，不修改游戏存档。",');
const renderAnchor="cancelShowroomReturn();homeActivation=0;stage.dataset.conceptView='front';run++;stage.dataset.screen=screen;";
if(!script.includes(renderAnchor))throw Error('Missing render anchor');
script=script.replace(renderAnchor,renderAnchor+`
 window.DriftReviewWorkshopActive=screen==='workshop';
 if(screen==='workshop'){
  ui.style.visibility='hidden';stage.classList.add('review-workshop');stage.parentElement.classList.add('workshop-expanded');
  let host=stage.querySelector('.workshop-review-host');
  if(!host){host=document.createElement('div');host.className='workshop-review-host';const frame=document.createElement('iframe');frame.title='配件库构图修订';frame.src=new URL('workshop-v3/?v=camera-v3c&motion='+(window.ReviewMotion?.mode()||'full'),location.href).href;frame.allow='fullscreen';host.append(frame);stage.append(host);}
  stage.style.height=Math.max(460,stage.clientWidth*9/16)+'px';
  $('#replay-scene').textContent='重播首页 → 配件库';$('#caption').textContent=captions.workshop;
  document.querySelectorAll('.screen-tabs [data-screen]').forEach(b=>b.classList.toggle('active',b.dataset.screen===screen));
  celebrate(false);return;
 }
 const workshopHost=stage.querySelector('.workshop-review-host');if(workshopHost)workshopHost.remove();
 ui.style.visibility='';stage.style.height='';stage.classList.remove('review-workshop');stage.parentElement.classList.remove('workshop-expanded');
`);
script=script.replace("function replayCurrentAnimation(){","function replayCurrentAnimation(){\n if(screen==='workshop'){window.ReviewMotion.set('full');const target=stage.querySelector('.workshop-review-host iframe')?.contentWindow;target?.postMessage({type:'drift-workshop-motion',mode:'full'},location.origin);target?.postMessage({type:'drift-workshop-replay'},location.origin);return;}");
script=script.replace("['home','garage','options','stages','win','lose','explosion','concept'].includes(initialScreen)","['home','garage','options','stages','win','lose','explosion','concept','workshop'].includes(initialScreen)");
script=script.replace("const initialScreen=new URLSearchParams(location.search)",`document.querySelector('#motion-mode').addEventListener('click',()=>queueMicrotask(()=>stage.querySelector('.workshop-review-host iframe')?.contentWindow.postMessage({type:'drift-workshop-motion',mode:window.ReviewMotion.mode()},location.origin)));
window.addEventListener('message',event=>{
 const frame=stage.querySelector('.workshop-review-host iframe');
 if(screen!=='workshop'||!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
 if(event.data?.type==='drift-workshop-height'&&Number.isFinite(event.data.height))stage.style.height=Math.max(460,Math.min(2400,event.data.height))+'px';
});
const initialScreen=new URLSearchParams(location.search)`);
if(!renderer.includes('if(document.hidden)return;'))throw Error('Missing renderer pause anchor');
renderer=renderer.replace('if(document.hidden)return;','if(document.hidden||window.DriftReviewWorkshopActive)return;');
const css='.stage-wrap.workshop-expanded{aspect-ratio:auto!important;height:auto!important}#stage.review-workshop{aspect-ratio:auto!important;min-height:460px;border:0}.workshop-review-host{position:absolute;inset:0;z-index:15;background:#092039}.workshop-review-host iframe{display:block;width:100%;height:100%;border:0;background:#092039}.screen-tabs [data-screen=workshop]{border-color:#78b7d3;color:#b8e5f5}.screen-tabs [data-screen=workshop].active{background:#174a73;color:#fff}';
fs.writeFileSync(path.join(review,'index.html'),index);fs.writeFileSync(path.join(review,'review-workshop-v3.js'),script);fs.writeFileSync(path.join(review,'garage-3d-workshop-v3.js'),renderer);fs.writeFileSync(path.join(review,'workshop-review-v3.css'),css);
fs.mkdirSync(path.join(review,'workshop-v3'),{recursive:true});for(const name of ['index.html','design-notes.json'])fs.copyFileSync(path.join(out,name),path.join(review,'workshop-v3',name));
fs.writeFileSync(path.join(out,'review-integration.json'),JSON.stringify({indexHash:sha(index),scriptHash:sha(script),rendererHash:sha(renderer),baseIndexHash:'dcd6ff61e6c124b2360101fd77a6e37c6add44eba49bba8025580418229d6d45',baseScriptPreserved:true,existingScreensPreserved:true,newScreen:'workshop',iframePausedParentRenderer:true},null,2));
console.log('Prepared review entry; existing concept/garage/maps remain available');
