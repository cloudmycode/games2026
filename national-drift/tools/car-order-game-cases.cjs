const assert=require('node:assert/strict');
const order=['derby','feiyan','offroad','sprint','muscle','monster','truck','stock','jifeng','gale','leiting','formula','quad','kart'];
module.exports=async function(context){
 const {ev,query,wait,call,homePage,click,pause,shot,fs,path,out,fixture}=context;
 await homePage('home');
 const oldSave=await query('return {selected:app.progression.selectedCar,balance:app.progression.balance,owned:app.homeState().cars.filter(c=>c.owned).map(c=>c.id),library:app.progression.library,volumes:app.audio.volumes,muted:app.audio.muted};');
 assert.deepEqual({...oldSave,owned:oldSave.owned.slice().sort()},{...fixture.expected,owned:fixture.expected.owned.slice().sort()});assert.deepEqual(await ev('__carTrialStorageSnapshot()'),fixture.snapshot);
 assert.deepEqual(await query('return app.homeState().cars.map(c=>c.id);'),order);
 await query('for(const c of app.homeState().cars)app.progression.purchaseCar(c.id,false);app.draw();return true;');await click('[data-front-menu=garage]');await homePage('garage');
 assert.deepEqual(await ev('Array.from(document.querySelectorAll(".model-tile[data-front-car]"),e=>e.dataset.frontCar)'),order);await shot('standard-cars-first');
 const meshes=[];for(const id of order){const parts=await query('app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();app.world.setVisible(true);const result=app.world.cars[0].getComponentsInChildren("cc.MeshRenderer").filter(r=>r.enabledInHierarchy&&r.mesh).map(r=>({name:r.node.name,correct:r.model?.subModels[0]?.subMesh===r.mesh.renderingSubMeshes[0]}));app.world.setVisible(false);return result;');assert(parts.every(p=>p.correct),id);meshes.push({id,parts:parts.length});}
 await ev('(()=>{const strip=document.querySelector(".model-strip");strip.scrollLeft=strip.scrollWidth;})()');await pause(250);await shot('quad-and-kart-last');
 const ammunition=[];for(const [id,capacity]of Object.entries({smg:40,rifle:40,rifleB:45,lmg:60,hmg:40,minigun:60})){const gun=await query('const p=app.progression;if(!p.library.owned['+JSON.stringify(id)+'])p.purchaseGear('+JSON.stringify(id)+');p.equipGear('+JSON.stringify(id)+');app.applyVehicle();return {family:app.race.racers[0].gun.family,capacity:app.race.racers[0].gun.capacity,ammo:app.race.racers[0].gun.ammo};');assert.equal(gun.family,id);assert.equal(gun.capacity,capacity);assert.equal(gun.ammo,capacity);ammunition.push(gun);}
 // Reset only the progress key in this disposable test profile, then exercise a fresh standard-car start.
 await ev('localStorage.removeItem("national-drift/harbor-progress-v1");true');await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await require('./first-win-game-cases.cjs')(context);
 const firstWin=JSON.parse(fs.readFileSync(path.join(out,'check.json'))),proof={url:context.url,checkedAt:new Date().toISOString(),order,starter:'derby',priorSaveByteIdentical:true,priorSave:oldSave,allFourteenGpuMeshes:meshes,ammunition,firstWin,failures:context.failures};fs.writeFileSync(path.join(out,'check.json'),JSON.stringify(proof,null,2));console.log('PASS collection order, reduced automatic ammunition, existing save and new derby first-win progression.');
};
module.exports.prepare=require('./car-trial-game-cases.cjs').prepare;
