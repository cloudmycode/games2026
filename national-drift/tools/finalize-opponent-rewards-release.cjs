const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out='output/release/',read=name=>JSON.parse(fs.readFileSync(out+name,'utf8'));
const m=read('opponent-rewards-build.json'),previous=read('source-backup-opponent-rewards/latest-release.json');
const candidateAssets=read('opponent-rewards-candidate-assets.json'),publicAssets=read('opponent-rewards-public-assets.json');
const candidate=read('opponent-rewards/candidate/verification.json'),live=read('opponent-rewards/public/verification.json');
for(const report of [candidateAssets,publicAssets]){assert.equal(report.verified,m.changedCount);assert.deepEqual(report.failed,[]);assert(report.reviewUnchanged);}
assert.equal(publicAssets.url,m.publicUrl);
assert(candidate.url.startsWith(m.candidateUrl));assert.equal(live.url,m.publicUrl);
for(const check of [candidate,live]){
 assert.deepEqual(check.failures,[]);assert.equal(check.captures.length,3);
 assert.equal(new Set(check.grid.slice(1).map(r=>r.paint)).size,4);
 assert(check.grid.slice(1).every(r=>['jifeng','leiting'].includes(r.model)&&r.paint!=='lime'));
 for(const item of check.layout){const ratio=item.canvas.display.width/item.canvas.display.height;assert(Math.abs(ratio-item.canvas.w/item.canvas.h)<.01);assert(Math.abs(ratio-item.viewport.aspect)<.01);}
}
const now=new Date().toISOString(),checks={
 build:'output/release/opponent-rewards-build.json',
 candidate:'output/release/opponent-rewards/candidate/verification.json',
 candidateAssets:'output/release/opponent-rewards-candidate-assets.json',
 public:'output/release/opponent-rewards/public/verification.json',
 publicAssets:'output/release/opponent-rewards-public-assets.json',
};
const next={...previous,version:m.version,previousVersion:previous.version,stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,
 indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',verifiedUrl:m.publicUrl,
 assetBase:m.assetBase,homeUIAssetManifest:m.assetBase,changedCount:m.changedCount,verifiedChangedAssets:publicAssets.verified,
 publishedAt:now,verifiedAt:now,publicationVerifiedAt:now,publicWebVerified:true,typecheckPassed:true,buildFinished:true,
 publicAssetsCheck:checks.publicAssets,workshop:{...previous.workshop,homeBase:m.assetBase},
 deployedArchives:[...(previous.deployedArchives||[]),{archive:m.archive,hash:m.archiveHash}],
 opponentAppearance:{baseline:'highest unlocked model',tierOffsets:[1,2],capAtHighestModel:true,paintCount:9,
  distinctGridPaints:true,avoidPlayerPaint:true,rerollOnRestart:true},
 resultPresentation:{...previous.resultPresentation,unlockCanvasFollowsLayout:true,uniformModelScaling:true,
  modelSpans:{weapon:4.4,tires:2.35,nitro:2.6},nitroDisplayTiltRadians:-.34},
 opponentRewardsChecks:checks,
 implemented:[...previous.implemented,
  'Random rival models one or two tiers above highest unlocked car, capped at the top tier',
  'Nine atlas-based car paints with distinct grid colors that avoid the player paint',
  'Smaller tire and nitro unlock previews with responsive, unstretched rendering',
  'Approved slanted nitro bottle reward presentation'],
};
fs.writeFileSync(out+'latest-release.json',JSON.stringify(next,null,2));
fs.writeFileSync(out+'opponent-rewards-published.json',JSON.stringify({version:m.version,url:m.publicUrl,indexHash:m.indexHash,verifiedAt:now,checks},null,2));
fs.copyFileSync(out+'opponent-rewards-build.json',out+'opponent-rewards/build.json');
console.log(JSON.stringify({version:m.version,url:m.publicUrl,verifiedAssets:publicAssets.verified,checks}));
