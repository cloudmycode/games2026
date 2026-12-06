/* Record the release only after candidate and public runtime/hash checks succeed. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const root='output/release/',dir=root+'eight-maps/',read=n=>JSON.parse(fs.readFileSync(n,'utf8'));
const m=read(root+'eight-maps-build.json'),previous=read(dir+'previous-release.json');
const checks={build:dir+'build-check.json',unit:dir+'unit-check.json',cars:dir+'car-check.json',ammunition:dir+'ammo-check.json',local:dir+'local/check.json',candidate:dir+'candidate/check.json',public:dir+'public/check.json',candidateAssets:root+'eight-maps-candidate-assets.json',publicAssets:root+'eight-maps-public-assets.json',canonicalEntry:dir+'canonical-entry.json',deployment:dir+'deployment.json'};
const unit=read(checks.unit),cars=read(checks.cars),ammo=read(checks.ammunition),deployment=read(checks.deployment);
assert.equal(read(root+'latest-release.json').indexHash,m.previousIndexHash);
assert.equal(previous.indexHash,m.previousIndexHash);
const build=read(checks.build);assert(build.typecheckPassed&&build.buildFinished);assert.equal(build.indexHash,m.indexHash);assert.equal(build.release,m.version);assert.equal(build.trackAndUnlockArt.length,8);
assert(unit.originalThreeGeometriesMatchPublishedRuntime);
assert.equal(unit.migrations.length,3);assert.equal(unit.scenarios,25);assert.equal(unit.racerFinishes,125);
assert(cars.pricesAndPerformanceUnchanged);assert.equal(cars.opponentGridsUnchanged,42);assert.equal(cars.allThirteenQualificationSteps.length,13);
assert(ammo.allEighteenTiersDrainAndRefill&&ammo.otherSevenWeaponsUnchanged&&ammo.damageRatePricesAndUpgradeLevelsUnchanged);
for(const [label,url]of [['local','http://127.0.0.1:8781/'],['candidate',m.candidateUrl],['public',m.publicUrl]]){
 const p=read(checks[label]);assert.equal(p.url,url);assert.equal(p.release,m.version);assert.deepEqual(p.failures,[]);
 assert.equal(p.migrations.length,3);assert(p.migrations.every(r=>r.originalProgressByteIdentical&&r.assetsAndAudioPreserved));
 assert.equal(p.productionMapGrowth.length,5);assert.equal(p.allEightScenes.length,8);
 assert(p.horizontalScroll&&Object.values(p.horizontalScroll).every(v=>v===true));
 assert.deepEqual(p.bootBackdropRequests,['harbor','quarry','mountain']);assert(p.startupMs>0);
 assert(p.productionMapGrowth.every(r=>r.realPhysicsFinish&&r.retryIdempotent));
 assert(p.reloadByteIdentical&&p.oldAssetsAndScoresPreserved);
 const first=p.freshFirstWin;assert(first.physicalFinish&&first.retryDidNotDuplicateCoins&&first.reloadByteIdentical&&first.earnedCoinsSpendable&&first.secondStageEntered);
 assert(first.formalShadows.defaultOn&&first.formalShadows.rectangleNodesAbsent);
}
for(const n of ['candidateAssets','publicAssets']){const p=read(checks[n]);assert.equal(p.verified,m.changedCount);assert.deepEqual(p.failed,[]);assert(p.reviewUnchanged);}
assert.equal(deployment.liveIndexHash,m.indexHash);assert.equal(deployment.backupIndexHash,m.previousIndexHash);assert(deployment.atomicSwitch&&deployment.rollbackScriptVerified);
const canonical=read(checks.canonicalEntry);assert.equal(canonical.status,200);assert.equal(canonical.indexHash,m.indexHash);assert.equal(canonical.version,m.version);
assert(/build Task \(Eight maps production release\) Finished/.test(fs.readFileSync('temp/eight-maps-build.log','utf8')));
const now=new Date().toISOString(),tracks=[{id:'windmill',name:'稻香风车村',length:690},{id:'town',name:'青石河湾镇',length:710},{id:'oasis',name:'赤沙绿洲',length:735},{id:'snow',name:'雪松湖畔',length:755},{id:'twilight',name:'暮光环城',length:775}];
const artworks=unit.trackOrder.map(id=>{const bytes=fs.readFileSync('assets/resources/track-art/'+id+(tracks.some(t=>t.id===id)?'-illustration-v1':'')+'.png');return {id,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),downloadBytes:bytes.length};});
const next={...previous,version:m.version,previousVersion:previous.version,stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',verifiedUrl:m.publicUrl,buildPath:m.buildPath,assetBase:m.assetBase,homeUIAssetManifest:m.assetBase,publishedAt:deployment.committedAt,verifiedAt:now,publicationVerifiedAt:now,publicWebVerified:true,typecheckPassed:true,buildFinished:true,changedCount:m.changedCount,verifiedChangedAssets:m.changedCount,publicAssetsCheck:checks.publicAssets,publicHomeIntegrationCheck:checks.public,deployedArchives:[...(previous.deployedArchives||[]),{archive:m.archive,hash:m.archiveHash}],
 eightMapExpansion:{trackOrder:unit.trackOrder,newTracks:tracks.map(t=>({...t,laps:3,selectionAndUnlockIllustration:true})),courseVersion:2,economyVersion:3,existingSaveKey:'national-drift/harbor-progress-v1',legacyFixtureSource:read(dir+'legacy-fixtures.json').sourceUrl,legacySaveLoadByteIdentical:true,existingAssetsScoresAudioPreserved:true,progressiveUnlocksVerified:true,originalThreeGeometriesPreserved:true,allFiveNewMapsPhysicalFinishVerified:true,horizontalStageScrolling:{touch:true,mouseDrag:true,wheel:true,keyboard:true,paginationButtons:false},automatedDrivingScenarios:25,racerFinishes:125,rollbackScript:m.stage+'/rollback.sh',checks},
 finiteInitialSupplyCounts:{...previous.finiteInitialSupplyCounts,...Object.fromEntries(tracks.map(t=>[t.id,6]))},
 stageArt:{...previous.stageArt,style:'Vivid pixel illustrations matching all eight environments',textures:8,dimensions:undefined,artworks,downloadBytes:artworks.reduce((n,a)=>n+a.downloadBytes,0),RGBABytes:artworks.reduce((n,a)=>n+a.width*a.height*4,0),expansionArtLoadedOnDemand:true,loadedArtCached:true,horizontalScrolling:true,paginationButtons:false,check:checks.public},publicStageIllustrationCheck:checks.public,publicStageCompactCheck:checks.public,
 implemented:[...previous.implemented,'Five approved colorful detailed production tracks and matching stage/unlock illustrations: Windmill Village, Riverside Town, Red Sand Oasis, Cedar Lake, Twilight City Loop','Retain the three existing stages and original save namespace, assets, scores and settings; unlock five new stages in sequence through normal progression']};
fs.writeFileSync(root+'latest-release.json',JSON.stringify(next,null,2));
const published={version:m.version,url:m.publicUrl,indexHash:m.indexHash,publishedAt:deployment.committedAt,verifiedAt:now,totalTracks:8,newTracks:tracks,legacySaveCompatibility:true,rollback:m.stage+'/rollback.sh',checks};
fs.writeFileSync(dir+'published.json',JSON.stringify(published,null,2));console.log(JSON.stringify(published));
