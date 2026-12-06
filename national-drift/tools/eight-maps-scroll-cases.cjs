/* Exercise the actual Cocos hit areas with browser touch, mouse, wheel and keys. */
const assert=require('node:assert/strict');
module.exports=async function(c){
 const {ev,query,wait,waitGame,call,click,hud,homePage,pause,shot}=c;
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');
 const initial=await query('return {selected:app.selectedTrack,offset:app.hud.trackScrollOffset,max:app.hud.trackScrollMax,pagination:[...app.hud.actions.keys()].some(k=>k==="tracksNext"||k==="tracksPrevious")};');assert(!initial.pagination);
 const saved=await ev('localStorage.getItem("national-drift/harbor-progress-v1")');
 const strip=()=>query('const b=app.hud.trackStrip,r=document.querySelector("#GameCanvas").getBoundingClientRect();return {x:r.x+(b.x+b.w*.75)/app.hud.width*r.width,y:r.y+(1-(b.y+b.h*.5)/app.hud.height)*r.height,w:b.w/app.hud.width*r.width};');
 async function touch(from,to,cancel=false){
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});
  for(let n=1;n<=12;n++){await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*n/12,y:from.y+(to.y-from.y)*n/12,id:1}]});await pause(12);}
  await call('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await pause(100);
 }
 const p=await strip();await touch({x:p.x,y:p.y},{x:p.x-p.w*.55,y:p.y});
 const dragged=await query('return {selected:app.selectedTrack,offset:app.hud.trackScrollOffset,achievement:app.achievementTrack,open:app.tracksOpen};');assert(dragged.offset>initial.offset);assert.equal(dragged.selected,initial.selected);assert(dragged.open&&!dragged.achievement);
 await touch({x:p.x,y:p.y},{x:p.x-p.w*.2,y:p.y},true);assert(await query('return !app.trackTouch&&!app.actionTouch&&app.tracksOpen;'));
 // Repeated natural swipes reach both ends and leave selection untouched.
 for(let n=0;n<9;n++)await touch({x:p.x,y:p.y},{x:p.x-p.w*.65,y:p.y});
 assert(await query('return app.hud.trackScrollOffset===app.hud.trackScrollMax;'));
 await hud('trackTwilight');assert.equal(await query('return app.selectedTrack;'),'twilight');assert(await query('return app.tracksOpen&&!app.progression.trackUnlocked("twilight")&&!app.hud.actions.has("confirmTrack");'));
 await waitGame('app.hud.trackBackdrop.frames.has("twilight")');await pause(400);await shot('scroll-phone-locked-end');
 await hud('achievementsTwilight');await waitGame('app.achievementTrack==="twilight"');await hud('closeAchievements');await waitGame('!app.achievementTrack&&app.tracksOpen');
 for(let n=0;n<9;n++)await touch({x:p.x-p.w*.55,y:p.y},{x:p.x+p.w*.05,y:p.y});
 assert.equal(await query('return app.hud.trackScrollOffset;'),0);assert.equal(await ev('localStorage.getItem("national-drift/harbor-progress-v1")'),saved,'Browsing must not mutate progress');
 await shot('scroll-phone-first');
 // Desktop mouse dragging uses the engine\'s normal mouse-to-touch input path.
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(300);
 await query('app.hud.scrollTracks(0);app.draw();return true;');const m=await strip();
 await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:m.x,y:m.y});
 for(let n=1;n<=12;n++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:m.x-m.w*.5*n/12,y:m.y});await pause(12);}
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:m.x-m.w*.5,y:m.y});await pause(100);assert((await query('return app.hud.trackScrollOffset;'))>0);
 await query('app.hud.scrollTracks(0);app.draw();return true;');await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:m.x,y:m.y,deltaY:240,deltaX:0});await pause(150);assert((await query('return app.hud.trackScrollOffset;'))>0);
 await shot('scroll-desktop-middle');
 const press=async(key,code,num)=>{await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:num});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:num});await pause(50);};
 await press('ArrowLeft','ArrowLeft',37);assert.equal(await query('return app.selectedTrack;'),'snow');await press('ArrowRight','ArrowRight',39);assert.equal(await query('return app.selectedTrack;'),'twilight');
 await press('Enter','Enter',13);assert(await query('return app.tracksOpen&&app.race.phase==="ready";'));
 assert.equal(await ev('localStorage.getItem("national-drift/harbor-progress-v1")'),saved);
 await hud('closeTracks');await homePage('home');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(200);
 return {touchDrag:true,touchCancel:true,noAccidentalSelection:true,clampedBothEnds:true,mouseDrag:true,mouseWheel:true,keyboardArrows:true,lockedStageCannotStart:true,achievementOpenAndReturn:true,browsingSaveByteIdentical:true,paginationButtonsAbsent:true};
};
