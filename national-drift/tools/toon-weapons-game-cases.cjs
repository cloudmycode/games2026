module.exports=async function({call,ev,query,wait,waitGame,click,pause,shot,homePage,out,failures,url,fs,path}){
 const press=async selector=>{await wait('!document.querySelector(\"#checker\")?.classList.contains(\"running\")');await ev('document.querySelector('+JSON.stringify(selector)+').click();true');};
 const assert=require('node:assert/strict'),families=['rifle','shotgun','grenade'],sources={rifle:'weapon_assault_rifle_A',shotgun:'weapon_shotgun',grenade:'weapon_grenade_launcher'},geometry=[];
 await waitGame('app.vehicleModels.weaponModels.ready');
 await query('const p=app.progression;for(const track of ["harbor","quarry","mountain"])for(let i=0;i<8;i++)p.settle(p.nextRaceId(),1,70+i,track);while(p.pendingUnlock)p.acknowledgeUnlock();for(const id of ["jifeng","leiting","gale"])p.purchaseCar(id,false);for(const id of ["rifle","shotgun","grenade"])p.purchaseGear(id);p.equipGear("rifle");app.applyVehicle();app.draw();return true;');
 await press('[data-front-menu=equipment]');await homePage('equipment');await press('[data-slot=weapon]');
 for(let familyIndex=0;familyIndex<families.length;familyIndex++){
  const family=families[familyIndex];await press('.wk-pick[data-index="'+familyIndex+'"]');
  for(let level=1;level<=3;level++){
   const state=await query('const p=app.progression;while(p.library.owned['+JSON.stringify(family)+']<'+level+')if(p.upgradeGear('+JSON.stringify(family)+')!=="bought")throw Error("Upgrade failed");p.equipGear('+JSON.stringify(family)+');app.applyVehicle();app.draw();const gun=app.world.guns[0],mesh=gun.mesh,home=app.homeModels(),exported=home.attachments[p.selectedCar].find(m=>m.source?.startsWith("weapon_"));return {family:p.weaponFamily,level:p.loadout.weapon,positions:Array.from(mesh.readAttribute(0,"a_position")),uvCount:mesh.readAttribute(0,"a_texCoord").length,home:exported,atlas:gun.getSharedMaterial(0).getProperty("mainTexture").width};');
   assert.equal(state.family,family);assert.equal(state.level,level);assert.equal(state.home.source,sources[family]);assert.equal(state.atlas,1024);assert.equal(state.uvCount,state.positions.length/3*2);
   const assets=await ev('getDriftGearAssets().then(a=>({positions:a.weaponMounts['+JSON.stringify(family)+']['+level+'].p,atlas:a.weaponAtlas,inspection:a.weaponInspections['+JSON.stringify(family)+']['+level+'].i.length/3}))');
   assert.equal(state.home.texture,assets.atlas);assert.equal(state.positions.length,assets.positions.length);assert(state.positions.every((v,i)=>Math.abs(v-assets.positions[i])<.000002));
   assert(state.home.uvs.length>0);await wait('!!DriftFrontEnd.workshop.state().renderer');await pause(1500);await shot('equipment-'+family+'-'+level);
   geometry.push({family,level,source:state.home.source,triangles:state.home.indices.length/3,inspectionTriangles:assets.inspection,uvVertices:state.uvCount/2});
  }
 }
 await press('.wk-back');await homePage('home');await press('[data-front-menu=garage]');await homePage('garage');await pause(500);await shot('garage-grenade');
 const roofs=[];
 for(const id of ['feiyan','jifeng','leiting','gale']){
  const data=await query('app.progression.selectCar('+JSON.stringify(id)+');app.previewCar='+JSON.stringify(id)+';app.applyVehicle();app.world.sync(app.race.racers,0,true);app.draw();const gun=app.world.guns[0],height=gun.node.position.y,home=app.homeModels().attachments['+JSON.stringify(id)+'].find(m=>m.source?.startsWith("weapon_"));return {id:app.sim.vehicle.id,height,minY:Math.min(...home.positions.filter((_,i)=>i%3===1)),texture:gun.getSharedMaterial(0)===app.vehicleModels.weaponModels.material};');
  assert.equal(data.id,id);assert(data.texture);roofs.push(data);
 }
 const wreck=await query('const gun=app.world.guns[0];app.sim.health=0;app.world.sync(app.race.racers,0,true);const dark=gun.getSharedMaterial(0)===app.vehicleModels.weaponModels.wreckMaterial;app.sim.health=app.sim.maxHealth;app.world.sync(app.race.racers,0,true);return {dark,restored:gun.getSharedMaterial(0)===app.vehicleModels.weaponModels.material};');assert.deepEqual(wreck,{dark:true,restored:true});
 await query('app.progression.selectCar("feiyan");app.previewCar="feiyan";app.progression.equipGear("rifle");app.applyVehicle();app.draw();return true;');await press('.showroom-back');await homePage('home');await pause(300);await shot('home-rifle');
 await press('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');await query('app.selectedTrack="harbor";app.runAction("confirmTrack");return true;');await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await query('app.runAction("skipTutorial",false);return true;');await waitGame('app.race.phase==="racing"');await pause(1600);
 const fire=[];
 for(const family of families){
  const data=await query('app.progression.equipGear('+JSON.stringify(family)+');app.applyVehicle();for(const r of app.race.racers)r.car.restart(26+r.id*8,r.id%2?2.4:-2.4);app.world.sync(app.race.racers,0,true);const racer=app.race.racers[0];racer.gun.cooldown=racer.gun.heat=0;racer.gun.overheated=false;const success=app.race.weapons.fire(racer);app.world.sync(app.race.racers,0,true);app.world.updateEffects(.001,false);return {family:racer.gun.family,success,bullets:app.race.weapons.bullets.map(b=>({kind:b.kind,height:b.height})),gunY:app.world.guns[0].node.position.y};');
  assert(data.success);assert(data.bullets.length>0);assert(data.bullets.every(b=>b.kind===family));fire.push(data);await ev('cc.director.pause();true');await pause(60);await shot('race-'+family);await ev('cc.director.resume();true');
 }
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(700);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});assert(await query('return app.sim.speed>0;'));
 await query('app.runAction("exitRace");app.runAction("confirmExit");return true;');await homePage('garage');await press('.showroom-back');await homePage('home');
 await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');
 const persisted=await query('return {family:app.progression.weaponFamily,owned:app.progression.library.owned,ready:app.vehicleModels.weaponModels.ready};');assert.equal(persisted.family,'grenade');for(const family of families)assert.equal(persisted.owned[family],3);assert(persisted.ready);
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await press('[data-front-menu=equipment]');await homePage('equipment');await press('[data-slot=weapon]');await press('.wk-pick[data-index="2"]');await pause(1500);await shot('equipment-mobile-grenade');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await query('cc.director.pause();app.front.hide();app.hud.canvasNode.active=false;app.world.setVisible(false);return true;');
 for(const family of families){const data=await query('const size=cc.view.getVisibleSize();app.showroom.show(app.sim.vehicle,{tires:0,armor:0,weapon:1},'+JSON.stringify(family)+',true);app.showroom.layout({x:0,y:0,w:size.width,h:size.height},size.width,size.height);const node=app.showroom.inspectionModels.get('+JSON.stringify(family+'1')+'),renderer=node.getComponent("cc.MeshRenderer");return {uvCount:renderer.mesh.readAttribute(0,"a_texCoord").length,atlas:renderer.getSharedMaterial(0).getProperty("mainTexture").width};');assert(data.uvCount>0);assert.equal(data.atlas,1024);await pause(180);await shot('native-inspection-'+family);}
 assert.deepEqual(failures,[]);fs.rmSync(path.join(out,'failure.json'),{force:true});fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({url,geometry,roofs,wreck,fire,persisted,actualDriving:true,sharedNativeAndWebMeshes:true,sharedTexture:true,mobileEquipment:true,failures},null,2));console.log('PASS actual Cocos: nine weapon upgrades, browser/native mesh and atlas parity, four roofs, wreck/restore, three live firing families, driving, saved equipment reload, mobile equipment');
};
