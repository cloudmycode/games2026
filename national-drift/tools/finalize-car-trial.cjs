const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const read=name=>JSON.parse(fs.readFileSync('output/car-trial/'+name));
const m=read('manifest.json'),proof=read('verification/check.json'),storage=read('storage-check.json');
assert(proof.url.startsWith(m.candidateUrl));assert(proof.allFourteenOwned);assert.equal(new Set(proof.previewedAndEquipped).size,14);
assert(proof.formalLocalAndSessionStorageUnchanged&&proof.trialReloadPreserved&&proof.actualFinishAndTrialReward);assert.deepEqual(proof.failures,[]);
assert(storage.scopedClear&&storage.localAndSessionIsolated&&storage.unrelatedKeysPreserved);
if(m.shadowToggle){assert(proof.carShadows?.toggleWorks&&proof.carShadows?.persists&&proof.carShadows?.productionUnchanged);assert(m.planarProjection?proof.carShadows.defaultOn:proof.carShadows.defaultOff);assert.equal(proof.carShadows.tracks.length,3);assert(read('verification/shadow-pixel-check.json').changedPixelsBelowHeader>500);if(m.planarProjection){assert.equal(proof.carShadows.kind,'model-planar');assert.equal(proof.carShadows.memoryOn.textureSize,proof.carShadows.memoryOff.textureSize);}}
if(process.argv.includes('--check')){console.log('Ready: all 14 cars, driving, trial reload and production storage isolation verified.');process.exit(0);}
(async()=>{
 const hash=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(30000)});assert(response.ok,'HTTP '+response.status);return crypto.createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');};
 const suffix='?verify=car-trial-'+Date.now();
 assert.equal(await hash(m.publicUrl+suffix),m.hash,'Published trial differs from verified candidate');
 assert.equal(await hash('https://play.powerboth.com/national-drift/index.html'+suffix),m.productionIndexHash,'Production entry changed');
 fs.copyFileSync('output/car-trial/verification/check.json','output/car-trial/candidate-check.json');
 const published={...m,publishedAt:new Date().toISOString(),publicUrl:m.publicUrl+'?v='+(m.publicVersion||'20261114-1'),allFourteenAvailable:true,productionEntryUnchanged:true,productionLocalAndSessionStorageUnchanged:true,trialSelectionAndSettingsPersist:true,checks:{runtime:'output/car-trial/candidate-check.json',storage:'output/car-trial/storage-check.json'}};
 fs.writeFileSync('output/car-trial/published.json',JSON.stringify(published,null,2));console.log(JSON.stringify({url:published.publicUrl,cars:14,formalEntryUnchanged:true,formalSaveUnchanged:true}));
 if(m.planarProjection){const file='output/release/latest-release.json',formal=JSON.parse(fs.readFileSync(file));assert.equal(formal.indexHash,m.productionIndexHash);formal.carTrial={url:published.publicUrl,htmlHash:m.hash,sourceRelease:m.sourceRelease,cars:14,namespace:m.namespace,modelPlanarProjection:true,projectionToggle:true,defaultProjection:true,saveIsolationVerified:true,textureMemoryUnchangedOnToggle:true,publishedAt:published.publishedAt};if(formal.preservedCarTrial)formal.preservedCarTrial={...formal.preservedCarTrial,url:published.publicUrl,indexHash:m.hash,unchanged:false,updatedIndependently:true};fs.writeFileSync(file,JSON.stringify(formal,null,2));}
})().catch(error=>{console.error(error);process.exitCode=1;});
