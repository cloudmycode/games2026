module.exports=async function({ev,query,wait,waitGame,click,hud,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),'windmill');
 assert.equal(await query('return app.progression.trackUnlocked("windmill");'),false);await shot('windmill-locked');
 await query('for(const id of ["harbor","quarry","mountain"])app.progression.settle(app.progression.nextRaceId(),1,100,id);while(app.progression.pendingUnlock)app.progression.acknowledgeUnlock();app.draw();return true;');
 assert.equal(await query('return app.progression.trackUnlocked("windmill");'),true);await shot('windmill-unlocked');
 await hud('confirmTrack');await waitGame('app.track.id==="windmill"');await pause(600);
 await query('app.race.phase="racing";app.world.sync(app.race.racers,0,true);return true;');
 await ev('cc.director.pause();true');
 const state=await query('const nodes=app.world.world.children;return {track:app.track.id,laps:app.track.laps,length:app.track.length,scenery:nodes.find(n=>n.name==="Golden Windmill Village scenery")?.children.map(n=>n.name),width:app.track.halfWidth,rotor:!!app.world.villageRotor};');
 assert.equal(state.track,'windmill');assert(state.scenery?.some(n=>n.includes('Farm FBX Windmill')));await shot('windmill-start');
 await query('app.enabled=false;app.hud.canvasNode.active=false;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=0;const cam=app.world.camera;cam.getComponent("cc.Camera").far=650;cam.getComponent("cc.Camera").orthoHeight=102;cam.setPosition(0,220,145);cam.lookAt(new cc.Vec3(0,0,0));return true;');await ev('cc.director.resume();true');
 await pause(200);await shot('windmill-overview');
 // Render an exact-size frame for the stage-selection backdrop from the actual game scene.
 await call('Emulation.setDeviceMetricsOverride',{width:512,height:288,deviceScaleFactor:1,mobile:false});await pause(250);
 await query('const cam=app.world.camera;cam.getComponent("cc.Camera").orthoHeight=94;cam.setPosition(0,220,145);cam.lookAt(new cc.Vec3(0,0,-3));return true;');await pause(100);await shot('windmill-backdrop');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(200);
 for(const [name,x,z,height]of [['windmill-landmark',38,-12,28],['windmill-farmstead',-30,74,26],['windmill-s-bends',-36,-6,36]]){
  await query('const cam=app.world.camera;cam.getComponent("cc.Camera").orthoHeight='+height+';cam.setPosition('+x+',60,'+(z+36)+');cam.lookAt(new cc.Vec3('+x+',0,'+z+'));return true;');await pause(100);await shot(name);
 }
 await query('app.enabled=true;app.hud.canvasNode.active=true;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=1<<25;app.world.camera.getComponent("cc.Camera").orthoHeight=21;app.world.sync(app.race.racers,0,true);return true;');await ev('cc.director.resume();true');
 const before=await query('return app.sim.trackDistance;');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(1600);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 const moving=await query('return {speed:app.sim.speed,distance:app.sim.trackDistance,length:app.track.length};');moving.travelled=(moving.distance-before+moving.length)%moving.length;assert(moving.travelled>2&&moving.speed>0);await shot('windmill-driving');
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'browser-check.json'),JSON.stringify({state,moving,failures},null,2));
 console.log('PASS village stage selection, source FBX scenery, actual WebGL rendering and driving');
};
