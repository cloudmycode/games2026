module.exports=async function({ev,query,pause,shot,call,fs,path,out,failures}){
 const assert=require('node:assert/strict');assert.equal(await query('return app.track.id;'),'snow');
 await query('app.enabled=false;app.clearControls();app.race.phase="racing";app.sim.time=18;app.hud.canvasNode.active=false;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=0;const c=app.world.camera;c.getComponent("cc.Camera").far=750;c.getComponent("cc.Camera").orthoHeight=133;c.setPosition(0,280,180);c.lookAt(new cc.Vec3(0,0,0));return true;');await pause(200);await shot('snow-overview');
 const stats=await query(`
  const root=app.world.world.getChildByName('Cedar Lake scenery'),unit=root.scale.x,track=app.track;
  let vertices=0,maxMeshVertices=0,minClearance=Infinity,checked=0;const names=[];
  for(const node of root.children){
   const mesh=node.getComponent('cc.MeshRenderer')?.mesh;if(!mesh)continue;const p=mesh.readAttribute(0,'a_position');if(!p)continue;
   if(!Array.from(p).every(Number.isFinite))throw Error('Nonfinite scenery vertex: '+node.name);
   vertices+=p.length/3;maxMeshVertices=Math.max(maxMeshVertices,p.length/3);names.push(node.name);
   if(!/cedars|cabins|peaks|logs berries|timber dock|approach warning/.test(node.name))continue;
   for(let i=0;i<p.length;i+=3){const x=p[i]*unit,y=p[i+1],z=p[i+2]*unit-y*26/43,q=track.project(x,z);minClearance=Math.min(minClearance,Math.hypot(x-q.x,z-q.z)-track.widthAt(q.distance));checked++;}
  }
  const road=app.world.world.getChildByName('Snow track surface #485a67').getComponent('cc.MeshRenderer').mesh.readAttribute(0,'a_position'),b=track.snowBridge;let bridgeVertices=0,minWidth=Infinity,maxWidth=0;
  for(let i=0;i<road.length;i+=3){const p=track.project(road[i],road[i+2]);if(p.distance>b.start+2&&p.distance<b.end-2){bridgeVertices++;minWidth=Math.min(minWidth,Math.abs(p.lateral));maxWidth=Math.max(maxWidth,Math.abs(p.lateral));}}
  return {vertices,maxMeshVertices,minClearance,checked,names,bridge:{...b,bridgeVertices,minWidth,maxWidth}};
 `);
 fs.writeFileSync(path.join(out,'native-scene-check.json'),JSON.stringify({...stats,failures},null,2));
 assert(stats.maxMeshVertices<65535,JSON.stringify(stats));assert(stats.minClearance>.7,JSON.stringify(stats));assert(stats.bridge.bridgeVertices>30&&Math.abs(stats.bridge.minWidth-3.9)<.02&&Math.abs(stats.bridge.maxWidth-3.9)<.02,JSON.stringify(stats.bridge));
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await pause(150);
 for(const [name,x,z,height]of [['snow-lodge',8,82,28],['snow-lake',1,1,36],['snow-forest-yard',-64,-88,28],['snow-outlet-bridge',-97,4,26]]){
  await query('const u=app.track.layoutScale,x='+x+'*u,z='+z+'*u,c=app.world.camera;c.getComponent("cc.Camera").orthoHeight='+height+';c.setPosition(x,65,z+40);c.lookAt(new cc.Vec3(x,0,z));return true;');await pause(100);await shot(name);
 }
 await query('app.hud.canvasNode.active=true;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=1<<25;app.world.camera.getComponent("cc.Camera").orthoHeight=21;return true;');
 for(const [name,point]of [['lodge','app.track.length*.01'],['lake-arc','app.track.length*.12'],['forest-turn','app.track.length*.30'],['logging-yard','app.track.length*.45'],['bridge-approach','app.track.snowBridge.start-18'],['bridge','(app.track.snowBridge.start+app.track.snowBridge.end)/2'],['bridge-exit','app.track.snowBridge.end+18'],['cedar-return','app.track.length*.91']]){
  await query('app.sim.restart('+point+',0);app.sim.time=18;app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(100);await shot('driving-'+name);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await query('app.sim.restart((app.track.snowBridge.start+app.track.snowBridge.end)/2,0);app.world.sync(app.race.racers,0,true);app.draw();return true;');await pause(250);await shot('snow-bridge-phone');
 assert.deepEqual(failures,[]);console.log('PASS native snow scenery, dry bridge width and driving camera '+JSON.stringify({...stats,names:undefined}));
};
