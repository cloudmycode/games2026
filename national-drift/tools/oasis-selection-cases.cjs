module.exports=async function({query,waitGame,click,hud,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 for(const selected of ['windmill','town','oasis']){await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),selected);}
 assert.equal(await query('return app.progression.trackUnlocked("oasis");'),false);
 assert.equal(await query('return app.hud.actions.has("confirmTrack");'),false);
 assert.equal(await query('return app.hud.labels.get("trackName-oasis")?.string;'),'06  赤沙绿洲');
 assert.equal(await query('return app.hud.labels.get("trackSubtitle")?.string;'),'奖杯收藏  0 / 18');await shot('oasis-locked');
 await query('for(const id of ["harbor","quarry","mountain","windmill","town"])app.progression.settle(app.progression.nextRaceId(),1,100,id);while(app.progression.pendingUnlock)app.progression.acknowledgeUnlock();app.draw();return true;');
 assert.equal(await query('return app.progression.trackUnlocked("oasis");'),true);
 await waitGame('app.hud.trackBackdrop.frames.has("oasis")');await pause(350);await shot('oasis-unlocked');
 for(const id of ['windmill','town','oasis']){
  await query('app.selectedTrack='+JSON.stringify(id)+';app.draw();return true;');
  await waitGame('app.hud.trackBackdrop.shown==='+JSON.stringify(id));
  assert((await query('return app.hud.trackBackdrop.textures.get('+JSON.stringify(id)+')?.width;'))>=1400);
  await pause(300);await shot(id+'-formal-illustration');
 }
 await hud('achievementsOasis');assert.equal(await query('return app.achievementTrack;'),'oasis');await shot('oasis-achievements');await hud('closeAchievements');
 await hud('confirmTrack');await waitGame('app.track.id==="oasis"');await pause(500);
 const state=await query('return {track:app.track.id,length:app.track.length,laps:app.track.laps,scenery:!!app.world.world.getChildByName("Red Sand Oasis scenery")};');
 assert.deepEqual(state,{track:'oasis',length:735,laps:3,scenery:true});await shot('oasis-selected');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await query('app.raceStartDelay=null;app.tracksOpen=true;app.selectedTrack="oasis";app.draw();return true;');await pause(300);await shot('oasis-selection-phone');
 assert.equal(await query('return app.hud.actions.has("trackOasis")&&app.hud.actions.has("confirmTrack");'),true);
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'selection-check.json'),JSON.stringify({state,lockedInitially:true,unlockAfterTown:true,backdropLoaded:true,phoneSelection:true,failures},null,2));
 console.log('PASS oasis stage selection, podium unlock, achievements and phone layout');
};
