module.exports=async function({call,query,ev,pause,shot,fs,path,out}){
 const assert=require('node:assert/strict'),checks=[];
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await query('cc.director.pause();app.front.hide();document.querySelector("#drift-front-root").style.setProperty("display","none","important");app.hud.canvasNode.active=false;app.world.setVisible(false);return true;');
 for(const family of ['rifle','shotgun','grenade'])for(let level=1;level<=3;level++){
  const data=await query('const size=cc.view.getVisibleSize();app.showroom.show(app.sim.vehicle,{tires:0,armor:0,weapon:'+level+'},'+JSON.stringify(family)+',true);app.showroom.layout({x:0,y:0,w:size.width,h:size.height},size.width,size.height);const node=app.showroom.inspectionModels.get('+JSON.stringify(family+level)+'),renderer=node.getComponent("cc.MeshRenderer");return {family:'+JSON.stringify(family)+',level:'+level+',uvCount:renderer.mesh.readAttribute(0,"a_texCoord").length,atlas:renderer.getSharedMaterial(0).getProperty("mainTexture").width,distance:app.showroom.inspectionCamera.node.position.z};');
  assert(data.uvCount>0);assert.equal(data.atlas,1024);assert.equal(data.distance,6.6);checks.push(data);
  if(level===1){await pause(180);await shot('native-inspection-'+family);}
 }
 fs.writeFileSync(path.join(out,'native-verification.json'),JSON.stringify({checks,allNineNativeInspectionMeshes:true,defaultCameraDistance:6.6},null,2));
 console.log('PASS nine native Cocos weapon inspections, shared atlas and fitted default camera');
};
