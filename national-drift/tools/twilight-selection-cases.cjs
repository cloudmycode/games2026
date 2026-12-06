module.exports=async function({query,waitGame,click,hud,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 for(const id of ['windmill','town','oasis','snow','twilight']){await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),id);}
 assert.equal(await query('return app.progression.trackUnlocked("twilight");'),false);assert.equal(await query('return app.hud.actions.has("confirmTrack");'),false);
 assert.equal(await query('return app.hud.labels.get("trackName-twilight")?.string;'),'08  暮光环城');assert.equal(await query('return app.hud.labels.get("trackSubtitle")?.string;'),'奖杯收藏  0 / 24');await shot('twilight-locked');
 await query('for(const id of ["harbor","quarry","mountain","windmill","town","oasis","snow"])app.progression.settle(app.progression.nextRaceId(),1,100,id);while(app.progression.pendingUnlock)app.progression.acknowledgeUnlock();app.draw();return true;');assert.equal(await query('return app.progression.trackUnlocked("twilight");'),true);
 await waitGame('app.hud.trackBackdrop.frames.has("twilight")');assert((await query('return app.hud.trackBackdrop.textures.get("twilight")?.width;'))>=1400);await pause(350);await shot('twilight-formal-illustration');
 await hud('achievementsTwilight');assert.equal(await query('return app.achievementTrack;'),'twilight');await shot('twilight-achievements');await hud('closeAchievements');
 await hud('confirmTrack');await waitGame('app.track.id==="twilight"');await pause(500);
 const state=await query('return {track:app.track.id,length:app.track.length,laps:app.track.laps,scenery:!!app.world.world.getChildByName("Twilight City Loop scenery")};');assert.deepEqual(state,{track:'twilight',length:775,laps:3,scenery:true});await shot('twilight-selected');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await query('app.raceStartDelay=null;app.tracksOpen=true;app.selectedTrack="twilight";app.draw();return true;');await pause(300);await shot('twilight-selection-phone');
 assert.equal(await query('return app.hud.actions.has("trackTwilight")&&app.hud.actions.has("confirmTrack");'),true);assert.deepEqual(failures,[]);
 fs.writeFileSync(path.join(out,'selection-check.json'),JSON.stringify({state,lockedInitially:true,unlockAfterSnow:true,formalIllustrationLoaded:true,phoneSelection:true,failures},null,2));console.log('PASS twilight stage selection, podium unlock, formal art, achievements and phone layout');
};
