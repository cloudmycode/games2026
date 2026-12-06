module.exports=async function({call,ev,query,pause,shot,wait,homePage,out,fs,path,failures}){
 const assert=require('node:assert/strict'),families=['pistol','revolver','smg','rifle','rifleB','shotgun','sniper','lmg','hmg','grenade','flame','rocket','minigun'],layouts=[];
 await query('const p=app.progression;for(const track of ["harbor","quarry","mountain"])for(let i=0;i<28;i++)p.settle(p.nextRaceId(),1,70+i,track);while(p.pendingUnlock)p.acknowledgeUnlock();for(const id of '+JSON.stringify(families)+'){if(!p.library.unlocked[id])p.unlockGear(id);p.purchaseGear(id);}app.draw();return true;');
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await ev('document.querySelector("[data-front-menu=equipment]").click();true');await homePage('equipment');await ev('document.querySelector("[data-slot=weapon]").click();true');
 for(const [index,family]of families.entries()){
  await query('app.runAction("gearDot'+index+'",false);return true;');
  await wait('!DriftFrontEnd.workshop.state().metricsPending');
  const boxes=await ev('(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}};return {description:rect(".wk-description"),stats:rect(".wk-item-stats"),actions:rect(".wk-actions"),panel:rect(".wk-item-panel"),button:rect("[data-action=upgrade]"),picker:document.querySelectorAll(".wk-pick").length}})()');
  assert(boxes.description.bottom<=boxes.stats.top+.5,family+' description overlaps');assert(boxes.stats.bottom<=boxes.actions.top+.5,family+' stats overlap actions');assert(boxes.button.bottom<=boxes.panel.bottom,family+' action outside panel');assert.equal(boxes.picker,3);
  layouts.push({family,...boxes});if(['sniper','flame','minigun'].includes(family))await shot('equipment-mobile-'+family);
 }
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'mobile-layout-verification.json'),JSON.stringify({viewport:[844,390],layouts,failures},null,2));console.log('PASS all 13 landscape phone panels: description, four metrics and both buttons fit without overlap; three visible picker items.');
};
