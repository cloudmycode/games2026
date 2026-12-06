/* Production home presentation. Cocos owns cars, inventory, purchases and audio. */
(()=>{
const root=document.querySelector('#drift-front-root'),stage=root.querySelector('#stage'),ui=root.querySelector('#ui-root');
const scene=window.GarageScene,world=window.SceneWorld,coin=window.WalletCoinUI,frames=window.MenuReference;
const metricScale=window.DriftMetricScale;
let host,state,workshop,mode='home',active=false,lastState='',lastMenu='',lastMenuCar='',exitTimer=0,clickTimer=0,transitioning=false,epoch=0,noticeTimer=0,lastNotice='',resolveReady,loadingFrame=0,disposed=false;
const ready=new Promise(resolve=>{resolveReady=resolve;});
const timers=new Set(),delay=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;};
const reduced=()=>root.dataset.motion==='reduced';
const text=(zh,en)=>state?.chinese?zh:en;
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const card=id=>state.cars.find(c=>c.id===id)||state.cars[0];
const menuSlots=[['start','开始游戏','START GAME'],['garage','车库','GARAGE'],['equipment','改装','UPGRADE'],['options','选项','OPTIONS']];
const volumeSlots=[['master','主音量','Master volume'],['engine','引擎','Engine'],['effects','音效','Effects'],['music','音乐','Music']];
function signal(i){const palette=['#123653','#20587a','#79d9ec','#081d34','#b4f4ff','#265574'];return '<span class="menu-signal" aria-hidden="true">'+Array.from({length:40},(_,j)=>{const s=(j*17+i*13)%41;return '<i style="--signal-delay:'+((s%6)*10)+'ms;--signal-shift:'+((s%3-1)*7)+'px;background:'+palette[s%6]+'"></i>';}).join('')+'</span>';}
function build(){
 root.lang=state.chinese?'zh-CN':'en';
 ui.innerHTML='<div class="showroom-shell"><div class="home-logo"><span class="home-logo-word">'+text('极速漂移',window.NativeDrift?'NATIONAL DRIFT':'VELOCITY DRIFT')+'</span><div></div></div><div class="home-wallet wallet">'+coin.html()+'<span class="front-balance"></span></div><div class="home-car-name"><div><small>'+text('当前参赛车','SELECTED CAR')+'</small><h2></h2></div><p></p></div><nav class="home-menu" aria-label="'+text('主菜单','Main menu')+'">'+frames.frame('home-ref')+menuSlots.map(([id,zh,en],i)=>'<div class="menu-card" style="--menu-index:'+i+'"><button data-front-menu="'+id+'" class="'+(i===0?'start':'')+'" style="clip-path:url(#ref-row-clip-'+i+')">'+frames.row(i)+signal(i)+'<span class="menu-label">'+text(zh,en)+'</span><svg class="menu-arrow" viewBox="0 0 20 30" aria-hidden="true"><path d="M4 4 15 15 4 26"/></svg><i class="menu-sheen" aria-hidden="true"></i><i class="menu-feedback" aria-hidden="true"></i><b class="front-new-dot" hidden></b></button></div>').join('')+'</nav>'+
 '<header class="showroom-header"><button class="showroom-back" data-front-go="home" aria-label="'+text('返回首页','Back to home')+'"><svg viewBox="0 0 30 40" aria-hidden="true"><path d="M23 6 8 20 23 34"/></svg></button><h1><span class="showroom-title"></span><small class="collection-count"></small></h1></header>'+
 '<section class="showroom-garage-panel">'+frames.frame('garage-ref',true)+'<div class="vehicle-heading"><h2></h2><p></p></div><div class="vehicle-metrics"></div></section><div class="garage-car-caption"><h2></h2><div class="vehicle-action"></div></div>'+
 '<div class="model-strip" aria-label="'+text('车型收藏，按等级从低到高排列','Car collection, lowest to highest grade')+'">'+state.cars.map(c=>'<button class="model-tile" data-front-car="'+c.id+'"><span class="tile-grade">'+escape(c.grade)+'</span><div class="tile-model"><img alt=""></div><span class="tile-name"></span><span class="tile-ownership"></span><b class="front-new-dot" hidden></b></button>').join('')+'</div>'+
 '<section class="showroom-options-panel">'+frames.frame('options-ref',true)+'<h2>'+text('声音设置','AUDIO SETTINGS')+'</h2><div class="volume-controls">'+volumeSlots.map(([key,zh,en])=>'<label><span>'+text(zh,en)+'</span><output data-volume-value="'+key+'"></output><input type="range" min="0" max="100" step="1" data-front-volume="'+key+'" aria-label="'+text(zh,en)+'"></label>').join('')+'</div><button class="glass-done" data-front-go="home">'+text('完成','DONE')+'</button></section></div>';
 ui.querySelector('.showroom-header').insertAdjacentHTML('beforeend','<button class="front-help" data-front-help="1" aria-label="'+text('操作说明','Driving controls')+'">?</button>');
 ui.querySelector('.showroom-options-panel h2').insertAdjacentHTML('afterend','<button class="front-sound" data-front-sound="1"></button>');
 if(window.NativeDrift)ui.querySelector('.glass-done').insertAdjacentHTML('beforebegin','<button type="button" class="front-privacy" data-front-privacy="1">'+text('隐私政策','Privacy policy')+'</button>');
 root.querySelector('.front-portrait span').textContent=text('请横屏驾驶','Rotate your device');ui.querySelector('.coin').setAttribute('aria-label',text('金币','Coins'));lastMenu='';
}
function bars(q){return '<div class="meter" data-quality="'+q+'">'+Array.from({length:metricScale.metricSegments},(_,i)=>{const f=metricScale.metricSegmentFill(q,i);return '<i class="'+(f>=1?'on':'')+'"><span class="metric-fill" style="width:'+(f*100)+'%"></span></i>';}).join('')+'</div>';}
function paint(){
 if(!state||!ui.firstChild)return;
 stage.dataset.screen=mode==='equipment'?'home':mode;
 const selected=card(state.selected),preview=card(state.preview),known=preview.unlocked;
 ui.querySelector('.front-balance').textContent=state.balance===null?'—':state.balance.toLocaleString();
 ui.querySelector('.home-car-name h2').textContent=selected.name;ui.querySelector('.home-car-name p').textContent=selected.grade+' · '+selected.category;
 ui.querySelector('.showroom-title').textContent=mode==='options'?text('选项','Options'):text('我的车库','My Garage');
 ui.querySelector('.collection-count').textContent=state.cars.filter(c=>c.owned).length+'/'+state.cars.length;
 const name=known?preview.name:text('未解锁','LOCKED');ui.querySelector('.vehicle-heading h2').textContent=name;ui.querySelector('.garage-car-caption h2').textContent=name;
 ui.querySelector('.vehicle-heading p').textContent=known?preview.grade+' · '+preview.category:text('累计前三 '+preview.requiredWins+' 场解锁（'+preview.podiumWins+'/'+preview.requiredWins+'）','Top 3 finishes: '+preview.podiumWins+'/'+preview.requiredWins);
 const m=preview.metrics,metrics=[['speed',text('极速','TOP SPEED'),m.speed.toFixed(1)+' km/h'],['acceleration',text('加速 ↓','0–60 ↓'),m.acceleration.toFixed(2)+' s'],['grip',text('操控抓地','GRIP'),m.grip.toFixed(2)+' ×'],['health',text('生命上限','MAX HP'),m.health+' HP'],['damage',text('单轮伤害','DAMAGE'),m.damage+text(' 点','')],['nitro',text('氮气持续','BOOST TIME'),m.nitro.toFixed(1)+' s']];
 ui.querySelector('.vehicle-metrics').innerHTML=metrics.map(([id,key,value])=>'<div class="stat" data-metric="'+id+'"><div class="stat-text"><span>'+key+'</span><b>'+(known?value:'—')+'</b></div>'+bars(known?metricScale.metricQuality(id,m[id]):0)+'</div>').join('');
 ui.querySelector('.vehicle-action').innerHTML=!known?'':preview.id===state.selected?'<span class="selection-state">'+text('当前参赛车','SELECTED')+'</span>':preview.owned?'<button class="glass-select" data-front-equip="'+preview.id+'">'+text('选用','SELECT')+'</button>':'<button class="glass-select" data-front-buy="'+preview.id+'" '+(state.balance===null||state.balance<preview.price?'disabled':'')+'>'+text('购买并选用','BUY & SELECT')+' $'+preview.price+'</button>';
 for(const tile of ui.querySelectorAll('.model-tile')){const c=card(tile.dataset.frontCar),locked=!c.unlocked,image=tile.querySelector('img');tile.classList.toggle('locked',locked);tile.classList.toggle('previewed',c.id===preview.id);tile.classList.toggle('equipped',c.id===selected.id);tile.dataset.ownership=locked?'locked':c.owned?'owned':'available';tile.setAttribute('aria-label',locked?text('预览未解锁车型','Preview locked car'):text('预览','Preview ')+c.name);tile.setAttribute('aria-pressed',String(c.id===preview.id));const src=scene.thumbnail(c.id,locked);if(image.getAttribute('src')!==src)image.src=src;image.alt=locked?text('未解锁车型轮廓','Locked car silhouette'):c.name;image.dataset.appearance=locked?'silhouette':'color';tile.querySelector('.tile-name').textContent=locked?text('未解锁','LOCKED'):c.name;tile.querySelector('.tile-ownership').innerHTML=locked?'':c.owned?'<span class="owned-label">'+text('拥有','OWNED')+'</span>':'<span class="price-label">$'+c.price+'</span>';tile.querySelector('.front-new-dot').hidden=!c.isNew;}
 for(const [key]of volumeSlots){const input=ui.querySelector('[data-front-volume='+key+']'),value=Math.round(state.volumes[key]*100);if(document.activeElement!==input)input.value=value;input.style.setProperty('--volume',value+'%');ui.querySelector('[data-volume-value='+key+']').textContent=value+'%';}
 const sound=ui.querySelector('.front-sound');sound.setAttribute('aria-label',state.muted?text('开启声音','Enable sound'):text('关闭声音','Mute sound'));sound.setAttribute('aria-pressed',String(!state.muted));sound.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 12H11L18 6V26L11 20H5Z"/>'+(state.muted?'<path d="M23 12 29 20M29 12 23 20"/>':'<path d="M22 11Q28 16 22 21M25 7Q34 16 25 25"/>')+'</svg>';
 ui.querySelector('[data-front-menu=garage] .front-new-dot').hidden=!state.cars.some(c=>c.isNew);
 ui.querySelector('[data-front-menu=equipment] .front-new-dot').hidden=!state.newEquipment;
 for(const [selector,shown]of [['.home-menu',mode==='home'],['.showroom-header',mode!=='home'],['.showroom-garage-panel',mode==='garage'],['.garage-car-caption',mode==='garage'],['.model-strip',mode==='garage'],['.showroom-options-panel',mode==='options']]){const e=ui.querySelector(selector);e.inert=!shown;e.setAttribute('aria-hidden',String(!shown));}
 const menu=mode==='home'?'open':'closed';if(menu!==lastMenu){ui.querySelector('.home-menu').dataset.menuState=menu;lastMenu=menu;}
 scene.setMode(mode==='equipment'?'home':mode);scene.setCar((mode==='garage'?preview:selected).id);scene.setLocked(mode==='garage'&&!known);
 if(mode==='garage'){const tile=ui.querySelector('[data-front-car="'+preview.id+'"]'),strip=ui.querySelector('.model-strip');if(tile&&(lastMenuCar!==preview.id)){strip.scrollLeft=Math.max(0,tile.offsetLeft-(strip.clientWidth-tile.clientWidth)/2);lastMenuCar=preview.id;}}
 workshop?.sync(state);
 if(state.notice&&state.notice!==lastNotice){const n=root.querySelector('.front-notice');n.textContent=state.notice;n.classList.add('visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove('visible'),3500);}lastNotice=state.notice;
}
function sync(){if(!host)return;const next=host.state(),key=JSON.stringify(next);if(key===lastState)return;lastState=key;const rebuild=!state||next.chinese!==state.chinese;state=next;if(rebuild)build();paint();}
function navigate(next){
 if(!active||transitioning||exitTimer||next===mode)return;
 const token=++epoch;
 const show=()=>{exitTimer=0;if(token!==epoch||!active)return;stage.dataset.showroomPhase='';mode=next;host.command('navigate',next);sync();paint();};
 if(next==='home'&&mode!=='home'&&!reduced()){stage.dataset.showroomPhase='returning';ui.querySelectorAll('.showroom-garage-panel,.showroom-options-panel,.showroom-header,.model-strip,.garage-car-caption').forEach(e=>e.inert=true);exitTimer=delay(show,280);}else show();
}
function playTransition(commit,complete){
 if(disposed)return false;if(transitioning)return true;fitChecker();transitioning=true;checker.classList.remove('running');void checker.offsetWidth;checker.classList.add('running');
 delay(commit,420);delay(()=>{checker.classList.remove('running');transitioning=false;fitChecker();complete?.();},1450);return true;
}
function outbound(action){if(!active||!['start','equipment'].includes(action))return;if(action==='equipment'){host.command(action);return;}playTransition(()=>host.command(action));}
ui.addEventListener('click',event=>{const e=event.target.closest('button');if(!e||e.disabled||transitioning||exitTimer)return;event.stopPropagation();host?.unlockAudio();
 if(e.dataset.frontMenu){if(clickTimer)return;const r=e.getBoundingClientRect();e.style.setProperty('--hit-x',(event.detail?Math.max(0,Math.min(100,(event.clientX-r.left)/r.width*100)):55)+'%');e.style.setProperty('--hit-y','50%');e.classList.remove('is-clicked');void e.offsetWidth;e.classList.add('is-clicked');const target=e.dataset.frontMenu;clickTimer=delay(()=>{clickTimer=0;if(target==='start'||target==='equipment')outbound(target);else navigate(target);},180);}
 else if(e.dataset.frontGo)navigate(e.dataset.frontGo);
 else if(e.dataset.frontHelp)host.command('controls');
 else if(e.dataset.frontSound)host.command('sound');
 else if(e.dataset.frontPrivacy)window.NativeDrift.postMessage('{"type":"privacy-policy"}');
 else if(e.dataset.frontCar){host.command('preview',e.dataset.frontCar);sync();}
 else if(e.dataset.frontEquip){host.command('equip',e.dataset.frontEquip);sync();}
 else if(e.dataset.frontBuy){host.command('buy',e.dataset.frontBuy);sync();}
});
ui.addEventListener('input',event=>{const input=event.target;if(input.dataset.frontVolume){host.command('volume',input.dataset.frontVolume,+input.value/100);sync();}});
root.addEventListener('pointerdown',()=>{if(active)host?.unlockAudio();});
function onKey(e){if(!active||!state||transitioning)return;if(mode==="equipment"){if(["Escape","ArrowLeft","ArrowRight"].includes(e.code)){e.preventDefault();host.command(e.code==="Escape"?"closeEquipment":"gear",e.code==="ArrowLeft"?"gearPrevious":"gearNext");}return;}if(e.target instanceof HTMLInputElement&&e.code!=='Escape')return;if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&mode!=='garage')return;if(['Escape','ArrowLeft','ArrowRight','KeyH'].includes(e.code)){e.preventDefault();if(e.code==='Escape')navigate('home');else if(e.code==='KeyH')host.command('controls');else if(mode==='garage'){const i=state.cars.findIndex(c=>c.id===state.preview),n=(i+(e.code==='ArrowRight'?1:-1)+state.cars.length)%state.cars.length;host.command('preview',state.cars[n].id);sync();}}}
const checker=root.querySelector('#checker');let checkerLayout='';
function fitChecker(){
 const {width,height}=root.getBoundingClientRect();if(!width||!height)return;
 const size=Math.ceil(Math.max(width,height)/20),columns=Math.ceil(width/size),rows=Math.ceil(height/size),key=[size,columns,rows].join(':');if(key===checkerLayout)return;checkerLayout=key;
 checker.style.setProperty('--checker-size',size+'px');checker.style.setProperty('--checker-columns',columns);checker.style.setProperty('--checker-rows',rows);
 const cells=document.createDocumentFragment(),diagonals=Math.max(1,columns+rows-2);
 for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const i=document.createElement('i');i.className=(r+c)%2?'dark':'';i.style.setProperty('--d',(r+c)*30/diagonals);cells.append(i);}checker.replaceChildren(cells);
}
fitChecker();
document.addEventListener('keydown',onKey);
const resizeObserver=new ResizeObserver(()=>{const r=stage.getBoundingClientRect(),s=Math.min(r.width/1280,r.height/720),inset=Math.max(18,Math.min(32,r.width*.022)),center=r.height<=540?28:40;ui.style.setProperty('--scale',s);ui.style.setProperty('--front-header-left',((inset-15.5-(r.width-1280*s)/2)/s)+'px');ui.style.setProperty('--front-header-top',((center-22-(r.height-720*s)/2)/s)+'px');ui.style.setProperty('--front-header-font',((r.height<=540?22:30)/s)+'px');if(!transitioning)fitChecker();});resizeObserver.observe(stage);
function afterLoading(){delay(()=>{if(!active||mode!=='home')return;const menu=ui.querySelector('.home-menu');menu.dataset.menuState='closed';lastMenu='closed';void menu.offsetWidth;loadingFrame=requestAnimationFrame(()=>{loadingFrame=0;if(!disposed&&active&&mode==='home')paint();});},200);}
window.addEventListener('national-drift:ready',afterLoading,{once:true});
window.DriftFrontEnd={ready,connect(value){host=value;workshop=window.createWorkshop(root,scene,world,host,{present(page){stage.dataset.screen=page;scene.setMode(page);scene.setCar(state.selected);scene.setLocked(false);}});this.updateModels(host.models());sync();Promise.all([world.ready,workshop.ready,document.fonts.load('900 37px DriftChineseUI'),document.fonts.load('900 60px DriftLoadingChinese'),document.fonts.load('italic 900 40px DriftLatin')]).then(()=>resolveReady(true),()=>resolveReady(false));},
 get active(){return active;},get page(){return mode;},get workshop(){return workshop;},
 open(next='home'){if(!host)return;clearTimeout(exitTimer);exitTimer=0;++epoch;stage.dataset.showroomPhase='';const fresh=!active;const previous=mode;active=true;mode=next;root.dataset.active='true';root.setAttribute('aria-hidden','false');scene.setVisible(true);sync();paint();if(next==='equipment'){workshop.enter();return;}if(previous==='equipment'&&!fresh){workshop.leave(next);return;}if(fresh){root.classList.remove('front-enter');void stage.offsetWidth;root.classList.add('front-enter');}},
 hide(){if(!active)return;++epoch;clearTimeout(exitTimer);clearTimeout(clickTimer);exitTimer=clickTimer=0;active=false;workshop?.hide();root.dataset.active='false';root.setAttribute('aria-hidden','true');ui.querySelector('.home-menu').dataset.menuState='closed';lastMenu='closed';scene.setVisible(false);document.getElementById('GameCanvas')?.focus({preventScroll:true});},
 sync,transition:playTransition,updateModels(models){scene.installModels(models);workshop?.updateModels(models);if(state){lastState='';sync();}},
 destroy(){if(disposed)return;this.hide();disposed=true;for(const id of timers)clearTimeout(id);timers.clear();clearTimeout(noticeTimer);cancelAnimationFrame(loadingFrame);resizeObserver.disconnect();root.getAnimations({subtree:true}).forEach(a=>a.cancel());document.removeEventListener('keydown',onKey);window.removeEventListener('national-drift:ready',afterLoading);workshop?.dispose();scene.dispose();world.dispose();root.remove();host=null;state=null;window.DriftFrontEnd=undefined;window.GarageScene=undefined;window.SceneWorld=undefined;}
};
})();
