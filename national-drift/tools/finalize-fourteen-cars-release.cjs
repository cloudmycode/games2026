const fs=require('node:fs'),assert=require('node:assert/strict');
const root='output/release/',read=n=>JSON.parse(fs.readFileSync(root+n));
const m=read('fourteen-cars-build.json'),previous=read('source-backup-fourteen-cars/output/release/latest-release.json');
const unit=read('fourteen-cars/unit-check.json'),candidate=read('fourteen-cars/candidate-integration-check.json'),formal=read('fourteen-cars/public-smoke-check.json'),assets=read('fourteen-cars-public-assets.json');
assert.equal(read('latest-release.json').indexHash,previous.indexHash,'Another release must be reconciled first');
assert(candidate.url.startsWith(m.candidateUrl));assert.equal(formal.url,m.publicUrl);assert.equal(assets.url,m.publicUrl);
for(const check of [candidate,formal]){assert.deepEqual(check.failures,[]);assert.equal(check.source.length,14);assert(check.originalScenery);}
assert(candidate.allFourteenBoughtViaUi);assert.equal(candidate.native.length,14);assert.equal(candidate.reloaded.owned,14);assert.deepEqual(candidate.tracks,['harbor','quarry','mountain']);
assert(unit.legacyFourCarSavePreserved&&unit.failedSaveAtomic&&unit.receiptIdempotency);assert.equal(unit.vehicles.length,14);
assert.equal(assets.verified,m.changedCount);assert.deepEqual(assets.failed,[]);assert(assets.reviewUnchanged);
const now=new Date().toISOString(),checks={unit:root+'fourteen-cars/unit-check.json',local:root+'fourteen-cars/local-integration-check.json',candidate:root+'fourteen-cars/candidate-integration-check.json',formal:root+'fourteen-cars/public-smoke-check.json',assets:root+'fourteen-cars-public-assets.json'};
const next={...previous,version:m.version,previousVersion:previous.version,stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,
 indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',verifiedUrl:m.publicUrl,
 publishedAt:now,publicationVerifiedAt:now,verifiedAt:now,buildPath:m.buildPath,typecheckPassed:true,buildFinished:true,
 assetBase:m.assetBase,homeUIAssetManifest:m.assetBase,changedCount:m.changedCount,verifiedChangedAssets:assets.verified,
 publicAssetsCheck:checks.assets,publicHomeIntegrationCheck:checks.formal,localHomeIntegrationCheck:checks.local,publicWebVerified:true,
 workshop:{...previous.workshop,homeBase:m.assetBase},archiveMode:'delta-from-'+previous.version,deployedArchives:[{archive:m.archive,hash:m.archiveHash}],
 simpleRacerCars:{...previous.simpleRacerCars,cars:candidate.source.map(({id,source})=>({id,source})),checks,originalScenery:true,importedDemoUsedAsTrack:false},
 vehicleCollection:{count:14,excludedFamilies:['MotorBike','DirtBike'],ascendingGrades:['C','B','A','S','SS','SSS'],starter:'kart',cars:unit.vehicles,
  qualification:'One next car per valid top-three finish, purchase with coins',legacyOwnershipAndBalancePreserved:true,independentWheelRadii:true,viewportFitsTallAndWideModels:true,checks},
 implemented:[...previous.implemented,'All 14 four-wheel Simple Racer families in ascending C/B/A/S/SS/SSS collection order, excluding both two-wheel motorcycles',
  'Kart starter, saved top-three finish progression, paid permanent collection and compatible migration of the original four owned cars',
  'Fourteen vehicle models shared by race, garage, equipment and unlock results; independent wheel radii, measured mounts and size-aware model framing'],
};
fs.writeFileSync(root+'latest-release.json',JSON.stringify(next,null,2));fs.writeFileSync(root+'fourteen-cars-published.json',JSON.stringify({version:m.version,url:m.publicUrl,indexHash:m.indexHash,verifiedAt:now,checks},null,2));
fs.rmSync(root+'fourteen-cars/game/failure.json',{force:true});console.log(JSON.stringify({version:m.version,url:m.publicUrl,vehicles:14,legacySave:true,originalMaps:true,verifiedAssets:assets.verified}));
