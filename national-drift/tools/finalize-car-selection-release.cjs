const fs=require('node:fs'),assert=require('node:assert/strict');
const out='output/release/',read=name=>JSON.parse(fs.readFileSync(out+name,'utf8'));
const m=read('car-selection-build.json'),previous=read('source-backup-car-selection/latest-release.json');
const candidateAssets=read('car-selection-candidate-assets.json'),publicAssets=read('car-selection-public-assets.json');
const candidate=read('car-selection/candidate/verification.json'),live=read('car-selection/public/verification.json');
for(const report of [candidateAssets,publicAssets]){assert.equal(report.verified,m.changedCount);assert.deepEqual(report.failed,[]);assert(report.reviewUnchanged);}
assert.equal(publicAssets.url,m.publicUrl);assert(candidate.url.startsWith(m.candidateUrl));assert.equal(live.url,m.publicUrl);
for(const check of [candidate,live]){
 assert.deepEqual(check.failures,[]);assert.equal(check.purchases.length,3);assert.equal(check.races.length,5);
 for(const p of check.purchases){assert.equal(p.selected,p.id);assert.equal(p.sim,p.id);assert(p.nativeMeshMatches);assert.equal(p.wheelCount,4);}
 for(const r of check.races){assert.equal(r.sim,r.selected);assert(r.nativeMeshMatches);assert(Math.abs(r.maxSpeed*3.6-r.displaySpeed)<.001);}
 assert(check.reloadPreservesSelection&&check.ownedSelectionNoCharge&&check.previewDoesNotEquip);
}
const now=new Date().toISOString(),checks={build:'output/release/car-selection-build.json',local:'output/release/car-selection/local/verification.json',
 candidate:'output/release/car-selection/candidate/verification.json',candidateAssets:'output/release/car-selection-candidate-assets.json',
 public:'output/release/car-selection/public/verification.json',publicAssets:'output/release/car-selection-public-assets.json'};
const next={...previous,version:m.version,previousVersion:previous.version,stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,
 indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',verifiedUrl:m.publicUrl,
 assetBase:m.assetBase,homeUIAssetManifest:m.assetBase,changedCount:m.changedCount,verifiedChangedAssets:publicAssets.verified,
 publishedAt:now,verifiedAt:now,publicationVerifiedAt:now,publicWebVerified:true,typecheckPassed:true,buildFinished:true,
 publicAssetsCheck:checks.publicAssets,workshop:{...previous.workshop,homeBase:m.assetBase},
 deployedArchives:[...(previous.deployedArchives||[]),{archive:m.archive,hash:m.archiveHash}],
 carPurchaseSelection:{purchaseAutoSelects:true,atomicPurchaseAndSelection:true,raceModelAndPhysicsSynchronized:true,
  ownedSelectionNoCharge:true,previewDoesNotEquip:true,reloadPreservesSelection:true,threeModelsAndTracksVerified:true,checks},
 implemented:[...previous.implemented,'Garage purchase atomically selects the new car and updates the actual race mesh and physics',
  'Clear buy-and-select action; owned-car selection, preview isolation and reload persistence verified']};
fs.writeFileSync(out+'latest-release.json',JSON.stringify(next,null,2));
fs.writeFileSync(out+'car-selection-published.json',JSON.stringify({version:m.version,url:m.publicUrl,indexHash:m.indexHash,verifiedAt:now,checks},null,2));
fs.copyFileSync(out+'car-selection-build.json',out+'car-selection/build.json');
console.log(JSON.stringify({version:m.version,url:m.publicUrl,verifiedAssets:publicAssets.verified,checks}));
