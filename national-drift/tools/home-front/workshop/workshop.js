window.createWorkshop=function(front,scene,world,host,native){
 const stage=front.querySelector('#stage');stage.insertAdjacentHTML('beforeend',__WORKSHOP_HTML__);
 const root=front.querySelector('#drift-workshop'),screen=root.querySelector('.wk-screen'),nativeWorld=stage.querySelector('#scene-world');
 const metricScale=window.DriftMetricScale;root.style.setProperty('--wk-segments',metricScale.metricSegments);
 root.querySelector('.wk-wallet-icon').outerHTML=window.WalletCoinUI.html();
 const backdrop=document.createElement('img');backdrop.className='workshop-background';backdrop.src=window.DriftHomeAssetBase+'workshop/workshop-background.webp';backdrop.alt='';stage.prepend(backdrop);
 const canvas=document.createElement('canvas');canvas.className='workshop-model';canvas.setAttribute('aria-label','3D equipment preview');stage.append(canvas);
 const $=key=>root.querySelector('[data-wk="'+key+'"]'),clamp=v=>Math.max(0,Math.min(1,v)),originalSetFrame=world.setFrame.bind(world);
 let data=null,uiKey='',parts=null,modelPack=null,visible=false,disposed=false,raf=0,rows=[],metricsPending=false,notice='',noticeTimer=0,panelFrame=0;
 let previousItemId='',previousItemLevel=0,previousSelection='';
 let progress=0,matrix={s:1,x:0,y:0},override=false,tween=null,completed=null;
 let nameArcKey='',nameArcText='',nameArcGlyphs=[];
 const reduced=()=>front.dataset.motion==='reduced';
 const text=(zh,en)=>data?.chinese?zh:en;
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function setCarName(name){if(name===nameArcText)return;nameArcText=name;nameArcKey='';const strong=root.querySelector('.wk-car-caption strong');strong.setAttribute('aria-label',name);strong.replaceChildren();nameArcGlyphs=Array.from(name).map(char=>{const e=document.createElement('span');e.className='wk-name-glyph';e.textContent=/\s/.test(char)?'\u00a0':char;e.setAttribute('aria-hidden','true');strong.append(e);return {e,weight:/\s/.test(char)?.28:/[A-Za-z0-9]/.test(char)?.62:1};});}
 function updateNameArc(){
  if(!visible||!nameArcGlyphs.length)return;const vp=scene.projectionState().matrix;if(vp.length!==16)return;
  const w=stage.clientWidth,h=stage.clientHeight,g=world.geometry(),strong=root.querySelector('.wk-car-caption strong'),font=parseFloat(getComputedStyle(strong).fontSize),key=[w,h,matrix.s,matrix.x,matrix.y,vp[0],vp[5],vp[12],vp[13],font].join(':');if(key===nameArcKey)return;nameArcKey=key;
  const screenBox=screen.getBoundingClientRect(),bounds=stage.getBoundingClientRect(),radius=16.1,center=.86;
  const point=a=>{const x=radius*(.6167*Math.cos(a)-.7872*Math.sin(a)),y=.34,z=radius*(.7872*Math.cos(a)+.6167*Math.sin(a)),cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],cw=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];return {x:(((cx/cw+1)/2*g.factorX-g.left)*matrix.s+matrix.x)*w+bounds.x-screenBox.x,y:(((1-cy/cw)/2*g.factorY-g.top)*matrix.s+matrix.y)*h+bounds.y-screenBox.y};};
  const a=point(center+.01),b=point(center-.01),perRadian=Math.hypot(b.x-a.x,b.y-a.y)/.02;if(perRadian<1)return;const total=nameArcGlyphs.reduce((n,p)=>n+p.weight*font,0);let angle=center+total/perRadian/2;
  // Project the baseline onto the platform rim; keep every letter upright.
  for(const glyph of nameArcGlyphs){const advance=glyph.weight*font,theta=angle-advance/perRadian/2,p=point(theta),q=point(theta-.005),slope=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;glyph.e.style.left=p.x+'px';glyph.e.style.top=p.y+'px';glyph.e.style.transform='translate(-50%,-100%) skewY('+slope+'deg)';angle-=advance/perRadian;}
 }
 const meters=()=>Array.from({length:metricScale.metricSegments},(_,i)=>'<i style="--wk-index:'+i+'"><span class="wk-base-fill"></span><span class="wk-diff-fill"></span><span class="wk-next-fill"></span><span class="wk-next-loss"></span></i>').join('');
 const carSpecs=[['speed','极速','TOP SPEED','km/h',1],['acceleration','加速','0–60','s',2],['grip','抓地','GRIP','×',2],['health','生命','HP','',0],['damage','伤害','DAMAGE','',0],['nitro','氮气','BOOST','s',1]];
 function rowMarkup(row,i){return '<div class="wk-metric" data-row="'+i+'" data-metric="'+row.scale+'"><div class="wk-metric-top"><span class="wk-metric-name">'+esc(row.name)+'</span><span class="wk-metric-value"><b>0</b><small>'+esc(row.unit)+'</small>'+(row.ghost&&!row.car?'<small class="wk-next-inline"> → '+row.next.toFixed(row.digits)+'</small>':'')+'</span></div><div class="wk-meter '+(row.q<row.baseQ?'loss':'')+'" role="meter" aria-label="'+esc(row.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">'+meters()+'</div></div>';}
 function render(entry=false){
  if(!data)return;const e=data.equipment,item=e.items[e.index],ghost=item.level>0&&item.level<item.maxLevel,previous=new Map(rows.map(r=>[r.id,r]));
  const selection=[data.selected,e.slot,item.id].join(':'),switched=!!previousSelection&&selection!==previousSelection,replay=entry||switched;
  const upgraded=!replay&&previousItemId===item.id&&previousItemLevel>0&&item.level===previousItemLevel+1,now=performance.now();previousSelection=selection;
  previousItemId=item.id;previousItemLevel=item.level;
  const car=carSpecs.map(([id,zh,en,unit,digits])=>{const q=v=>metricScale.metricQuality(id,v);return {id,scale:id,car:true,name:text(zh,en),unit,digits,value:e.preview[id],baseQ:q(e.base[id]),q:q(e.preview[id]),next:e.next[id],nextQ:q(e.next[id]),ghost:ghost&&Math.abs(q(e.next[id])-q(e.preview[id]))>.00001};});
  const gearNames={tires:['GRIP','MUD SPEED','0–60'],nitro:['BOOST TIME','BOOST SPEED','0–60'],armor:['MAX HP','TOP SPEED','0–60'],weapon:['DAMAGE','RANGE','FIRE INTERVAL','FUEL / AMMO']};const gear=e.metrics.map((r,i)=>({id:'item-'+item.id+'-'+i,scale:r.scale,name:data.chinese?r.name:gearNames[e.slot][i],unit:r.unit,digits:r.digits,value:r.value,next:r.next,baseQ:metricScale.metricQuality(r.scale,r.value),q:metricScale.metricQuality(r.scale,r.value),nextQ:metricScale.metricQuality(r.scale,r.next),ghost}));
  rows=[...car,...gear];$('car-metrics').innerHTML=car.map(rowMarkup).join('');$('item-metrics').innerHTML=gear.map((r,i)=>rowMarkup(r,i+6)).join('');
  rows.forEach((r,i)=>{
   r.node=root.querySelector('[data-row="'+i+'"]');r.meter=r.node.querySelector('.wk-meter');r.number=r.node.querySelector('b');const old=previous.get(r.id);
   const unchanged=!replay&&old&&['value','baseQ','q','nextQ','ghost'].every(k=>old[k]===r[k]);
   r.from=upgraded?r.value:replay?0:old?.value??r.value;r.fromQ=upgraded?r.q:replay?0:old?.q??r.q;
   r.entry=replay;r.instant=upgraded;r.delay=replay?(entry?.35:.1)+i*.055:0;r.started=now;
   // A coin/notice refresh must not restart an already visible upgrade preview.
   if(unchanged)for(const k of ['from','fromQ','entry','instant','delay','started'])r[k]=old[k];
  });
  root.querySelector('h1').textContent=text('配件库','Equipment');setCarName(e.carName);
  root.querySelector('.wk-panel-heading>span').textContent=text('赛车指标','CAR STATS');$('comparison').textContent=item.equipped?text('当前配置','CURRENT'):text('当前配置 → 试装后','CURRENT → PREVIEW');
  $('coins').textContent=data.balance===null?'—':data.balance.toLocaleString();$('category').textContent=({tires:text('轮胎','TYRES'),nitro:text('气瓶','NITRO'),armor:text('装甲','ARMOR'),weapon:text('武器','WEAPON')})[e.slot]+' / '+String(e.index+1).padStart(2,'0')+' / '+String(e.items.length).padStart(2,'0');
  $('item-title').textContent=$('nameplate').textContent=(data.chinese?item.name:item.nameEn||item.name);$('description').textContent=data.chinese?item.description:item.descriptionEn||({sport:'More grip, stronger acceleration and top speed',rally:'Stable in mud, slightly lower top speed',slick:'Fast on tarmac; avoid mud',standard:'Light and reliable boost',capacity:'Longer boost with extra weight',light:'Higher boost speed, shorter burst',steel:'Extra durability, low weight',alloy:'More health with extra weight',heavy:'Built for sustained combat',rifle:'Sustained fire for corner exits',shotgun:'Close-range spread for overtakes',grenade:'Arcing area damage, inherits car speed'})[item.id];$('status').textContent=(item.level?'Lv.'+item.level+'/'+item.maxLevel+' · ':'')+(!item.unlocked?text('未解锁','LOCKED'):!item.level?text('待购买','NOT OWNED'):item.equipped?text('已装备','EQUIPPED'):text('已拥有','OWNED'));
  const labels={tires:text('轮胎','TYRES'),nitro:text('气瓶','NITRO'),armor:text('装甲','ARMOR'),weapon:text('武器','WEAPON')};
  const icons={tires:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',nitro:'<path d="M14 2 5 14h6l-1 8 9-12h-6z"/>',armor:'<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/>',weapon:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>'};
  root.querySelectorAll('[data-slot]').forEach(b=>{b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">'+icons[b.dataset.slot]+'</svg><span>'+labels[b.dataset.slot]+'</span>';b.setAttribute('aria-selected',String(b.dataset.slot===e.slot));});
  root.querySelector('#wk-gear-details').setAttribute('aria-labelledby','wk-tab-'+e.slot);
  const names={tires:[text('街道','STREET'),text('拉力','RALLY'),text('热熔','SLICK')],nitro:[text('标准','STD'),text('长效','LONG'),text('轻量','LIGHT')],armor:[text('钢制','STEEL'),text('合金','ALLOY'),text('重型','HEAVY')]};
  const visibleCount=Math.min(e.items.length,matchMedia('(max-width:700px), (max-height:540px)').matches?3:5),first=Math.max(0,Math.min(e.items.length-visibleCount,e.index-Math.floor(visibleCount/2)));
  $('picker').innerHTML=e.items.slice(first,first+visibleCount).map((it,j)=>{const i=first+j;return '<button type="button" class="wk-pick" data-index="'+i+'" data-equipped="'+it.equipped+'" aria-pressed="'+(i===e.index)+'" aria-label="'+esc(it.name)+(it.equipped?' '+text('已安装','INSTALLED'):'')+'"><span>'+(e.slot==='weapon'?'<em>'+(it.level?'Lv.'+it.level:text('未拥有','NOT OWNED'))+'</em><b>'+esc(data.chinese?it.shortName:it.nameEn)+'</b>':esc(names[e.slot][i]))+'</span><small>'+(it.equipped?text('已安装','INSTALLED'):'')+'</small></button>';}).join('');
  const main=root.querySelector('[data-action=equip]'),upgrade=root.querySelector('[data-action=upgrade]');
  main.textContent=!item.unlocked?item.qualified?text('解锁购买资格','UNLOCK'):item.condition:!item.level?text('购买','BUY')+' $'+item.price:item.equipped?text('已装备','EQUIPPED'):text('装备','EQUIP');
  main.disabled=data.balance===null||!item.unlocked&&!item.qualified||item.equipped||item.unlocked&&!item.level&&data.balance<item.price;
  upgrade.textContent=!item.level?text('购买后可升级','BUY TO UPGRADE'):item.level>=item.maxLevel?text('已达最高等级','MAX LEVEL'):text('升级','UPGRADE')+' $'+item.upgrade;
  upgrade.disabled=data.balance===null||!item.level||item.level>=item.maxLevel||data.balance<item.upgrade;
  root.querySelector('.wk-back').setAttribute('aria-label',text('返回首页','Back to home'));
  if(data.notice&&data.notice!==notice){const el=root.querySelector('.wk-feedback');el.textContent=data.notice;el.classList.add('visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.classList.remove('visible'),1800);}notice=data.notice;
  parts?.show(e,data.selected);metricsPending=true;tick(now);
 }
 function tick(now){if(!metricsPending)return;let pending=false;for(const r of rows){
  const elapsed=(now-r.started)/1000-r.delay,t=r.instant?1:clamp(elapsed/1.05),f=1-Math.pow(1-t,3),q=clamp(r.q),base=clamp(r.baseQ),animated=clamp(r.fromQ+(q-r.fromQ)*f),baseAnimated=r.entry?base*f:base,low=Math.min(baseAnimated,animated),high=Math.max(baseAnimated,animated);
  const reveal=clamp((elapsed-(r.instant ? .28 : .5))/(r.instant ? .55 : .6)),next=clamp(r.nextQ),positive=r.ghost&&next>q,negative=r.ghost&&next<q;
  r.number.textContent=(r.from+(r.value-r.from)*f).toFixed(r.digits);r.meter.style.setProperty('--wk-current',low);r.meter.style.setProperty('--wk-low',low);r.meter.style.setProperty('--wk-high',high);
  r.meter.style.setProperty('--wk-next-start',animated);r.meter.style.setProperty('--wk-next',positive?animated+(next-q)*reveal:animated);
  r.meter.style.setProperty('--wk-next-loss-low',negative?next:q);r.meter.style.setProperty('--wk-next-loss-high',q);r.meter.style.setProperty('--wk-ghost-opacity',reveal);
  r.meter.setAttribute('aria-valuenow',String(Math.round(animated*100)));pending=pending||t<1||reveal<1;
 }metricsPending=pending;}
 function frame(now){raf=0;if(!visible||disposed)return;raf=requestAnimationFrame(frame);if(!document.hidden)tick(now);}
 function paintCamera(){const p=clamp(progress),cover=1-clamp((p-.02)/.27);stage.querySelector('.home-scenery').style.opacity=cover;stage.querySelector('.room-light').style.opacity=cover;backdrop.style.transform='scale('+(1.35+(1-p)*.2)+')';canvas.style.opacity=clamp((p-.43)/.48);if(override){nativeWorld.style.transform='matrix('+[matrix.s,0,0,matrix.s,matrix.x*stage.clientWidth,matrix.y*stage.clientHeight].join(',')+')';updateNameArc();}}
 function advance(now){if(tween){const t=clamp((now-tween.start)/tween.duration),e=t*t*t*(t*(t*6-15)+10);progress=tween.p+(tween.target-tween.p)*e;for(const k of ['s','x','y'])matrix[k]=tween.from[k]+(tween.to[k]-tween.from[k])*e;if(t===1){tween=null;paintCamera();const done=completed;completed=null;done?.();}}if(override)paintCamera();}
 const setFrame=(mode,layout)=>{originalSetFrame(mode,layout);if(override)advance(performance.now());};world.setFrame=setFrame;
 function move(page,animate,done){const equipment=page==='equipment';if(!override){const m=new DOMMatrix(getComputedStyle(nativeWorld).transform);matrix={s:m.a,x:m.e/stage.clientWidth,y:m.f/stage.clientHeight};}override=true;front.classList.add('workshop-shared-camera');native.present(equipment?'home':page);front.classList.remove('front-enter');const menu=front.querySelector('.home-menu');if(equipment)menu.dataset.menuState='closed';
  const l=page==='garage'?1:0,s=12.6/(12.6+4*l),to=equipment?{s:.38,x:.0644,y:.1805}:{s,x:.37-.06*l-s*.37,y:.775-.165*l-s*.775};
  completed=()=>{if(!equipment){override=false;front.classList.remove('workshop-shared-camera');stage.querySelector('.home-scenery').style.opacity='';stage.querySelector('.room-light').style.opacity='';if(page==='home')menu.dataset.menuState='open';}done?.();};
  if(!animate||reduced()){progress=equipment?1:0;matrix=to;tween=null;paintCamera();const callback=completed;completed=null;callback();return;}
  tween={start:performance.now(),duration:equipment?920:820,from:{...matrix},to,p:progress,target:equipment?1:0};paintCamera();
 }
 const ready=window.createWorkshopRenderer(canvas).then(value=>{if(disposed){value.dispose();return;}parts=value;if(modelPack)parts.setModels(modelPack);if(data)parts.show(data.equipment,data.selected);parts.setVisible(visible);});
 root.addEventListener('click',event=>{const button=event.target.closest('button');if(!button||button.disabled||!visible)return;host.unlockAudio();if(button.classList.contains('wk-back')){host.command('closeEquipment');return;}const slots={tires:'slotTires',nitro:'slotNitro',armor:'slotArmor',weapon:'slotWeapon'};const action=button.dataset.slot?slots[button.dataset.slot]:button.dataset.step?Number(button.dataset.step)>0?'gearNext':'gearPrevious':button.dataset.index!==undefined?'gearDot'+button.dataset.index:button.dataset.action==='equip'?'gearMain':button.dataset.action==='upgrade'?'gearUpgrade':null;if(action)host.command('gear',action);});
 const gesture=root.querySelector('.wk-gesture');let drag=null;gesture.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX};gesture.setPointerCapture(e.pointerId);});gesture.addEventListener('pointermove',e=>{if(drag){parts?.rotate(e.clientX-drag.x);drag.x=e.clientX;}});for(const type of ['pointerup','pointercancel'])gesture.addEventListener(type,()=>drag=null);
 return {ready,sync(value){data=value;const key=JSON.stringify([value.chinese,value.balance,value.selected,value.equipment,value.notice]);if(key!==uiKey){uiKey=key;render(false);}},updateModels(pack){modelPack=pack;parts?.setModels(pack);if(data)parts?.show(data.equipment,data.selected);},
  enter(){const animate=front.dataset.active==='true';visible=true;front.dataset.workshop='entering';root.dataset.page='equipment';screen.dataset.panels='closed';render(true);parts?.setVisible(true);if(!raf)raf=requestAnimationFrame(frame);move('equipment',animate,()=>front.dataset.workshop='open');void root.offsetWidth;cancelAnimationFrame(panelFrame);panelFrame=requestAnimationFrame(()=>screen.dataset.panels='open');},
  leave(page,done){cancelAnimationFrame(panelFrame);screen.dataset.panels='closed';front.dataset.workshop='returning';move(page,true,()=>{visible=false;cancelAnimationFrame(raf);raf=0;parts?.setVisible(false);delete front.dataset.workshop;done?.();});},
  hide(){visible=false;tween=null;completed=null;override=false;cancelAnimationFrame(raf);cancelAnimationFrame(panelFrame);raf=0;parts?.setVisible(false);delete front.dataset.workshop;front.classList.remove('workshop-shared-camera');nativeWorld.style.transform='';stage.querySelector('.home-scenery').style.opacity='';stage.querySelector('.room-light').style.opacity='';clearTimeout(noticeTimer);},
  state(){return {visible,progress,moving:!!tween,metricsPending,renderer:parts?.stats()};},
  dispose(){this.hide();disposed=true;if(world.setFrame===setFrame)world.setFrame=originalSetFrame;parts?.dispose();root.remove();backdrop.remove();canvas.remove();}
 };
};
