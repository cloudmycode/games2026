module.exports=async function({ev,query,wait,waitGame,click,hud,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false});
 await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await pause(350);
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');await hud('confirmTrack');
 await waitGame('app.tutorial.stage==="welcome"||app.race.phase==="countdown"||app.race.phase==="racing"');
 if(await query('return app.tutorial.stage==="welcome";'))await hud('skipTutorial');await waitGame('app.race.phase==="racing"');
 await ev('cc.director.pause();true');
 const crossing=await query(`const race=app.race;race.restart();app.applyVehicle();for(const r of race.racers)r.car.restart(app.track.length*.5+r.id*6,2.4);const c=race.player,d=app.track.length-1;c.restart(d,0);c.nextGate=0;c.completedLaps=race.laps-2;c.time=60;const p=app.track.at(d);c.vx=p.tx*15;c.vz=p.tz*15;c.speed=15;race.phase='racing';for(let i=0;i<20&&race.finalLapElapsed===null;i++)race.step(1/60,{steer:0,throttle:false,brake:false});app.world.sync(race.racers,0,true);app.draw();return {lap:c.lap,laps:race.laps,age:race.finalLapElapsed,at:race.finalLapAt};`);
 assert.equal(crossing.lap,crossing.laps);assert(crossing.age!==null);
 const frame=async age=>{await query(`app.race.player.time=app.race.finalLapAt+${age};app.hud.updateFinalLap(app.race,true);app.draw();return true;`);await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');};
 await frame(.6);await shot('final-lap-hold');
 const hold=await query(`const b=app.hud.finalLapBanner;return {visible:b.root.active,upper:b.halves[0].node.position.x,lower:b.halves[1].node.position.x,italic:b.halves.every(h=>h.label.isItalic)};`);assert(hold.visible&&hold.italic);assert.equal(hold.upper,0);assert.equal(hold.lower,0);
 await frame(1.69);await shot('final-lap-split');
 const split=await query('const b=app.hud.finalLapBanner;return {upper:b.halves[0].node.position.x,lower:b.halves[1].node.position.x};');assert(split.upper<0&&split.lower>0);assert.equal(split.upper,-split.lower);
 await frame(2.1);assert.equal(await query('return app.hud.finalLapBanner.root.active;'),false);
 // Sample the actual native HUD animation into a short review clip.
 const frames=path.join(out,'frames');fs.mkdirSync(frames,{recursive:true});
 if(!process.argv.includes('--skip-clip'))for(let i=0;i<56;i++){await frame(i/24);const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(frames,String(i).padStart(3,'0')+'.png'),Buffer.from(r.data,'base64'));}
 const pickup=await query(`app.race.restart();app.applyVehicle();app.world.resetEffects();app.race.phase='racing';const item=app.race.supplies.items.find(i=>i.kind==='nitro'),rival=app.race.racers[1];app.sim.restart(item.distance-10,-2.4);app.sim.time=3;rival.car.restart(item.distance,item.lateral);for(const r of app.race.racers.slice(2))r.car.restart(item.distance+30+r.id*5,2.4);item.age=1;app.race.supplies.update(.01,app.race.racers);app.world.sync(app.race.racers,0,true);app.world.updateSupplies(app.race.supplies.items);app.world.updateEffects(.016,false);app.draw();return {enemyBoost:rival.car.boost,playerBoost:app.sim.boost,vertices:app.world.effects.jetMesh.vertices,indices:app.world.effects.jetMesh.indexCount};`);
 assert(pickup.enemyBoost>0&&pickup.playerBoost===0);assert.equal(pickup.vertices,60);await pause(100);await shot('enemy-nitro-pickup');
 await query('for(const r of app.race.racers)r.car.collectNitro();app.world.updateEffects(.016,false);return true;');assert.equal(await query('return app.world.effects.jetMesh.vertices;'),300);
 await query('for(const r of app.race.racers)r.car.boost=0;app.world.updateEffects(.016,false);return true;');assert.equal(await query('return app.world.effects.jetMesh.vertices;'),0);
 assert.deepEqual(failures,[]);fs.rmSync(path.join(out,'results-failure.json'),{force:true});fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),crossing,hold,split,pickup,fiveCarsSimultaneously:true,clearedAfterBoost:true,failures},null,2));
 console.log('PASS native final-lap italic/split animation, physical line crossing, AI-only supply jets, simultaneous jets and cleanup.');
};
