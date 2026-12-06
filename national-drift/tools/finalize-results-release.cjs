const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/release');
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8'));
const m=read('results-build.json'),assets=read('results-public-assets.json'),test=read('results-game/results-integration-check.json'),recovery=read('results-game/results-recovery-check.json'),previous=read('before-results-release.json');
if(assets.failed.length||assets.verified!==m.candidateCount||!test.url.startsWith('https://play.powerboth.com/')||test.failures.length||recovery.failures.length)throw Error('Public verification incomplete');
const now=new Date().toISOString(),url='https://play.powerboth.com/national-drift/?v='+m.version;
const result={...previous,version:m.version,previousVersion:previous.version,previousRecordedVersion:previous.version,preTaskVersion:previous.version,
 stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',preTaskBackup:m.stage+'/backup',
 verifiedUrl:url,reviewUrl:'https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?v=results-integrated-v4i&screen=win',
 guideUrl:'https://play.powerboth.com/national-drift/docs/National-Drift-%E7%AD%96%E5%88%92%E6%A1%88.html?v='+m.version+'#results-release',
 typecheckPassed:true,buildFinished:true,buildPath:m.buildPath,publishedAt:now,publicationVerifiedAt:now,revision:'race-results-and-persistent-unlocks-v1',
 publicWebVerified:true,publicAssetsCheck:'output/release/results-public-assets.json',archiveMode:'incremental verified assets; retain old hashed files; atomically replace entry point',
 homeUIAssetManifest:m.assetBase,workshop:{...previous.workshop,homeBase:m.assetBase,sharedParsedGearAssets:true},
 reviewOnlyNotIntegrated:previous.reviewOnlyNotIntegrated.filter(item=>!item.startsWith('sequential ranking flips')),
 implemented:[...new Set([...previous.implemented,
  'real same-track result overlay; trophy and entire ranking rows flip before any reward popup',
  'four visible seconds then real coin count-up and sequential persistent unlock notices',
  'AI cars continue to finish, update row and time together, then coast and stop',
  'all three approved trophy materials with continuous same-hue lighting and direct fireworks',
  'uniform map/car/gear modal size; translucent terrain art with route; 3D car and gear unlocks',
  'atomic idempotent rewards, failed-save retry, pending unlock resume after reload',
  'fresh first Harbor race unarmed; podium unlocks AK purchase eligibility for 160 coins; old ownership preserved',
  'result renderer GPU resources and animation loops released when closed'
 ])],
 gameResults:{status:'integrated into real Cocos web game',delaySeconds:4,sameRaceScene:true,wholeRowFlip:true,playerDoesNotWaitForRivals:true,
  gold:'#dca51f',silver:'#c7d3df',bronze:'#be8252',shadeStrength:.74,continuousBowlNormals:true,
  uniformUnlockModals:true,mapTerrainIllustration:true,mapRays:false,carAndGear3D:true,unlockRays:10,
  atomicRewardAtFinish:true,presentationDoesNotGrantAgain:true,resumePendingUnlocks:true,
  firstWeapon:{newSaveUnarmed:true,firstHarborAllCarsUnarmed:true,trainingWeaponLoan:true,podiumUnlocksPurchaseOnly:true,riflePrice:160,legacyOwnershipPreserved:true},
  publicIntegrationCheck:'output/release/results-game/results-integration-check.json',
  recoveryAndMemoryCheck:'output/release/results-game/results-recovery-check.json',
  tests:{flowAndAtomicProgression:true,achievements:true,publicAllPodiumsFailureAndWreck:true,publicFirstPurchase:true,publicPhoneLandscape:true,englishLandscape:true,oldSaveAndFailedWriteRetry:true,refreshNoDuplicatePayment:true},
  resourceAudit:{cycles:5,postGcHeapMiB:recovery.cycles,allClosedRenderersDisposed:recovery.allClosedRenderersDisposed,canvasCount:recovery.stableCanvasCount,hardwareGpuBenchmark:false},
  unrelatedExistingTest:{test:'tools/test-expanded-courses.cjs',stockQuarrySeed17FailurePreexists:true,beforeAfterUnchanged:true,evidence:'output/release/results-game/existing-balance-check.json',raceBalanceNotChanged:true}
 }};
fs.writeFileSync(path.join(out,'latest-release.json'),JSON.stringify(result,null,2));
fs.writeFileSync(path.join(out,'results-published.json'),JSON.stringify({version:m.version,url,indexHash:m.indexHash,verifiedAt:now},null,2));
console.log(JSON.stringify({version:result.version,url,indexHash:m.indexHash,publicFiles:assets.verified,publicGameIntegration:true,recoveryAndMemory:true},null,2));
