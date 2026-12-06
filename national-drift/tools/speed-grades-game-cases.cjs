const assert=require('node:assert/strict');
module.exports=async function({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures,fixture}){
 await homePage('home');
 const saved=await query('return {selected:app.progression.selectedCar,balance:app.progression.balance,owned:app.homeState().cars.filter(c=>c.owned).map(c=>c.id),library:app.progression.library,volumes:app.audio.volumes,muted:app.audio.muted};');
 assert.deepEqual(saved,fixture.expected);assert.deepEqual(await ev('__carTrialStorageSnapshot()'),fixture.snapshot);
 assert.equal(await ev('typeof DriftCarTrial'),'undefined');
 const noShadow=()=>query('return app.world.cars.every(c=>!c.getChildByName("Car shadow")&&c.getComponentsInChildren("cc.MeshRenderer").every(r=>r.shadowCastingMode===0));');
 assert(await noShadow());
 const source=await query('return app.homeState().cars.map(c=>({id:c.id,grade:c.grade,metrics:c.metrics}));');assert.equal(source.length,14);
 // Expand only this disposable fixture through the real progression APIs.
 await query('for(const c of app.homeState().cars)app.progression.purchaseCar(c.id,false);app.draw();return true;');
 const meshRefresh=[];
 for(const {id} of source){const gpu=await query('app.world.setVisible(false);app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();app.world.setVisible(true);const parts=app.world.cars[0].getComponentsInChildren("cc.MeshRenderer");const result=parts.filter(r=>r.enabledInHierarchy&&r.mesh).map(r=>({name:r.node.name,correct:r.model?.subModels[0]?.subMesh===r.mesh.renderingSubMeshes[0]}));app.world.setVisible(false);return result;');assert(gpu.every(r=>r.correct),id+' stale GPU geometry: '+JSON.stringify(gpu));meshRefresh.push({id,parts:gpu.length});}
 const tracks=[];for(const track of ['harbor','quarry','mountain']){await query('app.switchTrack('+JSON.stringify(track)+');app.applyVehicle();app.world.sync(app.race.racers,0,true);return true;');assert(await noShadow());tracks.push(track);}
 await query('app.switchTrack("harbor");app.applyVehicle();app.draw();return true;');
 await click('[data-front-menu=garage]');await homePage('garage');await shot('garage-speed-grades');
 await click('.showroom-back');await homePage('home');
 const driving=[];
 for(const id of ['kart','formula']){
  await query('app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();app.draw();return true;');
  await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');await query('app.selectedTrack="harbor";app.runAction("confirmTrack");return true;');await waitGame('app.race.phase==="racing"');
  // Isolate startup from opponent weapons, keeping the regular keyboard and frame loop.
  const time=await query('app.sim.restart(20,0);for(const r of app.race.racers){r.gun.level=0;if(r.id)r.car.restart(200+r.id*20,0);}return app.sim.time;');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await waitGame('app.sim.time>='+JSON.stringify(time+2));await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
  const d=await query('return {id:app.sim.vehicle.id,speed:app.sim.speed*3.6,top:app.sim.vehicle.topSpeed*3.6,time:app.sim.time};');assert(d.speed>10);driving.push(d);assert(await noShadow());await shot('race-'+id+'-no-shadow');
  await ev('cc.director.pause();true');await query('app.world.camera.getComponent("cc.Camera").orthoHeight=8;return true;');await pause(200);await shot('race-'+id+'-model-detail');await query('app.world.camera.getComponent("cc.Camera").orthoHeight=21;return true;');await ev('cc.director.resume();true');
  if(id==='kart'){await query('app.runAction("exitRace");app.runAction("confirmExit");return true;');await homePage('garage');await click('.showroom-back');await homePage('home');}
 }
 assert(driving[1].speed>driving[0].speed*1.6,JSON.stringify(driving));
 const before=await query('return app.progression.balance;');
 await query('for(const r of app.race.racers){const d=app.track.length-3-r.id*8;r.car.restart(d,r.id%2?2.4:-2.4);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=60;const p=app.track.at(d);r.car.vx=p.tx*15;r.car.vz=p.tz*15;r.car.speed=15;}app.world.sync(app.race.racers,0,true);return true;');
 await waitGame('app.resultFlow.phase==="reward"');assert((await query('return app.progression.balance;'))>before);await shot('formula-reward');
 await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');assert.equal(await query('return app.progression.selectedCar;'),'formula');assert(await noShadow());
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(500);await shot('phone-home');
 assert.deepEqual(failures,[]);fs.rmSync(path.join(out,'failure.json'),{force:true});
 const proof={url,checkedAt:new Date().toISOString(),oldSaveByteIdentical:true,oldSave:saved,source,meshRefresh,tracks,carShadowNodesAbsent:true,formalProjectionDisabled:true,driving,actualFinishAndReward:true,reloadPreserved:true,phone:[844,390],failures};fs.writeFileSync(path.join(out,'check.json'),JSON.stringify(proof,null,2));console.log('PASS speed grades: old save byte-identical, all 14 GPU meshes refreshed, all maps without car shadows, real keyboard acceleration, finish/reward and reload');
};
module.exports.prepare=require('./car-trial-game-cases.cjs').prepare;
