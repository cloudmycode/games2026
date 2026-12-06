function createSharedCamera(original){
 const container=root.querySelector('.wk-original-garage'),stage=container.querySelector('#stage'),world=container.querySelector('#scene-world');
 const scenery=container.querySelector('.home-scenery'),light=container.querySelector('.room-light'),background=root.querySelector('.wk-background'),gearCanvas=root.querySelector('.wk-scene');
 const setFrame=window.SceneWorld.setFrame.bind(window.SceneWorld),identity={s:1,x:0,y:0};
 let progress=0,current={...identity},tween=null,override=false,finished=null,destroyed=false;
 const reduced=()=>root.dataset.reviewMotion?root.dataset.reviewMotion==='reduced':matchMedia('(prefers-reduced-motion: reduce)').matches;
 const read=()=>{const m=new DOMMatrix(getComputedStyle(world).transform);return {s:m.a,x:m.e/stage.clientWidth,y:m.f/stage.clientHeight};};
 const front=page=>{const l=page==='garage'?1:0,s=12.6/(12.6+4*l);return {s,x:.37-.06*l-s*.37,y:.775-.165*l-s*.775};};
 const destination=()=>{const s=.38*design.carScale*design.sceneZoom;return {s,x:.205-s*.37,y:.475-s*.775};};
 function paint(){
  if(destroyed)return;
  const p=clamp(progress),cover=1-clamp((p-.02)/.27);
  scenery.style.opacity=cover;light.style.opacity=cover;
  background.style.transform='scale('+(1.35+(1-p)*.20)+')';
  gearCanvas.style.opacity=clamp((p-.43)/.48);
  if(override)world.style.transform='matrix('+[current.s,0,0,current.s,current.x*stage.clientWidth,current.y*stage.clientHeight].join(',')+')';
  if(override)updateNameArc(current);
 }
 function advance(now){
  if(tween){const t=clamp((now-tween.start)/tween.duration),e=t*t*t*(t*(t*6-15)+10);
   progress=tween.progress+(tween.targetProgress-tween.progress)*e;
   for(const key of ['s','x','y'])current[key]=tween.from[key]+(tween.to[key]-tween.from[key])*e;
   if(t===1){tween=null;window.DriftWorkshopCameraMoving=false;const done=finished;finished=null;paint();done?.();}
  }
  paint();
 }
 window.SceneWorld.setFrame=(mode,layout)=>{setFrame(mode,layout);if(override)advance(performance.now());};
 function move(page,animated,done){
  const equipment=page==='equipment';
  if(!override)current=read();
  override=true;container.classList.add('wk-shared-camera');
  original.open(equipment?'home':page);
  // This renderer stays mounted during the camera movement. Retaining the
  // one-time entry flag would restart its full-stage fade when we release it.
  container.querySelector('#drift-front-root').classList.remove('front-enter');
  const menu=container.querySelector('.home-menu');if(equipment&&menu)menu.dataset.menuState='closed';
  window.DriftWorkshopCameraActive=equipment;window.DriftWorkshopCameraMoving=!!animated&&!reduced();
  const to=equipment?destination():front(page),targetProgress=equipment?1:0;
  finished=()=>{if(!equipment){override=false;if(menu&&page==='home')menu.dataset.menuState='open';container.classList.remove('wk-shared-camera');scenery.style.opacity='';light.style.opacity='';}done?.();};
  if(!animated||reduced()){progress=targetProgress;current=to;tween=null;paint();const callback=finished;finished=null;callback?.();return;}
  tween={start:performance.now(),duration:equipment?920:820,from:{...current},to,progress,targetProgress};paint();
 }
 return {enter(animated=true,done){move('equipment',animated,done);},leave(page,animated=true,done){move(page,animated,done);},
  refresh(){if(override&&!tween&&progress===1){current=destination();paint();}},
  get state(){return {progress,moving:!!tween,sharedCar:true,matrix:{...current},target:destination()};},
  dispose(){destroyed=true;tween=null;finished=null;window.DriftWorkshopCameraActive=window.DriftWorkshopCameraMoving=false;}
 };
}
