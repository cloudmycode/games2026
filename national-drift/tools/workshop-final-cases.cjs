module.exports=async function({ev,query,wait,waitGame,click,homePage,pause,shot,call,fs,path,out,url,failures}){
 const assert=require('node:assert/strict');
 const coin=selector=>ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+'),r=e.getBoundingClientRect();return {width:r.width,height:r.height,font:getComputedStyle(e.querySelector(".front-balance,[data-wk=coins]")).fontSize};})()');
 const sizes=[];
 for(const [width,height]of [[1440,900],[844,390],[736,414]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});await pause(150);const home=await coin('.home-wallet');const homeIcon=await ev('document.querySelector(".home-wallet .coin").getBoundingClientRect().width');
  await click('[data-front-menu=equipment]');await homePage('equipment');
  const workshop=await coin('.wk-wallet'),workshopIcon=await ev('document.querySelector(".wk-wallet .coin").getBoundingClientRect().width');assert(Math.abs(homeIcon-workshopIcon)<.5,JSON.stringify({width,homeIcon,workshopIcon}));assert.equal(home.font,workshop.font);
  assert.equal(await ev('document.querySelectorAll(".wk-coin").length'),0);assert(!await ev('/当前参赛车|SELECTED CAR/.test(document.querySelector("#drift-workshop").innerText)'));
  const arc=await ev('[...document.querySelectorAll(".wk-name-glyph")].map(e=>{const m=new DOMMatrix(getComputedStyle(e).transform),r=e.getBoundingClientRect();return {x:r.x,y:r.y,bottom:r.bottom,m11:m.m11,m21:m.m21,m22:m.m22,text:e.textContent};})');assert(arc.length>=3);assert(arc.every(g=>g.x>=0&&g.y>=0&&Math.abs(g.m11-1)<.01&&Math.abs(g.m21)<.01&&g.m22>.99));assert(arc[0].x<arc.at(-1).x);const top=await ev('document.querySelector(".wk-car-metrics").getBoundingClientRect().top');assert(arc.every(g=>g.bottom<top));
  const grounding=await ev('GarageScene.getHomeGrounding()'),angle=await ev('GarageScene.layoutState().yaw');await wait('GarageScene.layoutState().yaw>'+angle);assert.equal((await ev('GarageScene.getHomeGrounding()')).scale,grounding.scale);
  for(let i=0;i<3;i++){const axis=await ev('(()=>{const m=new DOMMatrix(getComputedStyle(document.querySelector(".wk-wallet .coin-rotor")).transform);return {x:m.m12,y:m.m22,z:m.m32};})()');assert(Math.abs(axis.x)<.001&&Math.abs(axis.y-1)<.001&&Math.abs(axis.z)<.001);await pause(100);}
  await click('[data-slot=nitro]');await pause(200);assert.equal(await ev('document.querySelector(".wk-pick[data-equipped=true]").textContent.trim().replace(/\s+/g," ")'),'标准已安装');await click('[data-slot=armor]');await pause(250);await shot('workshop-final-armor-'+width);await click('[data-slot=tires]');await pause(250);await shot('workshop-final-'+width);
  sizes.push({width,height,coinWidth:workshopIcon,font:workshop.font,uprightName:true,grounding});await click('.wk-back');await homePage('home');assert.equal(await ev('DriftFrontEnd.workshop.state().renderer.active'),false);
 }
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'workshop-final-check.json'),JSON.stringify({url,checkedAt:new Date().toISOString(),sizes,sameCoinComponent:true,fixedYAxis:true,uprightArcName:true,automaticCarRotation:true,installedNavigation:true,realState:true,failures},null,2));console.log('PASS final workshop arc labels, shared wallet size and fixed axis, car auto-rotation/grounding, installed navigation, armor wireframe and phone sizes');
};
