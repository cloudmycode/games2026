/* Whole-circuit native rendering, road clearance, two physical laps, mobile layout and scene lifetime. */
module.exports=async function({call,ev,query,wait,waitGame,click,pause,failures,url}){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
 const out=path.resolve('output/simple-racer-harbor');fs.mkdirSync(out,{recursive:true});
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await wait('!document.querySelector("#checker")?.classList.contains("running")');
 await query('app.selectedTrack="harbor";app.runAction("confirmTrack");return true;');
 await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await query('app.runAction("skipTutorial",false);return true;');await waitGame('app.race.phase==="racing"');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(1600);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 const keyboardSpeed=await query('return app.sim.speed;');assert(keyboardSpeed>0);
 const art=await query('return app.world.harborArt;');assert.equal(art.version,2);assert(art.length>369&&art.length<371);assert.equal(art.districts.length,6);
 for(const district of art.districts)assert(art.props.filter(p=>p.district===district.id).length>=10,district.name);
 assert(art.props.length>200);assert(art.props.every(p=>p.clearance>=.48));assert(art.landmarks.length>35);assert(art.landmarks.some(p=>p.name==='货柜运输船'));assert(art.landmarks.some(p=>p.name==='临海灯塔'));
 const meshes=await query(`
 const root=app.world.world.getChildByName('Simple Racer Harbor Circuit');if(!root)throw Error('Missing full circuit');
 const report=[];
 for(const node of root.children){const renderer=node.components.find(c=>c.mesh),mesh=renderer.mesh,p=mesh.readAttribute(0,'a_position'),indices=mesh.readIndices(0);if(!p||Array.from(p).some(v=>!Number.isFinite(v)))throw Error('Invalid positions '+node.name);
  if(p.length/3>=65535||Array.from(indices).some(i=>i>=p.length/3))throw Error('Invalid mobile mesh '+node.name);
  if(node.name.includes('atlas batch')){for(let i=0;i<p.length;i+=3){if(p[i+1]>1.1)continue;const q=app.track.project(p[i],p[i+2]);if(Math.abs(q.lateral)<app.track.halfWidth+.28)throw Error('Prop enters racing lane '+node.name+' '+p.slice(i,i+3));}}
  report.push({name:node.name,vertices:p.length/3,triangles:indices.length/3});
 }
 if(app.world.world.getChildByName('Expanded course scenery'))throw Error('Legacy harbor scenery remains');
 const road=app.world.world.getChildByName('Track surface #425563').components.find(c=>c.mesh).mesh.readAttribute(0,'a_position');
 for(let i=0;i<80;i++){const q=app.track.at(app.track.length*i/80);let nearest=Infinity;for(let v=0;v<road.length;v+=6)nearest=Math.min(nearest,Math.hypot(q.x-(road[v]+road[v+3])*.5,q.z-(road[v+2]+road[v+5])*.5));if(nearest>1.0)throw Error('Asphalt gap at '+i);}
 return report;`);
 // All six representative views use the real follow camera and production HUD.
 await query('app.enabled=false;app.clearControls();app.race.phase="racing";app.raceStartDelay=null;app.world.resetEffects();return true;');
 const views=[['01-paddock',.08],['02-cargo-quay',.33],['03-freight-warehouses',.47],['04-breakwater',.66],['05-marina-return',.82],['06-spectator-return',.95]];
 for(const [name,fraction]of views){await query('for(const r of app.race.racers){r.car.restart(app.track.length*'+fraction+'+r.id*4,r.id%2?2.4:-2.4);r.car.time=12.4;}app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(240);await shot(name);}
 for(const [name,kind]of [['07-mud-warning','mud'],['08-spikes-warning','spikes']]){
  await query('const h=app.track.hazards.find(h=>h.kind==="'+kind+'");for(const r of app.race.racers){r.car.restart((h.start+h.end)/2+r.id*4,0);r.car.time=15;}app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(240);await shot(name);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await query('for(const r of app.race.racers){r.car.restart(app.track.length*.33+r.id*4,r.id%2?2.4:-2.4);r.car.time=15;}app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(400);await shot('09-phone-quay');
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await pause(200);
 await query('app.hud.canvasNode.active=false;const c=app.world.camera.components.find(c=>c.orthoHeight!==undefined);c.orthoHeight=91;c.far=600;app.world.cameraBase.set(14,190,125);app.world.cameraAim.set(14,0,-1);app.world.clearScreenShake();return true;');await pause(300);await shot('10-full-harbor-overview');
 const details=[['11-quay-cranes',{height:27,eye:[137,41,52],aim:[106,1,-5]}],['12-inner-marina',{height:20,eye:[-1,30,32],aim:[-27,0,-2]}]];
 for(const [name,p]of details){await query('const c=app.world.camera.components.find(c=>c.orthoHeight!==undefined);c.orthoHeight='+p.height+';app.world.cameraBase.set('+p.eye.join(',')+');app.world.cameraAim.set('+p.aim.join(',')+');app.world.clearScreenShake();return true;');await pause(250);await shot(name);}
 // Exercise a complete race with physical steering/throttle inputs, without teleporting through gates.
 const physicalRace=await query(`
 app.race.restart();app.applyVehicle();app.race.start();const race=app.race,car=app.sim,track=app.track,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),visited=new Set();
 for(let n=0;n<60*180&&race.phase!=='finished';n++){
  const at=track.at(car.trackDistance),future=track.at(car.trackDistance+8+car.speed*.55),bend=Math.acos(clamp(at.tx*future.tx+at.tz*future.tz,-1,1));let lane=0;
  for(const h of track.hazards){const gap=(h.start-car.trackDistance+track.length)%track.length;if((gap<23||car.trackDistance>=h.start&&car.trackDistance<=h.end+2)&&lane>h.inside-1.2&&lane<h.outside+1.2){const choices=[-3.5,0,3.5].filter(l=>l<h.inside-1.2||l>h.outside+1.2);if(choices.length)lane=choices[0];}}
  const ahead=track.at(car.trackDistance+Math.max(5,car.speed*.49)),heading=Math.atan2(ahead.x-ahead.tz*lane-car.x,car.z-ahead.z-ahead.tx*lane),turn=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading));
  const pace=car.vehicle.topSpeed+car.speedModifier-4.8*clamp(bend/1.35,0,1),brake=car.speed>pace+1||car.speed>13.7&&Math.abs(turn)>.50;
  race.step(1/60,{steer:clamp(turn*1.85,-1,1),throttle:!brake&&car.speed<pace,brake});
  for(const zone of app.world.harborArt.districts)if(car.trackDistance>=zone.start&&car.trackDistance<zone.end)visited.add(zone.id);
 }
 app.world.sync(race.racers,0,true);return {finished:car.finished,laps:car.completedLaps,seconds:car.time,health:car.health,visited:[...visited]};`);
 assert(physicalRace.finished,JSON.stringify(physicalRace));assert.equal(physicalRace.laps,2);assert.equal(physicalRace.visited.length,6);
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await query('app.world.camera.components.find(c=>c.orthoHeight!==undefined).orthoHeight=21;app.hud.canvasNode.active=true;app.enabled=true;app.world.sync(app.race.racers,0,true);app.finish();app.draw();return true;');
 await waitGame('app.resultFlow.active');await wait('!!DriftRaceResults.state().renderer');await pause(600);await shot('13-full-race-results');
 const cycles=[];for(const id of ['quarry','harbor','mountain','harbor']){cycles.push(await query('app.switchTrack("'+id+'");app.raceStartDelay=null;app.world.sync(app.race.racers,0,true);app.draw();return {id:app.track.id,meshes:app.world.meshes.length,materials:app.world.materials.size};'));await pause(160);}
 assert.deepEqual(cycles[1],cycles[3]);assert.deepEqual(failures,[]);
 const result={url,checkedAt:new Date().toISOString(),keyboardSpeed,art,meshes,physicalRace,phone:[844,390],cycles,failures};fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({result:'PASS',districts:art.districts.length,props:art.props.length,landmarks:art.landmarks.length,meshes:meshes.length,physicalRace,out}));
};
