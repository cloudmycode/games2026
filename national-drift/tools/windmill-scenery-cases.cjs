module.exports=async function({ev,query,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');
 await query('app.enabled=false;app.race.phase="racing";app.sim.time=18;app.clearControls();app.world.camera.getComponent("cc.Camera").far=650;app.hud.canvasNode.active=false;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=0;return true;');
 await query('const c=app.world.camera;c.getComponent("cc.Camera").orthoHeight=102;c.setPosition(0,220,145);c.lookAt(new cc.Vec3(0,0,0));return true;');await pause(200);await shot('windmill-overview');
 await call('Emulation.setDeviceMetricsOverride',{width:512,height:288,deviceScaleFactor:1,mobile:false});await pause(200);
 await query('const c=app.world.camera;c.getComponent("cc.Camera").orthoHeight=94;c.setPosition(0,220,145);c.lookAt(new cc.Vec3(0,0,-3));return true;');await pause(100);await shot('windmill-backdrop');
 const stats=await query(`
  const root=app.world.world.getChildByName('Golden Windmill Village scenery'),unit=root.scale.x,track=app.track;
  let vertices=0,triangles=0,maxMeshVertices=0,minSourceClearance=Infinity,minCropClearance=Infinity,checked=0;
  const meshNames=[];
  for(const node of root.children){
   const mesh=node.getComponent('cc.MeshRenderer')?.mesh;if(!mesh)continue;
   const positions=mesh.readAttribute(0,'a_position');if(!positions)continue;
   const count=positions.length/3;vertices+=count;maxMeshVertices=Math.max(maxMeshVertices,count);meshNames.push(node.name);
   for(const primitive of mesh.struct.primitives)triangles+=(primitive.indexView?.count||0)/3;
   const source=node.name.startsWith('Farm FBX'),crop=node.name.startsWith('Dense rice');if(!source&&!crop)continue;
   for(let i=0;i<positions.length;i+=3){
    const x=positions[i]*unit,y=positions[i+1],z=positions[i+2]*unit-y*26/43,p=track.project(x,z);
    const clearance=Math.hypot(x-p.x,z-p.z)-track.halfWidth;
    if(source)minSourceClearance=Math.min(minSourceClearance,clearance);else minCropClearance=Math.min(minCropClearance,clearance);checked++;
   }
  }
  return {meshes:meshNames.length,vertices,triangles,maxMeshVertices,minSourceClearance,minCropClearance,checked,meshNames};
 `);
 assert(stats.maxMeshVertices<65535,JSON.stringify(stats));assert(stats.minSourceClearance>.7,JSON.stringify(stats));assert(stats.minCropClearance>.7,JSON.stringify(stats));
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await pause(200);
 for(const [name,x,z,height]of [['windmill-farmstead',-29,76,26],['windmill-cottages',44,76,28],['windmill-landmark',38,-12,28],['windmill-dairy',-87,-58,26]]){
  await query('const c=app.world.camera;c.getComponent("cc.Camera").orthoHeight='+height+';c.setPosition('+x+',60,'+(z+36)+');c.lookAt(new cc.Vec3('+x+',0,'+z+'));return true;');await pause(100);await shot(name);
 }
 // Every segment uses the unmodified following camera and normal HUD.
 await query('app.hud.canvasNode.active=true;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=1<<25;app.world.camera.getComponent("cc.Camera").orthoHeight=21;return true;');
 for(const [name,fraction]of [['start',.025],['canal',.16],['mill',.32],['harvest',.46],['orchard',.61],['dairy',.73],['s-bend',.86],['return',.97]]){
  await query('app.sim.restart(app.track.length*'+fraction+',0);app.sim.time=18;app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(120);await shot('driving-'+name);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(300);await shot('windmill-phone');
 assert.deepEqual(failures,[]);fs.writeFileSync(path.join(out,'native-scenery-check.json'),JSON.stringify({...stats,viewports:[[1280,720],[844,390]],failures},null,2));
 console.log('PASS denser village, native mesh limits, source/crop silhouettes and eight driving viewpoints '+JSON.stringify({...stats,meshNames:undefined}));
};
