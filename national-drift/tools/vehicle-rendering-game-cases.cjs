const assert=require('node:assert/strict');
module.exports=async function({ev,query,wait,waitGame,click,homePage,pause,shot,fs,path,out}){
 await homePage('home');await query('const p=app.progression;for(const track of ["harbor","quarry",...Array(48).fill("mountain")]){p.settle(p.nextRaceId(),1,80,track);while(p.pendingUnlock)p.acknowledgeUnlock();}for(const c of app.homeState().cars)p.purchaseCar(c.id,false);app.draw();return true;');
 const rows=[];
 for(const id of ['kart','quad','derby','feiyan','offroad','sprint','muscle','monster','truck','stock','jifeng','gale','leiting','formula']){
  const row=await query('app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();const body=app.world.cars[0].getChildByName("Player Body").getComponent("cc.MeshRenderer"),mounted=app.vehicleModels.simple.mounted.get(body);return {selected:app.sim.vehicle.id,mounted:mounted.id,mesh:body.mesh===app.vehicleModels.simple.meshes.get('+JSON.stringify(id+'-body-original')+'),parts:body.node.children.map(n=>({name:n.name,position:[n.position.x,n.position.y,n.position.z],active:n.activeInHierarchy,scale:[n.scale.x,n.scale.y,n.scale.z]})),meshVertices:body.mesh.readAttribute(0,cc.gfx.AttributeName.ATTR_POSITION).length/3};');
  assert.equal(row.selected,id);assert.equal(row.mounted,id);assert(row.mesh,id+' body cache');assert.equal(row.parts.length,4);rows.push(row);
  const gpu=await query('app.world.setVisible(true);const parts=app.world.cars[0].getComponentsInChildren("cc.MeshRenderer");const result=parts.filter(r=>r.enabledInHierarchy&&r.mesh).map(r=>({name:r.node.name,correct:r.model?.subModels[0]?.subMesh===r.mesh.renderingSubMeshes[0]}));app.world.setVisible(false);return result;');
  assert(gpu.every(r=>r.correct),id+' stale GPU mesh: '+JSON.stringify(gpu));
 }
 await query('app.progression.selectCar("kart");app.applyVehicle();app.draw();return true;');await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');await query('app.selectedTrack="harbor";app.runAction("confirmTrack");return true;');await waitGame('app.race.phase==="racing"');
 await ev('cc.director.pause();true');
 for(const id of ['kart','feiyan','leiting','formula']){
  const state=await query('app.progression.selectCar('+JSON.stringify(id)+');app.applyVehicle();for(const r of app.race.racers){r.car.restart(r.id?220+r.id*25:30,0);r.gun.level=0;}app.world.sync(app.race.racers,0,true);app.world.camera.getComponent("cc.Camera").orthoHeight=7;app.world.guns[0].enabled=false;app.world.bottles[0].enabled=false;return {id:app.sim.vehicle.id,mounted:app.vehicleModels.simple.mounted.get(app.world.cars[0].getChildByName("Player Body").getComponent("cc.MeshRenderer")).id};');
  assert.equal(state.id,id);assert.equal(state.mounted,id);await pause(300);await shot('vehicle-native-'+id);
 }
 fs.mkdirSync('output/release/vehicle-rendering',{recursive:true});fs.writeFileSync('output/release/vehicle-rendering/check.json',JSON.stringify(rows,null,2));console.log('PASS all 14 actual native body meshes and wheel nodes match selected models.');
};
module.exports.prepare=async()=>null;
