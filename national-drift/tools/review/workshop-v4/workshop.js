const $=key=>root.querySelector('[data-wk="'+key+'"]');
const slots={tires:'轮胎',nitro:'气瓶',armor:'装甲',weapon:'武器'};
const catalog=JSON.parse(document.getElementById('wk-catalog').textContent);
const weapons=JSON.parse(document.getElementById('wk-weapons').textContent);
const list=Object.fromEntries(Object.keys(slots).map(slot=>[slot,catalog.filter(item=>item.slot===slot)]));
const find=id=>catalog.find(item=>item.id===id);
const state={schema:2,page:'equipment',slot:'tires',indices:{tires:1,nitro:0,armor:1,weapon:0},coins:1280,
 equipped:{tires:{id:'sport',level:1},nitro:{id:'standard',level:1},armor:{id:'steel',level:1},weapon:{id:'rifle',level:1}},
 inventory:Object.fromEntries(catalog.map(item=>[item.id,{qualified:!['slick','grenade'].includes(item.id),unlocked:!['slick','grenade'].includes(item.id),level:['sport','rally','standard','capacity','steel','alloy','rifle'].includes(item.id)?1:0}]))};
const design={sceneZoom:1,carScale:1,partScale:1,panelOpacity:.88,barDuration:1.05,autoRotate:true};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const value=(item,key,level,fallback=0)=>item?.[key]?.[level-1]??fallback;
const current=()=>list[state.slot][state.indices[state.slot]];
const levelOf=item=>Math.max(1,state.inventory[item.id].level);
const gunDamage=(family,level)=>{const gun=weapons[family][level-1];return gun.damage*(family==='shotgun'?gun.pellets:family==='rifle'?[1,2,4][level-1]:1);};
function totals(equipped){
 const out={speed:70,acceleration:1.9,grip:1,health:100,nitro:2.2,damage:0,boost:91};
 for(const [slot,part]of Object.entries(equipped)){
  const item=find(part.id),level=part.level;out.speed+=value(item,'speed',level);out.acceleration+=value(item,'acc',level);
  out.grip+=value(item,'grip',level);out.health+=value(item,'hp',level);out.nitro+=value(item,'duration',level);out.boost+=value(item,'boost',level);
  if(slot==='weapon')out.damage=gunDamage(item.id,level);
 }
 return out;
}
const carRows=[
 {id:'speed',name:'极速',unit:'km/h',digits:0,quality:v=>v/100},
 {id:'acceleration',name:'加速',unit:'s',digits:2,quality:v=>(3.4-v)/2.4},
 {id:'grip',name:'抓地',unit:'×',digits:2,quality:v=>(v-.7)/.85},
 {id:'health',name:'生命',unit:'',digits:0,quality:v=>v/230},
 {id:'damage',name:'伤害',unit:'',digits:0,quality:v=>v/70},
 {id:'nitro',name:'氮气',unit:'s',digits:1,quality:v=>v/6},
];
let rows=[],previous=new Map(),animationStart=0,metricsDirty=true,feedbackTimer=0,scene,assets,carPivot,itemPivot,standPivot,viewportFit=1,carYaw=Math.PI-.65,itemYaw=1.15,drag=null,manualUntil=0,disposed=false;
let originalGarage=null,sharedCamera=null,resumeWorkshop=()=>{},equipmentOrigin='home',hasOpened=false,panelFrame=0,navigationEpoch=0;
let carKey='',itemKey='',raf=0,lastFrame=performance.now(),lastDraw=0;
let nameArcKey='',nameArcText='',nameArcGlyphs=[];
function updateNameArc(frame){
 const world=window.SceneWorld,garage=window.GarageScene,stage=root.querySelector('.wk-original-garage #stage'),caption=root.querySelector('.wk-car-caption'),strong=caption.querySelector('strong');
 if(!world||!garage||!stage)return;const vp=garage.projectionState().matrix;if(vp.length!==16)return;
 const w=stage.clientWidth,h=stage.clientHeight,g=world.geometry(),key=[w,h,frame.s,frame.x,frame.y,vp[0],vp[5],vp[12],vp[13]].join(':');if(key===nameArcKey)return;nameArcKey=key;
 if(!nameArcText){nameArcText=strong.textContent;strong.setAttribute('aria-label',nameArcText);strong.textContent='';nameArcGlyphs=Array.from(nameArcText).map(char=>{const e=document.createElement('span');e.className='wk-name-glyph';e.textContent=/\s/.test(char)?'\u00a0':char;e.setAttribute('aria-hidden','true');strong.append(e);return {e,weight:/\s/.test(char)?.28:/[A-Za-z0-9]/.test(char)?.62:1};});}
 const screen=root.querySelector('.wk-screen').getBoundingClientRect(),bounds=stage.getBoundingClientRect(),font=parseFloat(getComputedStyle(strong).fontSize),radius=16.1,center=.86;
 const point=a=>{const x=radius*(.6167*Math.cos(a)-.7872*Math.sin(a)),y=.34,z=radius*(.7872*Math.cos(a)+.6167*Math.sin(a)),cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],cw=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];return {x:(((cx/cw+1)/2*g.factorX-g.left)*frame.s+frame.x)*w+bounds.x-screen.x,y:(((1-cy/cw)/2*g.factorY-g.top)*frame.s+frame.y)*h+bounds.y-screen.y};};
 const a=point(center+.01),b=point(center-.01),perRadian=Math.hypot(b.x-a.x,b.y-a.y)/.02,total=nameArcGlyphs.reduce((n,p)=>n+p.weight*font,0);let angle=center+total/perRadian/2;
 // Follow the rim with the baseline while keeping the letters' vertical strokes upright.
 // Rotating glyphs around Z made the name look like lettering lying on the platform.
 for(const glyph of nameArcGlyphs){const advance=glyph.weight*font,theta=angle-advance/perRadian/2,p=point(theta),q=point(theta-.005),slope=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;glyph.e.style.left=p.x+'px';glyph.e.style.top=p.y+'px';glyph.e.style.transform='translate(-50%,-100%) skewY('+slope+'deg)';angle-=advance/perRadian;}
}
const meters=()=>Array.from({length:12},(_,i)=>'<i style="--wk-index:'+i+'"><span class="wk-next-fill"></span><span class="wk-base-fill"></span><span class="wk-diff-fill"></span></i>').join('');
function rowMarkup(row,index,entry){return '<div class="wk-metric '+(entry?'reveal':'')+'" style="--wk-row:'+index+'" data-row="'+row.id+'"><div class="wk-metric-top"><span class="wk-metric-name">'+row.name+'</span><span class="wk-metric-value"><b data-number>0</b><small>'+row.unit+'</small>'+(row.showNext?'<small class="wk-next-inline" aria-label="下一级 '+row.next.toFixed(row.digits)+' '+row.unit+'"> → '+row.next.toFixed(row.digits)+'</small>':'')+'</span></div><div class="wk-meter '+(row.loss?'loss':'')+'" role="meter" aria-label="'+row.name+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">'+meters()+'</div></div>';}
function itemRows(item,level,before,after){
 const next=Math.min(3,level+1),row=(id,name,a,b,unit,digits,quality)=>({id:'item-'+id,name,base:a,target:a,next:b,unit,digits,quality,showNext:state.inventory[item.id].level>0&&level<3});
 if(item.slot==='tires')return [row('grip','抓地力',before.grip,after.grip,'×',2,v=>(v-.7)/.85),row('wet','泥地保速',value(item,'wet',level)*100,value(item,'wet',next)*100,'%',0,v=>v/100),row('acc','0–60 加速',before.acceleration,after.acceleration,'s',2,v=>(3.4-v)/2.4)];
 if(item.slot==='nitro')return [row('time','喷射时长',before.nitro,after.nitro,'s',1,v=>v/6),row('boost','喷射极速',before.boost,after.boost,'km/h',0,v=>v/125),row('acc','0–60 加速',before.acceleration,after.acceleration,'s',2,v=>(3.4-v)/2.4)];
 if(item.slot==='armor')return [row('hp','生命上限',before.health,after.health,'',0,v=>v/230),row('speed','装后极速',before.speed,after.speed,'km/h',0,v=>v/100),row('acc','0–60 加速',before.acceleration,after.acceleration,'s',2,v=>(3.4-v)/2.4)];
 const a=weapons[item.id][level-1],b=weapons[item.id][next-1];
 return [row('damage','单轮伤害',gunDamage(item.id,level),gunDamage(item.id,next),'',0,v=>v/70),row('range','有效射程',a.range,b.range,'m',0,v=>v/24),row('ammo','携弹量',a.capacity,b.capacity,'发',0,v=>v/280)];
}
function feedback(text){clearTimeout(feedbackTimer);const e=root.querySelector('.wk-feedback');e.textContent=text;e.classList.add('visible');feedbackTimer=setTimeout(()=>e.classList.remove('visible'),1500);}
function applyDesign(){window.DriftWorkshopAutoRotate=design.autoRotate;root.style.setProperty('--wk-panel-alpha',design.panelOpacity);if(state.page==='equipment'){const z=design.sceneZoom;root.querySelector('.wk-world').style.transform='translate('+((1-z)*22)+'%,'+((1-z)*38)+'%) scale('+z+')';}else root.querySelector('.wk-world').style.transform='';if(carPivot)carPivot.scale.setScalar(design.carScale*viewportFit);if(itemPivot){itemPivot.scale.setScalar(design.partScale*viewportFit);itemPivot.position.y=.82*viewportFit*(1-design.partScale);}if(standPivot)standPivot.scale.setScalar(viewportFit);sharedCamera?.refresh();}
function persist(){if(window.openai?.setWidgetState)window.openai.setWidgetState({modelContent:{screen:'配件库连续镜头方案',category:slots[state.slot],item:current().name,level:levelOf(current()),composition:'首页赛车与圆台连续拉远 / 赛车指标左侧滑入 / 配件指标右侧滑入',design:{...design}},privateContent:JSON.parse(JSON.stringify(state))}).catch(()=>{});}
function restore(saved){const s=saved?.privateContent;if(s?.schema!==2||!list[s.slot]||!Number.isFinite(s.coins))return;state.slot=s.slot;state.coins=Math.max(0,s.coins);for(const slot of Object.keys(slots)){if(Number.isInteger(s.indices?.[slot]))state.indices[slot]=clamp(s.indices[slot],0,2);const e=s.equipped?.[slot];if(e&&list[slot].some(i=>i.id===e.id)&&e.level>=1&&e.level<=3)state.equipped[slot]=e;}for(const item of catalog){const own=s.inventory?.[item.id];if(own&&Number.isInteger(own.level)&&own.level>=0&&own.level<=3)state.inventory[item.id]=own;}}
function render(entry=true){
 const item=current(),own=state.inventory[item.id],level=levelOf(item),nextLevel=Math.min(3,level+1);
 const base=totals(state.equipped),preview=state.page==='garage'?base:totals({...state.equipped,[state.slot]:{id:item.id,level}}),next=state.page==='garage'?base:totals({...state.equipped,[state.slot]:{id:item.id,level:nextLevel}});
 const car=carRows.map(row=>({...row,base:base[row.id],target:preview[row.id],next:next[row.id],loss:row.quality(preview[row.id])<row.quality(base[row.id])}));
 const selected=itemRows(item,level,preview,next);
 rows=[...car,...selected].map((r,i)=>({...r,fromZero:entry,delay:entry ? .32+i*.075 : 0,start:entry?0:(previous.get(r.id)?.target??r.target),fromQuality:entry?0:clamp(r.quality(previous.get(r.id)?.target??r.target))}));
 $('car-metrics').innerHTML=car.map((r,i)=>rowMarkup(r,i,entry)).join('');$('item-metrics').innerHTML=selected.map((r,i)=>rowMarkup(r,i+2,entry)).join('');
 for(const row of rows){row.node=root.querySelector('[data-row="'+row.id+'"]');row.meter=row.node.querySelector('.wk-meter');row.number=row.node.querySelector('[data-number]');}
 $('coins').textContent=state.coins.toLocaleString('en-US');$('category').textContent=slots[state.slot]+' / 0'+(state.indices[state.slot]+1);
 $('item-title').textContent=item.name;$('nameplate').textContent=item.name;
 $('description').textContent=item.slot==='weapon'?({rifle:'持续直线连射',shotgun:'近距离扇形爆发',grenade:'中距离范围爆炸'}[item.id]+' · 间隔 '+weapons[item.id][level-1].interval.toFixed(2)+'s'):item.description;
 const isEquipped=state.equipped[state.slot].id===item.id;
 $('status').textContent=!own.qualified?'未解锁':!own.level?'待购买':isEquipped?'已装备 · '+level+'级':'已拥有 · '+level+'级';
 $('comparison').textContent=state.page==='garage'?'当前配置':isEquipped?'当前配置':'当前配置 → 试装后';
 root.querySelectorAll('[data-slot]').forEach(e=>e.setAttribute('aria-selected',String(e.dataset.slot===state.slot)));
 root.querySelector('#wk-gear-details').setAttribute('aria-labelledby','wk-tab-'+state.slot);
 const shortNames={tires:['街道','拉力','热熔'],nitro:['标准','长效','轻量'],armor:['钢制','合金','重型'],weapon:['AK','SG-12','GL-6']};
 $('picker').innerHTML=list[state.slot].map((it,i)=>'<button type="button" class="wk-pick cursor-interaction" data-index="'+i+'" aria-pressed="'+(i===state.indices[state.slot])+'" data-equipped="'+(state.equipped[state.slot].id===it.id)+'" aria-label="'+it.name+'"><span>'+shortNames[state.slot][i]+'</span><small>'+(state.equipped[state.slot].id===it.id?'已安装':'')+'</small></button>').join('');
 const main=root.querySelector('[data-action=equip]'),upgrade=root.querySelector('[data-action=upgrade]');
 main.disabled=!own.qualified||isEquipped&&own.level>0;
 main.textContent=!own.qualified?(item.id==='slick'?'货柜港金杯解锁':'采石场前三解锁'):!own.unlocked?'解锁购买资格':!own.level?'购买 $'+item.price:isEquipped?'已装备':'装备';
 const cost=item.upgrades[level-1];upgrade.disabled=!own.level||level>=3||state.coins<cost;upgrade.innerHTML=level>=3?'已达最高等级':'升级 <span class="wk-cost">$'+(cost??'—')+'</span>';
 if(!own.level)upgrade.textContent='购买后可升级';
 previous=new Map(rows.map(r=>[r.id,r]));animationStart=performance.now();metricsDirty=true;if(assets)refreshModels();applyDesign();originalGarage?.sync();
}
function tickMetrics(now){
 if(!metricsDirty)return;let pending=false;
 for(const row of rows){const elapsed=(now-animationStart)/1000-row.delay,t=clamp(elapsed/design.barDuration),e=1-Math.pow(1-t,3),q=clamp(row.quality(row.target)),b=clamp(row.quality(row.base)),n=clamp(row.quality(row.next));
  pending=pending||t<1||elapsed<1.1;
  const animated=row.start+(row.target-row.start)*e,quality=row.fromQuality+(q-row.fromQuality)*e,base=Math.abs(q-b)<.00001?quality:row.fromZero?b*e:b,low=Math.min(base,quality),high=Math.max(base,quality);
  row.number.textContent=animated.toFixed(row.digits);row.meter.style.setProperty('--wk-current',low);row.meter.style.setProperty('--wk-low',low);row.meter.style.setProperty('--wk-high',high);row.meter.style.setProperty('--wk-next',Math.max(quality,n*clamp((elapsed-.5)/.6)));
  row.meter.setAttribute('aria-valuenow',String(Math.round(quality*100)));
 }
 metricsDirty=pending;
}
function openEquipment(){
 if(disposed||state.page==='equipment'&&hasOpened&&root.dataset.motion!=='returning')return;
 const token=++navigationEpoch,animated=hasOpened&&!!sharedCamera;
 if(originalGarage?.active&&state.page==='garage')equipmentOrigin=originalGarage.page==='garage'?'garage':'home';
 cancelAnimationFrame(panelFrame);root.dataset.motion='entering';root.querySelector('.wk-screen').dataset.panels='closed';
 state.page='equipment';root.dataset.page='equipment';root.querySelector('.wk-header h1').textContent='配件库';root.querySelector('.wk-back').setAttribute('aria-label',equipmentOrigin==='home'?'返回首页':'返回我的车库');
 render(true);resumeWorkshop();
 sharedCamera?.enter(animated,()=>{if(token===navigationEpoch)root.dataset.motion='idle';});
 if(!sharedCamera)root.dataset.motion='idle';
 void root.querySelector('.wk-car-metrics').offsetWidth;
 panelFrame=requestAnimationFrame(()=>{panelFrame=0;if(token===navigationEpoch)root.querySelector('.wk-screen').dataset.panels='open';});
 hasOpened=true;
}
function openFront(page){
 if(disposed)return;
 const token=++navigationEpoch;cancelAnimationFrame(panelFrame);root.querySelector('.wk-screen').dataset.panels='closed';root.dataset.motion='returning';
 const finish=()=>{if(token!==navigationEpoch)return;state.page='garage';root.dataset.page='garage';root.dataset.motion='idle';root.querySelector('.wk-header h1').textContent=page==='home'?'极速漂移':'我的车库';if(raf){cancelAnimationFrame(raf);raf=0;}};
 if(sharedCamera)sharedCamera.leave(page,true,finish);else{originalGarage?.open(page);finish();}
}
function openGarage(){openFront('garage');}
function openHome(){openFront('home');}
root.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button||button.disabled)return;
 if(button.classList.contains('wk-back')){state.page==='equipment'?openFront(equipmentOrigin):openEquipment();return;}
 if(button.dataset.slot){state.slot=button.dataset.slot;render(true);persist();return;}
 if(button.dataset.step){state.indices[state.slot]=(state.indices[state.slot]+Number(button.dataset.step)+3)%3;render(true);persist();return;}
 if(button.dataset.index!==undefined){state.indices[state.slot]=Number(button.dataset.index);render(true);persist();return;}
 if(button.dataset.action==='open'){openEquipment();return;}
 const item=current(),own=state.inventory[item.id];
 if(button.dataset.action==='equip'){
  if(!own.qualified)return;
  if(!own.unlocked){own.unlocked=true;feedback('购买资格已解锁');}
  else if(!own.level){if(state.coins<item.price){feedback('金币不足');return;}state.coins-=item.price;own.level=1;feedback('已购买 '+item.name);}
  else {state.equipped[state.slot]={id:item.id,level:own.level};feedback('已装备 '+item.name);}
  render(false);persist();
 }
 if(button.dataset.action==='upgrade'){
  const cost=item.upgrades[own.level-1];if(!own.level||own.level>=3||state.coins<cost)return;
  state.coins-=cost;own.level++;if(state.equipped[state.slot].id===item.id)state.equipped[state.slot].level=own.level;
  feedback('升级完成 · 下一级指标已预览');render(false);persist();
 }
});
const gesture=root.querySelector('.wk-gesture');gesture.addEventListener('pointerdown',event=>{drag={x:event.clientX,id:event.pointerId};gesture.setPointerCapture(event.pointerId);gesture.classList.add('dragging');});
gesture.addEventListener('pointermove',event=>{if(!drag)return;itemYaw+=(event.clientX-drag.x)*.013;drag.x=event.clientX;manualUntil=performance.now()+1200;});
for(const name of ['pointerup','pointercancel'])gesture.addEventListener(name,()=>{drag=null;gesture.classList.remove('dragging');});
for(let i=0;i<16;i++){const side=document.createElement('i');side.className='wk-coin-rim';side.style.setProperty('--angle',i*22.5+'deg');root.querySelector('.wk-coin-spin').prepend(side);}
restore(window.openai?.widgetState);window.addEventListener('openai:set_globals',event=>{restore(event.detail.globals?.widgetState);render(false);});
state.page='equipment';root.dataset.page='equipment';render(true);
if(globalThis.Tweak){const tweak=new Tweak({container:root,onChange:applyDesign});tweak.addSlider(design,'sceneZoom',{label:'镜头构图缩放',min:.9,max:1.12,step:.01});tweak.addSlider(design,'carScale',{label:'远景赛车与圆台',min:.8,max:1.15,step:.01});tweak.addSlider(design,'partScale',{label:'近景配件大小',min:.8,max:1.2,step:.01});tweak.addSlider(design,'barDuration',{label:'指标填充时长',min:.5,max:1.8,step:.05,unit:'s'});tweak.addSlider(design,'panelOpacity',{label:'指标底板透明度',min:.65,max:.95,step:.01});tweak.addToggle(design,'autoRotate',{label:'自动旋转展示'});}
try{
 for(let i=0;i<100&&!globalThis.THREE;i++)await new Promise(r=>setTimeout(r,50));if(!globalThis.THREE)throw Error('3D renderer unavailable');
 const packedModels='__MODELS__',bytes=Uint8Array.from(atob(packedModels),c=>c.charCodeAt(0));
 assets=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
 __MODEL_FUNCTIONS__
 const T=THREE,canvas=root.querySelector('.wk-scene'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 scene=new T.Scene();const camera=new T.PerspectiveCamera(40,16/9,.1,180);camera.position.set(0,13,24);camera.lookAt(0,0,-3);
 scene.add(new T.HemisphereLight('#d8f2ff','#334b6a',2.15));const key=new T.DirectionalLight('#effbff',2.5);key.position.set(-4,16,13);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-28;key.shadow.camera.right=22;key.shadow.camera.top=24;key.shadow.camera.bottom=-22;key.shadow.normalBias=.025;scene.add(key);const rim=new T.DirectionalLight('#52cfff',1.6);rim.position.set(7,6,-9);scene.add(rim);
 const ground=new T.Mesh(new T.PlaneGeometry(120,120),new T.ShadowMaterial({color:'#031426',opacity:.3}));ground.rotation.x=-Math.PI/2;ground.position.y=-.13;ground.receiveShadow=true;scene.add(ground);
 const metal=(color,shine=.4)=>new T.MeshStandardMaterial({color,metalness:shine,roughness:.46});
 carPivot=new T.Group();carPivot.position.set(-12.5,0,-6);scene.add(carPivot);
 const round=new T.Group();carPivot.add(round);addMesh(round,new T.CylinderGeometry(4.85,5.05,.28,64),metal('#28475d'),0,.04,0);addMesh(round,new T.CylinderGeometry(4.70,4.70,.07,64),metal('#223d50'),0,.22,0);
 for(const [radius,color]of [[4.72,'#78d7ed'],[4.22,'#7c9aa9']]){const ring=addMesh(round,new T.TorusGeometry(radius,.025,6,64),new T.MeshBasicMaterial({color}),0,.267,0);ring.rotation.x=Math.PI/2;}
 for(let i=0;i<10;i++){const a=i*Math.PI/5;const strip=addMesh(round,new T.BoxGeometry(.52,.07,.045),new T.MeshBasicMaterial({color:'#54d9f2'}),Math.sin(a)*4.96,.035,Math.cos(a)*4.96);strip.rotation.y=a;}
 const carTurn=new T.Group();carPivot.add(carTurn);
 standPivot=new T.Group();const stand=standPivot;stand.position.set(.92,0,5);scene.add(stand);
 addMesh(stand,new T.BoxGeometry(6.35,.64,3.05),metal('#182f45',.65),0,.22,0);addMesh(stand,new T.BoxGeometry(6.58,.13,3.25),metal('#8ba8b7',.72),0,.61,0);addMesh(stand,new T.BoxGeometry(6.26,.055,2.94),metal('#284759',.6),0,.705,0);
 for(const x of [-2.2,0,2.2])addMesh(stand,new T.BoxGeometry(1.25,.065,.045),new T.MeshBasicMaterial({color:'#63d8f3'}),x,.35,1.55);
 for(const x of [-2.85,2.85])for(const z of [-1.25,1.25]){const bolt=addMesh(stand,new T.CylinderGeometry(.065,.065,.045,6),metal('#d5e8ed',.8),x,.76,z);}
 for(const x of [-2.55,2.55])addMesh(stand,new T.BoxGeometry(.25,.15,2.5),metal('#3b5668'),x,.78,0);
 itemPivot=new T.Group();itemPivot.position.copy(stand.position);scene.add(itemPivot);const itemTurn=new T.Group();itemPivot.add(itemTurn);
 const disposeObject=object=>{if(!object)return;const seen=new Set();object.traverse(child=>{if(!child.isMesh)return;for(const resource of [child.geometry,...(Array.isArray(child.material)?child.material:[child.material])])if(resource&&!resource.userData.shared&&!seen.has(resource)){seen.add(resource);resource.dispose();}});};
 function rebuildCar(){const group=new T.Group(),tires=find(state.equipped.tires.id),tireIndex=list.tires.indexOf(tires),bodyIndex=tireIndex===2?3:tireIndex===1?2:0;group.add(exportedMesh('car-'+bodyIndex,(assets.cars[bodyIndex]||assets.cars[0])));const armor=find(state.equipped.armor.id);group.add(exportedMesh('car-armor-'+armor.id,assets.armor[list.armor.indexOf(armor)]));group.add(weaponModel(state.equipped.weapon.id,state.equipped.weapon.level,true));const box=new T.Box3().setFromObject(group);group.traverse(child=>{if(!child.isMesh||!child.geometry.getAttribute('color'))return;const geometry=child.geometry.clone(),color=geometry.getAttribute('color');for(let i=0;i<color.count;i++){const tint=new T.Color(color.getX(i),color.getY(i),color.getZ(i)).convertSRGBToLinear();color.setXYZ(i,tint.r,tint.g,tint.b);}geometry.userData.shared=false;child.geometry=geometry;child.material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});});group.scale.setScalar(1.8);group.position.y=.27-box.min.y*1.8;for(const child of [...carTurn.children]){carTurn.remove(child);disposeObject(child);}carTurn.add(group);originalGarage?.setComposition(group);}
 function rebuildItem(){const item=current(),index=state.indices[state.slot],level=levelOf(item);let object;
  if(state.slot==='tires'){object=tireModel(index);object.rotation.z=0;}
  else if(state.slot==='nitro')object=bottleModel(index);
  else if(state.slot==='armor'){object=new T.Group();const ghost=exportedMesh('armor-car-ghost',assets.cars[0]);ghost.material=new T.MeshBasicMaterial({color:'#7acfe9',wireframe:true,transparent:true,opacity:.17,depthWrite:false});ghost.castShadow=false;object.add(ghost);object.add(exportedMesh('armor-item-'+index,assets.armor[index]));}
  else{object=new T.Group();const count=item.id==='rifle'?[1,2,4][level-1]:item.id==='shotgun'&&level>1?2:1;for(let i=0;i<count;i++){const gun=weaponModel(item.id,level);gun.position.set(count===1?0:(i%2?1:-1)*.35,i>1?.55:0,0);object.add(gun);}}
  const box=new T.Box3().setFromObject(object),size=box.getSize(new T.Vector3()),fit=state.slot==='armor'?5.6:state.slot==='weapon'?5.7:4.25,scale=fit/Math.max(size.x,size.y,size.z);const center=box.getCenter(new T.Vector3());object.scale.setScalar(scale);object.position.set(-center.x*scale,.82-box.min.y*scale,-center.z*scale);for(const child of [...itemTurn.children]){itemTurn.remove(child);disposeObject(child);}itemTurn.add(object);itemYaw=state.slot==='tires'?1.1:state.slot==='weapon'?1.05:.1;
 }
 refreshModels=()=>{const ck=JSON.stringify(state.equipped),ik=current().id+levelOf(current());if(carKey!==ck){carKey=ck;rebuildCar();}if(itemKey!==ik){itemKey=ik;rebuildItem();}};
 const world=root.querySelector('.wk-world');const resize=()=>{const w=world.clientWidth,h=world.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;viewportFit=Math.min(1,camera.aspect/(16/9));carPivot.position.x=-12.5*viewportFit;stand.position.x=itemPivot.position.x=.92*viewportFit;applyDesign();camera.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(world);resize();refreshModels();applyDesign();
 const projections=()=>{const at=group=>{const v=group.getWorldPosition(new T.Vector3()).project(camera);return {x:(v.x+1)/2,y:(1-v.y)/2}};return {car:at(carPivot),item:at(itemPivot)};};
 window.DriftWorkshopPreview={get state(){return JSON.parse(JSON.stringify(state));},get design(){return {...design};},get projections(){return projections();},get camera(){return sharedCamera?.state;},openEquipment,openGarage,openHome,get rowProgress(){return rows.map(row=>({id:row.id,value:row.number.textContent,current:row.meter.style.getPropertyValue('--wk-current'),next:row.meter.style.getPropertyValue('--wk-next')}));}};
 function animate(now){if(disposed||state.page==='garage'){raf=0;return;}raf=requestAnimationFrame(animate);const dt=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;if(document.hidden)return;if(design.autoRotate){carYaw+=dt*.075;if(!drag&&now>manualUntil)itemYaw+=dt*.26;}carTurn.rotation.y=carYaw;itemTurn.rotation.y=itemYaw;tickMetrics(now);if(now-lastDraw>1000/(drag?60:30)){lastDraw=now;renderer.render(scene,camera);}}
 resumeWorkshop=()=>{if(!raf&&!disposed){lastFrame=performance.now();raf=requestAnimationFrame(animate);}};
 originalGarage=await initializeProductionGarage();sharedCamera=createSharedCamera(originalGarage);originalGarage.setComposition(carTurn.children[0]);carPivot.visible=false;root.classList.add('wk-camera-ready');resumeWorkshop();openEquipment();
 window.addEventListener('pagehide',()=>{disposed=true;cancelAnimationFrame(raf);cancelAnimationFrame(panelFrame);sharedCamera?.dispose();observer.disconnect();originalGarage?.destroy();clearTimeout(feedbackTimer);scene.traverse(child=>{if(child.isMesh){child.geometry.dispose();for(const m of Array.isArray(child.material)?child.material:[child.material])m.dispose();}});renderer.dispose();},{once:true});
}catch(error){const el=root.querySelector('.wk-error');el.hidden=false;el.textContent='模型预览未载入，请稍后重试';console.error(error);openEquipment();const fallback=now=>{if(disposed)return;tickMetrics(now);raf=requestAnimationFrame(fallback);};raf=requestAnimationFrame(fallback);}
__PRODUCTION_GARAGE__
function refreshModels(){}
