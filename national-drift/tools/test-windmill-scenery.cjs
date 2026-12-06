/* Check source-model silhouettes against the drivable ribbon, independent of placement sampling. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'temp/windmill-scenery-check');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js',...['WindmillFarmLayout','HarborTrack'].map(n=>path.join(root,'assets/scripts',n+'.ts')),'--target','ES2017','--module','commonjs','--outDir',out,'--skipLibCheck'],{stdio:'inherit'});
const {HarborTrack}=require(path.join(out,'HarborTrack.js')),{windmillFarmLayout}=require(path.join(out,'WindmillFarmLayout.js')),{farmModels}=require(path.join(out,'FarmModelData.js'));
const track=new HarborTrack('windmill'),layout=windmillFarmLayout(track),unit=track.samples[0].x/-34;
let minGround=Infinity,minProjected=Infinity,vertices=0;
const byZone={};
for(const p of layout.props){
 const model=farmModels[p.model],s=p.size/Math.max(...model.size),c=Math.cos(p.yaw),a=Math.sin(p.yaw);
 for(const part of model.parts)for(let i=0;i<part.positions.length;i+=3){
  const x=part.positions[i]*s,z=part.positions[i+2]*s,y=part.positions[i+1]*s*p.height-.13;
  const wx=(p.x+x*c+z*a)*unit,wz=(p.z-x*a+z*c)*unit;
  const flat=track.project(wx,wz),screen=track.project(wx,wz-y*26/43);
  const ground=Math.hypot(wx-flat.x,wz-flat.z)-track.halfWidth,projected=Math.hypot(wx-screen.x,wz-y*26/43-screen.z)-track.halfWidth;
  assert(ground>.7,JSON.stringify({model:p.model,ground}));assert(projected>.7,JSON.stringify({model:p.model,projected}));
  minGround=Math.min(minGround,ground);minProjected=Math.min(minProjected,projected);vertices++;
 }
 byZone[p.zone]=(byZone[p.zone]||0)+1;
}
assert(layout.props.length>200);assert(new Set(layout.props.map(p=>p.model)).size>=35);
// Visual enrichment must preserve the agreed driving geometry and hazards exactly.
const {HarborTrack:Before}=require(path.join(root,'temp/windmill-tests/HarborTrack.js')),before=new Before('windmill');
for(const key of ['samples','length','halfWidth','laps','gates','hazards'])assert.deepEqual(track[key],before[key]);
const result={props:layout.props.length,modelTypes:new Set(layout.props.map(p=>p.model)).size,checkedSourceVertices:vertices,minGroundClearance:minGround,minProjectedClearance:minProjected,geometryUnchanged:true,byZone};
fs.writeFileSync(path.join(root,'output/review/windmill-v2/scenery-clearance-check.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
