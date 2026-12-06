/* Trusted garage clicks must propagate into the save, actual race mesh and physics. */
module.exports=async function({ev,query,wait,waitGame,click,hud,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict'),purchases=[],races=[];
 const inspect=()=>query(`const id=app.progression.selectedCar,body=app.world.cars[0].getChildByName('Player Body').getComponent('cc.MeshRenderer');return {selected:id,sim:app.sim.vehicle.id,preview:app.previewCar,balance:app.progression.balance,nativeMeshMatches:body.mesh===app.vehicleModels.simple.meshes.get(id+'-body-original'),wheelCount:body.node.children.length,maxSpeed:app.sim.vehicle.topSpeed+app.sim.speedModifier,displaySpeed:app.homeState().cars.find(c=>c.id===id).metrics.speed};`);
 const match=(state,id)=>{assert.equal(state.selected,id);assert.equal(state.sim,id);assert(state.nativeMeshMatches,JSON.stringify(state));assert.equal(state.wheelCount,4);assert(Math.abs(state.maxSpeed*3.6-state.displaySpeed)<.001);};
 await click('[data-front-menu=garage]');await homePage('garage');await click('[data-front-car=jifeng]');await pause(150);
 assert.equal(await query('return app.progression.selectedCar;'),'feiyan');assert.equal(await ev('document.querySelectorAll("[data-front-buy],[data-front-equip]").length'),0);
 // Earn valid unlocks and coins without altering the user's real browser save.
 await query(`const p=app.progression;for(const track of ['harbor','quarry','mountain'])for(let i=0;i<8;i++)p.settle(p.nextRaceId(),1,70+i,track);while(p.pendingUnlock)p.acknowledgeUnlock();app.draw();return true;`);
 const start=async(id,track)=>{
  await click('.showroom-back');await homePage('home');
  assert.equal(await query('return app.homeState().selected;'),id);
  await click('[data-front-menu=start]');await waitGame('app.tracksOpen');
  await query('app.selectedTrack='+JSON.stringify(track)+';app.draw();return true;');await hud('confirmTrack');
  await waitGame('app.race.phase==="racing"');const state=await inspect();match(state,id);races.push({track,...state});
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await pause(350);await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});assert(await query('return app.sim.speed>0;'));
  await shot('race-'+id+'-'+track);await hud('exitRace');await hud('confirmExit');await homePage('garage');match(await inspect(),id);
 };
 for(const [id,track] of [['jifeng','harbor'],['leiting','quarry'],['gale','mountain']]){
  await click('[data-front-car='+id+']');await pause(120);const before=await query('return {balance:app.progression.balance,price:app.homeState().cars.find(c=>c.id==='+JSON.stringify(id)+').price};');
  await click('[data-front-buy='+id+']');await pause(180);const state=await inspect();purchases.push({id,...state});
  fs.writeFileSync(path.join(out,'purchase-observed.json'),JSON.stringify({url,purchases},null,2));match(state,id);assert.equal(state.balance,before.balance-before.price);
  assert(await ev('document.querySelector(".vehicle-action").textContent.includes("当前参赛车")'));await shot('purchased-'+id);await start(id,track);
 }
 const beforeReload=await inspect();await call('Page.reload');await wait('window.DriftFrontEnd?.active&&!document.querySelector("#race-loading")');await homePage('home');match(await inspect(),'gale');assert.equal((await inspect()).balance,beforeReload.balance);
 await click('[data-front-menu=garage]');await homePage('garage');const balance=(await inspect()).balance;
 await click('[data-front-car=feiyan]');await pause(100);assert.equal((await inspect()).selected,'gale','Previewing an owned car must keep the selected car');
 await click('[data-front-equip=feiyan]');await pause(150);match(await inspect(),'feiyan');assert.equal((await inspect()).balance,balance);await start('feiyan','harbor');
 await click('[data-front-car=jifeng]');await pause(100);await click('[data-front-equip=jifeng]');await pause(150);match(await inspect(),'jifeng');assert.equal((await inspect()).balance,balance);await start('jifeng','harbor');
 assert.deepEqual(failures,[]);fs.rmSync(path.join(out,'results-failure.json'),{force:true});
 fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),purchases,races,reloadPreservesSelection:true,ownedSelectionNoCharge:true,previewDoesNotEquip:true,failures},null,2));
 console.log('PASS all 3 purchases auto-select; saved selection, actual mesh and physics match across 3 tracks, reload, starter and owned-car switches.');
};
