/* Exercise the fifth-stage card and its unlock through the normal front end. */
module.exports=async function({query,waitGame,click,hud,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),'windmill');
 await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),'town');
 assert.equal(await query('return app.progression.trackUnlocked("town");'),false);
 assert.equal(await query('return app.hud.actions.has("confirmTrack");'),false);
 assert.equal(await query('return app.hud.labels.get("trackName-town")?.string;'),'05  青石河湾镇');
 assert.equal(await query('return app.hud.labels.get("trackSubtitle")?.string;'),'奖杯收藏  0 / 15');
 await shot('town-locked');
 await query('for(const id of ["harbor","quarry","mountain","windmill"])app.progression.settle(app.progression.nextRaceId(),1,100,id);while(app.progression.pendingUnlock)app.progression.acknowledgeUnlock();app.draw();return true;');
 assert.equal(await query('return app.progression.trackUnlocked("town");'),true);
 await waitGame('app.hud.trackBackdrop.frames.has("town")');await pause(350);await shot('town-unlocked');
 await hud('confirmTrack');await waitGame('app.track.id==="town"');await pause(500);
 const state=await query('return {track:app.track.id,length:app.track.length,laps:app.track.laps,scenery:!!app.world.world.getChildByName("Qingshi Riverside Town scenery")};');
 assert.deepEqual(state,{track:'town',length:710,laps:3,scenery:true});await shot('town-selected');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await query('app.raceStartDelay=null;app.tracksOpen=true;app.selectedTrack="town";app.draw();return true;');await pause(300);await shot('town-selection-phone');
 assert.equal(await query('return app.hud.actions.has("trackTown")&&app.hud.actions.has("confirmTrack");'),true);
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'selection-check.json'),JSON.stringify({state,lockedInitially:true,unlockAfterWindmill:true,backdropLoaded:true,phoneSelection:true,failures},null,2));
 console.log('PASS town stage selection, podium unlock, backdrop, real scene and phone layout');
};
