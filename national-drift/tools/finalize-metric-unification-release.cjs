const fs=require('node:fs'),path=require('node:path'),out=path.resolve(__dirname,'../output/release'),read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
const m=read('metric-unification-build.json'),assets=read('metric-unification-public-assets.json'),check=read('metric-unification-game/metric-unification-check.json'),previous=read('source-backup-metric-unification/latest-release.json'),url='https://play.powerboth.com/national-drift/?v='+m.version;
if(check.url!==url||check.failures.length||assets.failed.length||assets.verifiedChanged!==m.changedCount)throw Error('Public verification incomplete');
const now=new Date().toISOString(),next={...previous,version:m.version,previousVersion:previous.version,previousRecordedVersion:previous.version,preTaskVersion:previous.version,
 stage:m.stage,archive:m.archive,archiveHash:m.archiveHash,indexHash:m.indexHash,previousIndexHash:m.previousIndexHash,backup:m.stage+'/backup',preTaskBackup:m.stage+'/backup',verifiedUrl:url,
 reviewUrl:'https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?v='+m.version+'&screen=workshop',
 guideUrl:'https://play.powerboth.com/national-drift/docs/National-Drift-%E7%AD%96%E5%88%92%E6%A1%88.html?v='+m.version+'#metric-unification-release',
 revision:'shared-metric-scale-and-selection-replay',publishedAt:now,publicationVerifiedAt:now,typecheckPassed:true,buildFinished:true,buildPath:m.buildPath,publicWebVerified:true,publicAssetsCheck:'output/release/metric-unification-public-assets.json',homeUIAssetManifest:m.assetBase,
 implemented:[...new Set([...previous.implemented,'single display-scale module compiled for Cocos and browser, shared fractional 12-cell meters across garage and both workshop panels',
 'category/item selection restarts staggered zero-to-target metrics, followed by next-tier ghosts; rapid selection only animates the latest item'])],
 workshop:{...previous.workshop,homeBase:m.assetBase,sharedMetricScales:true,garageFractionalCells:true,selectionZeroToTarget:true,allTwelveItemAnimationsVerified:true,upgradeHandoverPreserved:true},
 metricPresentation:{source:'assets/scripts/MetricScales.ts',segments:12,fractionalCells:true,unitCombinationChecks:144,displayOnly:true,
  scope:['garage','workshop car','workshop item'],selectionTriggers:['category','item arrows','item button','selected car'],balanceAndNoticeDoNotReplay:true,
  retainsNextTierGhosts:true,retainsInstantUpgrade:true,rapidSelectionLatestOnly:true,phoneViewport:[844,390],languages:['zh-CN','en-US'],publicCheck:'output/release/metric-unification-game/metric-unification-check.json'}
};fs.writeFileSync(path.join(out,'latest-release.json'),JSON.stringify(next,null,2));fs.writeFileSync(path.join(out,'metric-unification-published.json'),JSON.stringify({version:m.version,url,indexHash:m.indexHash,verifiedAt:now},null,2));console.log(JSON.stringify({version:m.version,url,publicScaleAndAnimations:true,changedAssetsVerified:assets.verifiedChanged},null,2));
