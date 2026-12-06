const fs=require('node:fs'),assert=require('node:assert/strict');
const out='output/release/',read=name=>JSON.parse(fs.readFileSync(out+name,'utf8'));
const m=read('final-lap-nitro-build.json'),previous=read('source-backup-final-lap-nitro/latest-release.json');
const candidateAssets=read('final-lap-nitro-candidate-assets.json'),publicAssets=read('final-lap-nitro-public-assets.json');
const candidate=read('final-lap-nitro/candidate/verification.json'),live=read('final-lap-nitro/public/verification.json');
for(const report of [candidateAssets,publicAssets]){assert.equal(report.verified,m.changedCount);assert.deepEqual(report.failed,[]);assert(report.reviewUnchanged);}
assert.equal(publicAssets.url,m.publicUrl);assert(candidate.url.startsWith(m.candidateUrl));assert.equal(live.url,m.publicUrl);
for(const check of [candidate,live]){
 assert.deepEqual(check.failures,[]);assert.equal(check.crossing.lap,check.crossing.laps);assert(check.crossing.age!==null);
 assert(check.hold.visible&&check.hold.italic);assert.equal(check.hold.upper,0);assert.equal(check.hold.lower,0);
 assert(check.split.upper<0&&check.split.lower>0);assert.equal(check.split.upper,-check.split.lower);
 assert(check.pickup.enemyBoost>0);assert.equal(check.pickup.playerBoost,0);assert.equal(check.pickup.vertices,60);
 assert(check.fiveCarsSimultaneously&&check.clearedAfterBoost);
}
const now=new Date().toISOString(),checks={build:'output/release/final-lap-nitro-build.json',
 candidate:'output/release/final-lap-nitro/candidate/verification.json',candidateAssets:'output/release/final-lap-nitro-candidate-assets.json',
 public:'output/release/final-lap-nitro/public/verification.json',publicAssets:'output/release/final-lap-nitro-public-assets.json'};
const next={...previous,version:m.version,previousVersion:previous.version,stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,
 indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',verifiedUrl:m.publicUrl,
 assetBase:m.assetBase,homeUIAssetManifest:m.assetBase,changedCount:m.changedCount,verifiedChangedAssets:publicAssets.verified,
 publishedAt:now,verifiedAt:now,publicationVerifiedAt:now,publicWebVerified:true,typecheckPassed:true,buildFinished:true,
 publicAssetsCheck:checks.publicAssets,deployedArchives:[...(previous.deployedArchives||[]),{archive:m.archive,hash:m.archiveHash}],
 finalLapNotice:{trigger:'player crosses the penultimate lap finish gate',italic:true,upperExit:'left',lowerExit:'right',
  particlesAndSpeedStreaks:true,holdSeconds:1.5,durationSeconds:2.05,pauseUsesRaceClock:true,resetOnRestart:true,checks},
 rivalNitroJets:{sameTwinBlueExhaustAsPlayer:true,upToFiveCars:true,actualPickupVerified:true,clearedWhenBoostEnds:true,checks},
 implemented:[...previous.implemented,'Final-lap top-screen italic notice with particles, speed streaks and opposing horizontal half-text exits',
  'Twin blue nitro jets for rival supply pickups and simultaneous boosting cars, with finished/destroyed exclusions and cleanup']};
fs.writeFileSync(out+'latest-release.json',JSON.stringify(next,null,2));
fs.writeFileSync(out+'final-lap-nitro-published.json',JSON.stringify({version:m.version,url:m.publicUrl,indexHash:m.indexHash,verifiedAt:now,checks},null,2));
fs.copyFileSync(out+'final-lap-nitro-build.json',out+'final-lap-nitro/build.json');
console.log(JSON.stringify({version:m.version,url:m.publicUrl,verifiedAssets:publicAssets.verified,checks}));
