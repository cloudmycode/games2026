module.exports=async function({ev,query,waitGame,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 assert.equal(await query('return app.track.id;'),'windmill');
 const keys=await ev('Object.keys(localStorage)');assert(keys.some(k=>k.startsWith('national-drift-windmill-preview-v1/')));assert(!keys.includes('national-drift/harbor-progress-v1'));
 await shot('windmill-preview-start');
 const angle=await query('return app.world.villageRotorAngle;');await pause(600);assert((await query('return app.world.villageRotorAngle;'))!==angle);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(4800);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 const driving=await query('return {speed:app.sim.speed,phase:app.race.phase,keys:[...app.keys],tutorial:app.tutorial.stage,front:app.front.active,garage:app.garageOpen,pending:app.progression.pendingUnlock,controls:app.controlsOpen,ready:app.raceStartDelay};');
 console.log(JSON.stringify(driving));await shot('windmill-preview-driving');assert(driving.speed>0);
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(300);await shot('windmill-phone');
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'preview-entry-check.json'),JSON.stringify({directVillageEntry:true,separateSave:true,rotorAnimated:true,keyboardDriving:true,phoneViewport:[844,390],failures},null,2));
 console.log('PASS direct village preview, isolated save, rotating windmill and keyboard driving');
};
