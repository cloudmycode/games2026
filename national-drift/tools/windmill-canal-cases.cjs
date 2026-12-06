module.exports=async function({query,pause,shot,call,fs,path,out,failures,baseline}){
 const assert=require('node:assert/strict');
 await query('app.enabled=false;app.clearControls();app.hud.canvasNode.active=false;app.hud.canvasNode.getChildByName("HUD Camera").getComponent("cc.Camera").visibility=0;const c=app.world.camera;c.getComponent("cc.Camera").far=145;c.getComponent("cc.Camera").orthoHeight=21;return true;');
 const geometry=await query(`
  const root=app.world.world.getChildByName('Golden Windmill Village scenery'),surfaces=[];
  for(const n of root.children){
   if(!n.name.includes('Irrigation canal')&&!n.name.includes('Village meadow'))continue;
   const m=n.getComponent('cc.MeshRenderer')?.mesh;if(!m)continue;const p=m.readAttribute(0,'a_position'),indices=m.readIndices(0),levels=new Map();
   for(let k=0;k<indices.length;k+=3){
    const ids=[indices[k],indices[k+1],indices[k+2]],points=ids.map(i=>[p[i*3],p[i*3+1],p[i*3+2]]);
    if(Math.max(...points.map(p=>p[2]))<42||Math.min(...points.map(p=>p[2]))>50)continue;
    if(Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))>.00001)continue;
    const y=+points[0][1].toFixed(5),area=Math.abs((points[1][0]-points[0][0])*(points[2][2]-points[0][2])-(points[2][0]-points[0][0])*(points[1][2]-points[0][2]))/2;
    if(area>.01)levels.set(y,(levels.get(y)||0)+area);
   }
   surfaces.push({name:n.name,levels:[...levels].map(([y,area])=>({y,area}))});
  }
  return surfaces;
 `);
 const ground=geometry.find(s=>s.name.includes('Village meadow'));
 const conflicting=geometry.filter(s=>s.name.includes('Irrigation canal')).flatMap(s=>s.levels.filter(l=>ground.levels.some(g=>Math.abs(g.y-l.y)<.00001)).map(l=>({name:s.name,...l})));
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await pause(200);
 for(let i=0;i<16;i++){
  const x=-25+i*.23,z=42+i*.09;
  await query('const c=app.world.camera;c.setPosition('+x+',43,'+(z+26)+');c.lookAt(new cc.Vec3('+x+',0,'+z+'));return true;');await pause(55);await shot('canal-motion-'+String(i).padStart(2,'0'));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await pause(250);await shot('canal-phone');
 if(!baseline)assert.deepEqual(conflicting,[],'Canal surfaces must not share terrain depth');assert.deepEqual(failures,[]);
 const result={baseline,geometry,coplanarConflicts:conflicting,cameraMotionFrames:16,phoneChecked:true,failures};
 fs.writeFileSync(path.join(out,'canal-depth-check.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
};
