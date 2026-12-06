/* Actual Cocos race and first-win reward screenshots in an isolated browser save. */
module.exports=async function({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await hud('confirmTrack');
 await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await hud('skipTutorial');
 await waitGame('app.race.phase==="racing"');
 const grid=await query(`
  let seed=17;app.race.restart();app.race.configureOpponents(app.sim.vehicle,()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),true,app.progression.career.cars);app.applyVehicle();
  app.race.phase='racing';for(const r of app.race.racers)r.car.time=2;app.world.sync(app.race.racers,0,true);app.draw();
  return app.race.racers.map(r=>{const body=app.world.cars[r.id].getChildByName(r.id?'Chassis':'Player Body').getComponent('cc.MeshRenderer');
   const uv=Array.from(body.mesh.readAttribute(0,cc.gfx.AttributeName.ATTR_TEX_COORD));return {id:r.id,model:r.car.vehicle.id,paint:r.car.vehicle.paint,color:r.car.vehicle.color,uv,parts:body.node.children.length};});`);
 assert.equal(grid[0].model,'feiyan');assert.equal(new Set(grid.slice(1).map(r=>r.paint)).size,4);
 assert(grid.slice(1).every(r=>['jifeng','leiting'].includes(r.model)&&r.paint!=='lime'&&r.parts===4));
 assert.equal(new Set(grid.slice(1).map(r=>r.model)).size,2);
 // Allow the real camera and HUD one frame, then freeze the real starting grid for capture.
 await pause(100);await ev('cc.director.pause();true');await shot('random-enemy-grid');
 const wreck=await query(`const racer=app.race.racers[1],body=app.world.cars[1].getChildByName('Chassis'),parts=body.getComponentsInChildren('cc.MeshRenderer'),mesh=parts[0].mesh;app.vehicleModels.simple.eachPart(parts[0],p=>app.vehicleModels.setWrecked(p,true));const dark=parts.every(p=>p.getSharedMaterial(0)===app.vehicleModels.simple.wreckMaterial);app.vehicleModels.simple.eachPart(parts[0],p=>app.vehicleModels.setWrecked(p,false));return {dark,restored:parts.every(p=>p.getSharedMaterial(0)===app.vehicleModels.simple.material),sameMesh:parts[0].mesh===mesh};`);
 assert.deepEqual(wreck,{dark:true,restored:true,sameMesh:true});
 await ev('cc.director.resume();true');
 // Cross the production finish gate in first place to earn the real unlock queue.
 await query(`for(const r of app.race.racers){const d=app.track.length-3-r.id*8;r.car.restart(d,r.id%2?2.4:-2.4);r.car.completedLaps=app.race.laps-1;r.car.nextGate=0;r.car.time=60;const p=app.track.at(d);r.car.vx=p.tx*15;r.car.vz=p.tz*15;r.car.speed=15;}app.world.sync(app.race.racers,0,true);return true;`);
 await waitGame('app.resultFlow.active&&app.resultFlow.phase==="result"');
 await waitGame('app.resultFlow.phase==="reward"');await wait('document.querySelector("#drift-results [data-result-action=continue]")?.disabled===false');
 await click('#drift-results [data-result-action=continue]');await waitGame('app.resultFlow.phase==="unlock"');
 const captures=[],layout=[];
 for(let i=0;i<12&&await query('return !!app.progression.pendingUnlock;');i++){
  const item=await query('return app.resultState().unlock;');
  if(['gear:rifle','gear:capacity','gear:slick'].includes(item.id)){
   await wait('!!DriftRaceResults.state().renderer&&!DriftRaceResults.state().modelPending');await pause(450);
   const name='unlock-'+item.id.slice(5);await shot(name);captures.push(name+'.png');
   await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false});await pause(350);
   const box=await ev(`(()=>{const modal=document.querySelector('#drift-results .rr-modal').getBoundingClientRect(),art=document.querySelector('#drift-results .rr-unlock-art').getBoundingClientRect(),canvas=document.querySelector('#drift-results .rr-unlock-art .rr-model'),display=canvas.getBoundingClientRect();return {modal:modal.toJSON(),art:art.toJSON(),width:innerWidth,height:innerHeight,canvas:{w:canvas.width,h:canvas.height,display:display.toJSON()},viewport:DriftRaceResults.state().renderer.viewport,overflow:document.documentElement.scrollWidth>innerWidth};})()`);
   assert(!box.overflow&&box.modal.top>=0&&box.modal.bottom<=391&&box.modal.right<=845,JSON.stringify(box));
   assert(box.canvas.w>0&&box.canvas.h>0);
   const displayAspect=box.canvas.display.width/box.canvas.display.height;
   assert(Math.abs(box.canvas.w/box.canvas.h-displayAspect)<.01,'Canvas stretched: '+JSON.stringify(box));
   assert(Math.abs(box.viewport.aspect-displayAspect)<.01,'Projection aspect differs from display: '+JSON.stringify(box));
   layout.push({id:item.id,...box});await shot(name+'-mobile');
   await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(150);
  }
  await click('#drift-results [data-result-action=continue]');await pause(100);
 }
 assert.equal(captures.length,3);await waitGame('app.resultFlow.phase==="complete"');assert.deepEqual(failures,[]);
 fs.rmSync(path.join(out,'results-failure.json'),{force:true});
 fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),grid:grid.map(({uv,...r})=>r),wreck,captures,layout,failures},null,2));
 console.log('PASS actual random-color grid, higher-tier models, wheel parts, wreck restoration, physical finish, and unstretched weapon/nitro/tire unlocks at desktop and phone sizes.');
};
