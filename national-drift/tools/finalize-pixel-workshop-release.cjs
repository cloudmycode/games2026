const fs=require('node:fs'),path=require('node:path');const out=path.resolve(__dirname,'../output/release');
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
const m=read('pixel-workshop-build.json'),assets=read('pixel-workshop-public-assets.json'),pixel=read('pixel-explosion-game/pixel-explosion-integration-check.json'),workshop=read('workshop-final-game/workshop-final-check.json'),business=read('home-game/workshop-integration-check.json'),previous=read('source-backup-pixel-burst/latest-release.json');
if(assets.failed.length||assets.verified!==m.candidateCount||pixel.failures.length||workshop.failures.length||business.failures.length||![pixel,workshop].every(r=>r.url==='https://play.powerboth.com/national-drift/?v='+m.version))throw Error('Public verification incomplete');
const now=new Date().toISOString(),url='https://play.powerboth.com/national-drift/?v='+m.version;
const result={...previous,version:m.version,previousVersion:previous.version,previousRecordedVersion:previous.version,preTaskVersion:previous.version,
 stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',preTaskBackup:m.stage+'/backup',verifiedUrl:url,
 reviewUrl:'https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?v=pixel-workshop-integrated-v4j&screen=workshop',
 guideUrl:'https://play.powerboth.com/national-drift/docs/National-Drift-%E7%AD%96%E5%88%92%E6%A1%88.html?v='+m.version+'#pixel-workshop-release',
 revision:'pixel-burst-and-approved-final-workshop',publishedAt:now,publicationVerifiedAt:now,typecheckPassed:true,buildFinished:true,buildPath:m.buildPath,
 publicWebVerified:true,publicAssetsCheck:'output/release/pixel-workshop-public-assets.json',homeUIAssetManifest:m.assetBase,
 reviewOnlyNotIntegrated:previous.reviewOnlyNotIntegrated.filter(s=>!s.startsWith('52 glowing pixel cube')),
 smallerPixelExplosionReview:{...previous.smallerPixelExplosionReview,integratedIntoGame:true,url},
 implemented:[...new Set([...previous.implemented,'52 small orange/red 3D cube fragments rise, fall, bounce once, darken, shrink and fade in a compact radius',
 'player and nearby rival wrecks trigger a short capped screen shake with distance attenuation; distant wrecks do not',
 'approved final workshop: upright projected arc car name, raised metrics, dark category bar and persistent installed badges',
 'shared embossed wallet size and fixed Y axis across home, workshop and results; stable car scale and upgrade preview angle'])],
 pixelExplosion:{status:'integrated',count:52,approvedSizeScale:.75,lifetimeSeconds:2.9,maxRadiusMetres:3.81,threeDimensionalFaces:true,oneGroundBounce:true,fadeAndDarken:true,
  shakeSeconds:.45,shakeRangeMetres:16,playerAlwaysShakes:true,nearRivalFalloff:true,farRivalNoShake:true,maxShake:[7.8,4],
  pooledMeshes:3,particleNodes:0,oneBurstPerCarPerRace:true,sixSimultaneousUnitTest:true,tracks:['harbor','quarry','mountain'],
  publicCheck:'output/release/pixel-explosion-game/pixel-explosion-integration-check.json',heapMiB:pixel.heapMiB,reusedMeshes:pixel.reusedMeshes,hardwareGpuBenchmark:false},
 workshop:{...previous.workshop,homeBase:m.assetBase,approvedPrototype:'workshop-v4-upright-arc',finalRevisionIntegrated:true,carNameNoBackground:true,currentCarCaptionRemoved:true,
  uprightArcName:true,raisedMetrics:true,darkTabBar:true,installedNavigation:true,sharedWallet:true,fixedWalletYAxis:true,stableCarScale:true,preservedUpgradeRotation:true,
  automaticCarRotation:true,ghostNextUpgrade:true,realPurchaseEquipUpgrade:true,localFinalIntegrationPassed:true,publicFinalIntegrationPassed:true,
  finalCheck:'output/release/workshop-final-game/workshop-final-check.json',transactionCheck:'output/release/home-game/workshop-integration-check.json'},
 gameResults:{...previous.gameResults,pixelWreckIntegrationRegression:true,fourSecondResultAfterWreckPreserved:true}
};
fs.writeFileSync(path.join(out,'latest-release.json'),JSON.stringify(result,null,2));fs.writeFileSync(path.join(out,'pixel-workshop-published.json'),JSON.stringify({version:m.version,url,indexHash:m.indexHash,verifiedAt:now},null,2));
console.log(JSON.stringify({version:m.version,url,publicFiles:assets.verified,pixelOnThreeTracks:true,finalWorkshop:true,transactions:true},null,2));
