module.exports=async function({query,waitGame,click,hud,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
 for(const id of ['windmill','town','oasis','snow']){await hud('tracksNext');assert.equal(await query('return app.selectedTrack;'),id);}
 assert.equal(await query('return app.progression.trackUnlocked("snow");'),false);assert.equal(await query('return app.hud.actions.has("confirmTrack");'),false);
 assert.equal(await query('return app.hud.labels.get("trackName-snow")?.string;'),'07  雪松湖畔');assert.equal(await query('return app.hud.labels.get("trackSubtitle")?.string;'),'奖杯收藏  0 / 21');await shot('snow-locked');
 await query('for(const id of ["harbor","quarry","mountain","windmill","town","oasis"])app.progression.settle(app.progression.nextRaceId(),1,100,id);while(app.progression.pendingUnlock)app.progression.acknowledgeUnlock();app.draw();return true;');assert.equal(await query('return app.progression.trackUnlocked("snow");'),true);
 await waitGame('app.hud.trackBackdrop.frames.has("snow")');assert((await query('return app.hud.trackBackdrop.textures.get("snow")?.width;'))>=1400);await pause(350);await shot('snow-formal-illustration');
 await hud('achievementsSnow');assert.equal(await query('return app.achievementTrack;'),'snow');await shot('snow-achievements');await hud('closeAchievements');
 await hud('confirmTrack');await waitGame('app.track.id==="snow"');await pause(500);
 const state=await query('return {track:app.track.id,length:app.track.length,laps:app.track.laps,scenery:!!app.world.world.getChildByName("Cedar Lake scenery")};');assert.deepEqual(state,{track:'snow',length:755,laps:3,scenery:true});await shot('snow-selected');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await query('app.raceStartDelay=null;app.tracksOpen=true;app.selectedTrack="snow";app.draw();return true;');await pause(300);await shot('snow-selection-phone');
 assert.equal(await query('return app.hud.actions.has("trackSnow")&&app.hud.actions.has("confirmTrack");'),true);assert.deepEqual(failures,[]);
 fs.writeFileSync(path.join(out,'selection-check.json'),JSON.stringify({state,lockedInitially:true,unlockAfterOasis:true,formalIllustrationLoaded:true,phoneSelection:true,failures},null,2));console.log('PASS snow stage selection, podium unlock, formal art, achievements and phone layout');
};
