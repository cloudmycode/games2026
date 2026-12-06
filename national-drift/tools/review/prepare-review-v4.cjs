const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const wallet=require('./shared-wallet.cjs');
const root=path.resolve(__dirname,'../..'),review=path.join(root,'output/review/track-scenes-v1'),out=path.join(root,'output/review/results-v1');
const before=path.join(out,'review-index-before.html');let index=fs.readFileSync(fs.existsSync(before)?before:path.join(review,'index.html'),'utf8');if(!index.includes('review-workshop-v3.js'))throw Error('Unexpected review baseline');fs.writeFileSync(before,index);
let script=fs.readFileSync(path.join(review,'review-workshop-v3.js'),'utf8'),renderer=fs.readFileSync(path.join(review,'garage-3d-workshop-v3.js'),'utf8');
index=index.replace('garage-3d-workshop-v3.js?v=camera-v3c','garage-3d-review-v4.js?v=results-workshop-v4h').replace('src="review-workshop-v3.js?v=camera-v3c','src="review-v4.js?v=results-workshop-v4h').replace('workshop-review-v3.css?v=camera-v3c','review-v4.css?v=results-workshop-v4h');
index=index.replace('<button data-screen="lose">失败结算</button>','<button data-screen="lose">未进前三</button><button data-screen="wreck">车辆损毁</button>');
index=index.replace('wallet-coin.js?v=wallet-thick-v14','wallet-review-v4.js?v=results-workshop-v4h');
index=index.replace('此独立演示不修改游戏存档；','结算已改为赛道内叠层，结果先展示4秒，再出现奖励和解锁展示；本轮配件库布局与首战无武器规则仍为设计评审。此独立演示不修改游戏存档；');
script=script.replaceAll('workshop-v3/?v=camera-v3c','workshop-v4/?v=layout-v4').replaceAll('Math.max(460,','Math.max(390,');
script=script.replace(/workshop:"[^"]*"/,'workshop:"配件库布局修订：车名改为展台前沿直立圆弧文字；上移赛车指标；分类增加深色底托；底部标出已安装。所有页面金币尺寸与金额字号统一，复用原首页组件，换装保留车身比例与接地，自转保持同一竖直轴。仅更新效果稿。"');
script=script.replace("window.DriftReviewWorkshopActive=screen==='workshop';",`
 const resultScreen=['win','lose','wreck'].includes(screen);
 window.DriftReviewWorkshopActive=screen==='workshop'||resultScreen;
 document.querySelector('#replay-transition').disabled=resultScreen;
 const oldResult=stage.querySelector('.result-review-host');
 if(!resultScreen&&oldResult)oldResult.remove();
 if(resultScreen){
  stage.querySelector('.workshop-review-host')?.remove();ui.style.visibility='hidden';stage.classList.add('review-workshop');stage.parentElement.classList.add('workshop-expanded');
  const scenario=screen==='win'?'gold':screen==='lose'?'lose':'wreck';
  if(!oldResult||oldResult.dataset.scenario!==scenario){oldResult?.remove();const host=document.createElement('div');host.className='result-review-host';host.dataset.scenario=scenario;const frame=document.createElement('iframe');frame.title='赛道内结算与解锁展示';frame.src=new URL('results-v1/?v=outcome-v8&scenario='+scenario+'&motion='+window.ReviewMotion.mode(),location.href).href;host.append(frame);stage.append(host);}
  stage.style.height=Math.max(480,stage.clientWidth*9/16+48)+'px';document.querySelector('#replay-scene').textContent='重播结果 → 奖励 → 解锁';
  document.querySelector('#caption').textContent='在原赛道画面上压暗并逐行翻出排名；胜利展示奖杯和烟花，未进前三显示再接再厉，损毁显示车辆损毁。名次、车名与已有用时整行同步翻出；金杯改为更浓的金黄色；奖杯进一步压深暗面，使用连续渐变突出弧面，保留杯口与底座金属高光，平滑杯身弧度并保留暗部亮度，突出杯口、杯身和底座层次。先停留4秒，再弹奖励与解锁展示。首战玩家和电脑不装武器，首次胜利才解锁AK购买资格。地图展示半透明地貌插画，深色底与平面赛道叠加；地图不使用放射光；地图、车辆、武器弹窗统一为地图弹窗大小；车辆与武器立体预览保留约三成放大，背后使用10束更宽的旋转金色光芒，范围收小约28%以突出模型。本轮仅为效果稿。';
  document.querySelectorAll('.screen-tabs [data-screen]').forEach(b=>b.classList.toggle('active',b.dataset.screen===screen));celebrate(false);return;
 }
`);
script=script.replace("function replayCurrentAnimation(){","function replayCurrentAnimation(){\n if(['win','lose','wreck'].includes(screen)){window.ReviewMotion.set('full');const target=stage.querySelector('.result-review-host iframe')?.contentWindow;target?.postMessage({type:'drift-result-motion',mode:'full'},location.origin);target?.postMessage({type:'drift-result-replay'},location.origin);return;}");
script=script.replace('function change(next,animate=true){',"function change(next,animate=true){\n if(['win','lose','wreck'].includes(next))animate=false;");
script=script.replace("'concept','workshop'].includes(initialScreen)","'concept','workshop','wreck'].includes(initialScreen)");
script=script.replace("const initialScreen=new URLSearchParams(location.search)",`
document.querySelector('#motion-mode').addEventListener('click',()=>queueMicrotask(()=>stage.querySelector('.result-review-host iframe')?.contentWindow.postMessage({type:'drift-result-motion',mode:window.ReviewMotion.mode()},location.origin)));
window.addEventListener('message',event=>{const frame=stage.querySelector('.result-review-host iframe');if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;if(event.data?.type==='drift-result-height'&&Number.isFinite(event.data.height))stage.style.height=Math.max(390,Math.min(2400,event.data.height))+'px';});
const initialScreen=new URLSearchParams(location.search)`);
let css=fs.readFileSync(path.join(review,'workshop-review-v3.css'),'utf8').replace('min-height:460px','min-height:390px');css+='.result-review-host{position:absolute;inset:0;z-index:15;background:#071828}.result-review-host iframe{display:block;width:100%;height:100%;border:0}.screen-tabs{flex-wrap:wrap}.demo-controls{flex-wrap:wrap}.screen-tabs [data-screen=wreck]{border-color:#8d7776}';
css+=wallet.css({scope:'#stage',wallet:'.wallet',inverseUiScale:true});
fs.writeFileSync(path.join(review,'wallet-review-v4.js'),wallet.script());
for(const [name,data]of Object.entries({'index.html':index,'review-v4.js':script,'garage-3d-review-v4.js':renderer,'review-v4.css':css}))fs.writeFileSync(path.join(review,name),data);
for(const [folder,files]of [['workshop-v4',['index.html','design-notes.json']],['results-v1',['index.html','design-notes.json']]]){fs.mkdirSync(path.join(review,folder),{recursive:true});for(const file of files)fs.copyFileSync(path.join(root,'output/review',folder,file),path.join(review,folder,file));}
fs.writeFileSync(path.join(out,'review-integration.json'),JSON.stringify({revision:'results-workshop-v4h',baseIndexHash:crypto.createHash('sha256').update(fs.readFileSync(before)).digest('hex'),indexHash:crypto.createHash('sha256').update(index).digest('hex'),screens:['workshop','win','lose','wreck'],liveGameUnchanged:true},null,2));console.log('Prepared revised workshop and three race-overlay result entries');
// Once published, retain the reviewed visuals while identifying the real implementation.
if(fs.existsSync(path.join(root,'output/release/results-published.json')))require('./results-published-status.cjs')();
