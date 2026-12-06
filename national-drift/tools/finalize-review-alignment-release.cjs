const fs=require('node:fs'),path=require('node:path'),out=path.resolve(__dirname,'../output/release');
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
const m=read('review-alignment-build.json'),assets=read('review-alignment-public-assets.json'),check=read('review-alignment-game/review-alignment-check.json'),previous=read('source-backup-review-alignment/latest-release.json');
const video=JSON.parse(fs.readFileSync(path.resolve('output/video/review-alignment-20261114/video-info.json'),'utf8')),comparison=JSON.parse(fs.readFileSync(path.resolve('output/video/review-alignment-20261114/comparison-info.json'),'utf8'));
const url='https://play.powerboth.com/national-drift/?v='+m.version;
if(assets.failed.length||assets.verified!==m.candidateCount||check.failures.length||check.url!==url||!video.decodeVerified||!comparison.decodeVerified||video.url!==url)throw Error('Public tests, assets or recording verification incomplete');
const now=new Date().toISOString(),result={...previous,version:m.version,previousVersion:previous.version,previousRecordedVersion:previous.version,preTaskVersion:previous.version,
 stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',preTaskBackup:m.stage+'/backup',verifiedUrl:url,
 reviewUrl:'https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?v='+m.version+'&screen=workshop',
 guideUrl:'https://play.powerboth.com/national-drift/docs/National-Drift-%E7%AD%96%E5%88%92%E6%A1%88.html?v='+m.version+'#review-alignment-release',
 revision:'four-priority-review-alignment-fixes',publishedAt:now,publicationVerifiedAt:now,typecheckPassed:true,buildFinished:true,buildPath:m.buildPath,publicWebVerified:true,publicAssetsCheck:'output/release/review-alignment-public-assets.json',homeUIAssetManifest:m.assetBase,
 implemented:[...new Set([...previous.implemented,'approved whole-edge fire cube size, half the previous implemented edge; correctly grounded cube bottoms',
 'persistent charred player and AI wrecks reuse original models and one shared material; normal paint restored on restart',
 'left car indicators show next-tier positive and negative stat previews without additional number labels',
 'successful upgrade commits forecast to solid bars immediately, then reveals the next forecast without retraction or transient green flash'])],
 pixelExplosion:{...previous.pixelExplosion,approvedWholeEdgeLength:true,initialCubeEdgeMetres:[.105,.255],edgeRelativeToPrevious:.5,persistentCharredWrecks:true,reusedCarNodes:true,oneSharedWreckMaterial:true,restartRestoresPaint:true},
 workshop:{...previous.workshop,homeBase:m.assetBase,leftCarNextTierPreview:true,negativeTradeoffPreview:true,immediateSolidUpgradeHandover:true,previewRevealDelayMs:280,previewRevealDurationMs:550,maxTierStopsPreview:true,failedSaveDoesNotAdvancePreview:true},
 reviewAlignment:{scope:['cube size','charred wrecks','left car upgrade forecast','instant solid handover'],check:'output/release/review-alignment-game/review-alignment-check.json',
  releaseRecording:video.file,comparisonRecording:comparison.file,recordingSeconds:video.duration,comparisonSeconds:comparison.duration,disposableRecordingSave:true}
};
fs.writeFileSync(path.join(out,'latest-release.json'),JSON.stringify(result,null,2));fs.writeFileSync(path.join(out,'review-alignment-published.json'),JSON.stringify({version:m.version,url,indexHash:m.indexHash,verifiedAt:now,video:video.file,comparison:comparison.file},null,2));console.log(JSON.stringify({version:m.version,url,verifiedFiles:assets.verified,publicTest:true,video:video.file,comparison:comparison.file},null,2));
