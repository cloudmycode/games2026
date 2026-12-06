module.exports=async function({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 const ids=['kart','quad','derby','feiyan','offroad','sprint','muscle','monster','truck','stock','jifeng','gale','leiting','formula'];
 const source=await query('const m=app.homeModels();return Object.entries(m.cars).map(([id,c])=>({id,source:c.source,vertices:c.positions.length/3,uvs:c.uvs.length/2,atlas:c.texture.startsWith("data:image/png;base64,")}));');
 assert.deepEqual(source.map(c=>c.id),ids);assert(source.every(c=>c.vertices===c.uvs&&c.atlas&&!/MotorBike|DirtBike/.test(c.source)));
 const initial=await query('return app.homeState();');assert.equal(initial.selected,'kart');assert.equal(initial.cars.filter(c=>c.owned).length,1);
 await shot('home-kart');await click('[data-front-menu=garage]');await homePage('garage');assert.equal(await ev('document.querySelector(".collection-count").textContent'),'1/14');assert.equal(await ev('document.querySelectorAll(".model-tile.locked").length'),13);
 const badge=await ev('(()=>{const c=document.querySelector(".model-tile.previewed"),g=c.querySelector(".tile-grade"),o=c.querySelector(".tile-ownership"),a=g.getBoundingClientRect(),b=o.getBoundingClientRect();return {grade:g.textContent,separate:a.right<b.left};})()');assert.equal(badge.grade,'C');assert(badge.separate);
 await query('app.previewVehicle("formula");app.draw();return true;');await pause(300);assert((await ev('document.querySelector(".vehicle-heading p").textContent')).includes('13'));await shot('garage-locked-f1');
 await click('.showroom-back');await homePage('home');
 async function start(track){await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');await query('app.selectedTrack='+JSON.stringify(track)+';app.runAction("confirmTrack");return true;');await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');if(await query('return app.tutorial.stage==="welcome";'))await query('app.runAction("skipTutorial",false);return true;');await waitGame('app.race.phase==="racing"');}
 async function drive(){await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(1600);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});assert(await query('return app.sim.speed>0;'));}
 await start('harbor');await drive();await shot('harbor-kart-race');
 const scenery=await query('return {track:app.track.id,art:app.world.harborArt,names:app.world.world.getChildByName("Expanded course scenery").children.map(n=>n.name)};');assert.equal(scenery.art,null);assert(scenery.names.some(n=>n.includes('woodland pond')));
 await query('for(const r of app.race.racers){const d=app.track.length-3-r.id*8;r.car.restart(d,r.id%2?2.4:-2.4);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=60;const p=app.track.at(d);r.car.vx=p.tx*15;r.car.vz=p.tz*15;r.car.speed=15;}app.world.sync(app.race.racers,0,true);return true;');
 await waitGame('app.resultFlow.active&&app.resultFlow.phase==="result"');await wait('!!DriftRaceResults.state().renderer&&!DriftRaceResults.state().modelPending');assert.equal(await ev('DriftRaceResults.state().modelError'),'');await shot('harbor-kart-results');
 await waitGame('app.resultFlow.phase==="reward"');await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');
 const first=await query('return {wins:app.progression.career.vehicleWins,cars:app.progression.career.cars,unlocks:app.progression.career.pending};');assert.equal(first.wins,1);assert.deepEqual(first.cars,['kart','quad']);assert(first.unlocks.includes('car:quad'));
 await click('#drift-results [data-result-action=continue]');const unlocks=[];
 for(let i=0;i<20&&await query('return !!app.progression.pendingUnlock;');i++){
  const item=await query('return app.progression.pendingUnlock;');unlocks.push(item.id);await pause(220);
  if(item.kind==='car'){await wait('!!DriftRaceResults.state().renderer&&!DriftRaceResults.state().modelPending');assert.equal(await ev('DriftRaceResults.state().modelError'),'');await shot('first-car-unlock');}
  await click('#drift-results [data-result-action=continue]');
 }
 await waitGame('app.resultFlow.phase==="complete"');await click('#drift-results [data-result-action=garage]');await homePage('garage');await click('.showroom-back');await homePage('home');assert(unlocks.includes('car:quad'));assert.equal(await ev('DriftRaceResults.state().renderer'),null);
 if(!process.argv.includes('--smoke')){
  await query('const p=app.progression;for(const track of ["quarry",...Array(40).fill("mountain")]){p.settle(p.nextRaceId(),1,90,track);while(p.pendingUnlock)p.acknowledgeUnlock();}for(const id of ["rifle","sport","steel"]){p.purchaseGear(id);p.equipGear(id);}app.applyVehicle();app.draw();return true;');
  await click('[data-front-menu=garage]');await homePage('garage');const native=[];
  for(const id of ids){
   await query('app.previewVehicle('+JSON.stringify(id)+');app.draw();return true;');await pause(200);
   if(id!=='kart'){const before=await query('return app.progression.balance;');await click('[data-front-buy='+id+']');assert(await query('return app.progression.ownsCar('+JSON.stringify(id)+');'));assert.equal(await query('return app.progression.selectedCar;'),id);assert((await query('return app.progression.balance;'))<before);}
   await pause(350);await shot('garage-'+id);
   const data=await query('app.applyVehicle();app.world.sync(app.race.racers,0,true);const body=app.world.cars[0].getChildByName("Player Body"),renderer=body.getComponent("cc.MeshRenderer");app.vehicleModels.simple.animate(renderer,10,.5,.05);const wheels=body.children.filter(n=>n.name.startsWith("Simple Racer "));const gun=app.world.cars[0].getChildByName("Roof Machine Gun");return {id:app.sim.vehicle.id,wheels:wheels.map(n=>({name:n.name,rotation:[n.eulerAngles.x,n.eulerAngles.y,n.eulerAngles.z]})),atlas:app.vehicleModels.simple.material.getProperty("mainTexture").width,gun:[gun.position.x,gun.position.y,gun.position.z]};');
   assert.equal(data.id,id);assert.equal(data.wheels.length,4);assert.equal(data.atlas,1024);assert(data.wheels.some(w=>Math.abs(w.rotation[1])>1));assert(data.wheels.every(w=>w.rotation.every(Number.isFinite)));assert(data.gun.every(Number.isFinite));native.push(data);
  }
  assert.equal(await ev('document.querySelector(".collection-count").textContent'),'14/14');
  await click('.showroom-back');await homePage('home');const tracks=['harbor'];
  for(const [track,id]of [['quarry','monster'],['mountain','formula']]){
   await query('app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();app.draw();return true;');await start(track);await drive();await shot(track+'-'+id+'-race');assert.equal(await query('return app.track.id;'),track);tracks.push(track);
   await query('app.runAction("exitRace");app.runAction("confirmExit");return true;');await homePage('garage');await click('.showroom-back');await homePage('home');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await click('[data-front-menu=garage]');await homePage('garage');await pause(400);await shot('garage-phone-f1');
  const tile=await ev('(()=>{const t=document.querySelector(".model-tile.previewed").getBoundingClientRect(),s=document.querySelector(".model-strip").getBoundingClientRect();return {inside:t.left>=s.left-2&&t.right<=s.right+2,grade:document.querySelector(".model-tile.previewed .tile-grade").textContent};})()');assert(tile.inside);assert.equal(tile.grade,'SSS');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator,"language",{configurable:true,get:()=>"en-US"});Object.defineProperty(navigator,"languages",{configurable:true,get:()=>["en-US"]});'});
  const beforeReload=await query('return {car:app.progression.selectedCar,balance:app.progression.balance};');await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
  const reloaded=await query('return {car:app.progression.selectedCar,balance:app.progression.balance,owned:app.homeState().cars.filter(c=>c.owned).length};');assert.equal(reloaded.car,beforeReload.car);assert.equal(reloaded.balance,beforeReload.balance);assert.equal(reloaded.owned,14);assert.equal(await ev('document.querySelector(".home-menu .menu-label").textContent'),'START GAME');await shot('home-phone-en');
  await click('[data-front-menu=garage]');await homePage('garage');await shot('garage-phone-en');
  assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'integration-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),source,initial:{selected:initial.selected,owned:1,total:14},firstUnlockAfterActualFinish:first,unlocks,native,tracks,phone:[844,390],reloaded,allFourteenBoughtViaUi:true,originalScenery:true,failures},null,2));
 }else{assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'smoke-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),source,firstUnlockAfterActualFinish:first,unlocks,actualDriving:true,actualPhysicsFinish:true,originalScenery:true,failures},null,2));}
 fs.rmSync(path.join(out,'failure.json'),{force:true});
 console.log('PASS 14 source models, ascending grades, '+(process.argv.includes('--smoke')?'fresh starter, real driving/finish and next-car unlock':'all UI purchases, independent wheels, three original maps, phone and saved English reload'));
};
