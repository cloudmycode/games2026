const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ts=require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
const modules=new Map();function data(file){if(modules.has(file))return modules.get(file);const exports={};modules.set(file,exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:name=>data('assets/scripts/'+name.replace('./','')+'.ts')});return exports;}
const {simpleCars,simpleEnvironment,simpleAtlas}=data('assets/scripts/SimpleRacerData.ts'),{vehicles}=data('assets/scripts/VehicleCatalog.ts');
for(const[id,car]of Object.entries(simpleCars)){
 const vehicle=vehicles[id];assert(vehicle);assert.equal(car.wheels.length,4);
 for(const w of car.wheels){assert(Math.abs(Math.abs(w.center[0])-vehicle.halfTrack)<.001,id+' wheel track');assert(Math.abs(w.center[2]-(w.front?vehicle.frontAxle:vehicle.rearAxle))<.001,id+' wheel axle');}
 assert.equal(car.bounds[0][1],0);assert(car.roof<3.3&&car.roof>.9);assert(car.bounds[1][0]<1.8);
}
for(const mesh of [...Object.values(simpleCars).flatMap(c=>[c.body,c.full,...c.wheels.map(w=>w.mesh)]),...Object.values(simpleEnvironment)]){
 const count=mesh.positions.length/3;assert.equal(mesh.uvs.length,count*2);assert.equal(mesh.normals.length,count*3);assert.equal(mesh.colors.length,count*4);
 assert(mesh.positions.every(Number.isFinite));assert(mesh.normals.every(Number.isFinite));assert(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<count));assert.equal(mesh.indices.length%3,0);
}
assert.deepEqual(Buffer.from(simpleAtlas.split(',')[1],'base64'),fs.readFileSync('assets/resources/simple-racer/atlas.png'));
const {paintedCarBody}=data('assets/scripts/SimpleRacerPaint.ts'),{vehiclePaints,defaultVehiclePaint}=data('assets/scripts/VehicleCatalog.ts');
for(const [id,car] of Object.entries(simpleCars))for(const paint of Object.keys(vehiclePaints)){
 const before=car.body.uvs.slice(),result=paintedCarBody({...vehicles[id],paint},car.body);
 assert.deepEqual(car.body.uvs,before,'Source UVs mutated');
 assert.strictEqual(result.positions,car.body.positions);assert.strictEqual(result.colors,car.body.colors);
 if(paint===defaultVehiclePaint[id]){assert.strictEqual(result,car.body);continue;}
 let changed=0;for(let i=0;i<before.length;i+=2){assert.equal(result.uvs[i],before[i]);if(result.uvs[i+1]!==before[i+1]){changed++;assert(before[i]<.5);assert(Math.abs(before[i+1]-car.paintV)<.012);assert.equal(result.uvs[i+1],vehiclePaints[paint].atlasV);}}
 assert(changed>100,id+'/'+paint+' must recolor the body');
}
assert.equal(Object.keys(simpleCars).length,14);assert.equal(Object.keys(vehicles).length,14);
console.log('PASS: 14 source cars, 126 paint combinations without source mutation, physics-aligned wheels, shared atlas and '+Object.keys(simpleEnvironment).length+' scenery assets.');
