module.exports=async function({ev,query,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 assert.equal(await query('return app.track.id;'),'town');
 await query('app.enabled=false;app.clearControls();app.race.phase="racing";app.sim.time=18;app.hud.canvasNode.active=false;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=0;const c=app.world.camera;c.getComponent("cc.Camera").far=650;c.getComponent("cc.Camera").orthoHeight=112;c.setPosition(0,240,165);c.lookAt(new cc.Vec3(0,0,8));return true;');await pause(200);await shot('town-overview');
 const stats=await query(`
  const root=app.world.world.getChildByName('Qingshi Riverside Town scenery'),unit=root.scale.x,track=app.track;
  let vertices=0,maxMeshVertices=0,minClearance=Infinity,checked=0;const names=[];
  for(const node of root.children){
   const mesh=node.getComponent('cc.MeshRenderer')?.mesh;if(!mesh)continue;const p=mesh.readAttribute(0,'a_position');if(!p)continue;
   vertices+=p.length/3;maxMeshVertices=Math.max(maxMeshVertices,p.length/3);names.push(node.name);
   if(!/houses|willows|stalls|furniture|tower|banyan|boats/.test(node.name))continue;
   for(let i=0;i<p.length;i+=3){const x=p[i]*unit,y=p[i+1],z=p[i+2]*unit-y*26/43,q=track.project(x,z);minClearance=Math.min(minClearance,Math.hypot(x-q.x,z-q.z)-track.halfWidth);checked++;}
  }
  return {vertices,maxMeshVertices,minClearance,checked,names};
 `);
 assert(stats.maxMeshVertices<65535,JSON.stringify(stats));assert(stats.minClearance>.7,JSON.stringify(stats));
 await call('Emulation.setDeviceMetricsOverride',{width:512,height:288,deviceScaleFactor:1,mobile:false});await pause(200);await shot('town-backdrop');
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await pause(200);
 for(const [name,x,z,height]of [['town-clock',62,-75,24],['town-river',0,-5,28],['town-banyan',-62,8,24],['town-streets',5,89,26]]){
  await query('const u=app.track.layoutScale,x='+x+'*u,z='+z+'*u,c=app.world.camera;c.getComponent("cc.Camera").orthoHeight='+height+';c.setPosition(x,65,z+40);c.lookAt(new cc.Vec3(x,0,z));return true;');await pause(100);await shot(name);
 }
 await query('app.hud.canvasNode.active=true;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=1<<25;app.world.camera.getComponent("cc.Camera").orthoHeight=21;return true;');
 for(const [name,fraction]of [['promenade',.04],['east-bridge',.17],['clock-corners',.31],['north-street',.43],['west-bridge',.56],['banyan',.64],['town-square',.80],['linked-corners',.95]]){
  await query('app.sim.restart(app.track.length*'+fraction+',0);app.sim.time=18;app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(100);await shot('driving-'+name);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(250);await shot('town-phone');
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'native-scene-check.json'),JSON.stringify({...stats,viewports:[[1280,720],[844,390]],failures},null,2));console.log('PASS native town scenery and camera clearance '+JSON.stringify({...stats,names:undefined}));
};
