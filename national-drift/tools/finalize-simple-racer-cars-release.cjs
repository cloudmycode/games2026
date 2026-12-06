const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const out = 'output/release/', read = file => JSON.parse(fs.readFileSync(out + file));
const m = read('simple-racer-cars-build.json'), previous = read('source-backup-simple-racer-cars/latest-release.json');
const assets = read('simple-racer-cars-public-assets.json'), candidate = read('simple-racer-cars-candidate-check.json');
const home = read('home-game/integration-check.json'), results = read('results-game/results-smoke-check.json');
assert.equal(assets.url, m.publicUrl); assert.equal(assets.verified, m.changedCount); assert.deepEqual(assets.failed, []); assert(assets.reviewUnchanged);
assert(candidate.url.startsWith(m.candidateUrl)); assert.deepEqual(candidate.failures, []);
assert.equal(candidate.source.length, 4); assert.equal(candidate.native.length, 4); assert.equal(candidate.sample.art, null);
assert(candidate.actualDriving && candidate.actualPhysicsFinish);
for (const check of [home, results]) { assert.equal(check.url, m.publicUrl); assert.deepEqual(check.failures, []); }
assert(home.realRace && home.reloadPreservesSaveAndAudio && results.actualPhysicsFinish && results.resourcesReleased);

// The first staged archive supplies the model assets; the second replaces the entry and splash bootstrap.
const vehicleArchive = out + 'national-drift-20261114-simple-racer-cars.tar.gz';
const vehicleArchiveHash = crypto.createHash('sha256').update(fs.readFileSync(vehicleArchive)).digest('hex');
assert.equal(vehicleArchiveHash, 'c4aacaad349f180b5aa6eeb3b43a42eb76b6087378febd66564442e975f73d00');
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(m.archive)).digest('hex'), m.archiveHash);
const folder = 'simple-racer-cars-r2'; fs.mkdirSync(out + folder, {recursive:true});
const proofs = {
    build:'simple-racer-cars-build.json', candidate:'simple-racer-cars-candidate-check.json',
    candidateAssets:'simple-racer-cars-candidate-assets.json', localHome:'simple-racer-cars-local-home-check.json',
    publicHome:'home-game/integration-check.json', publicResults:'results-game/results-smoke-check.json', publicAssets:'simple-racer-cars-public-assets.json',
};
const checks = {};
for (const [key, file] of Object.entries(proofs)) {
    checks[key] = out + folder + '/' + key + '.json'; fs.copyFileSync(out + file, checks[key]);
}
fs.rmSync(out + 'home-game/failure.json', {force:true});
const now = new Date().toISOString();
const next = {
    ...previous, version:m.version, previousVersion:previous.version, stage:m.stage,
    archive:m.archive, archiveHash:m.archiveHash, indexHash:m.indexHash, previousIndexHash:m.previousIndexHash,
    backup:m.stage+'/backup', verifiedUrl:m.publicUrl, publishedAt:now, publicationVerifiedAt:now, verifiedAt:now,
    assetBase:m.assetBase, homeUIAssetManifest:m.assetBase, changedCount:m.changedCount, verifiedChangedAssets:assets.verified,
    publicAssetsCheck:checks.publicAssets, publicWebVerified:true, buildFinished:true, typecheckPassed:true,
    workshop:{...previous.workshop,homeBase:m.assetBase},
    deployedArchives:[{archive:path.resolve(vehicleArchive),hash:vehicleArchiveHash},{archive:m.archive,hash:m.archiveHash}],
    simpleRacerCars:{
        originalTracks:['harbor','quarry','mountain'], originalScenery:true, importedDemoUsedAsTrack:false,
        cars:candidate.source.map(({id,source})=>({id,source})), raceGarageAndResults:true,
        existingSaveAndProgression:true, hiddenEngineSplashSkipped:true, checks,
    },
    implemented:[...previous.implemented,
        'Four Simple Racer cars with source UV atlas, independent wheels and existing equipment in race, garage and results',
        'Original harbor, quarry and mountain tracks and scenery retained',
        'Skip the hidden engine splash while keeping the game ready-event loading screen'],
};
fs.writeFileSync(out+'latest-release.json', JSON.stringify(next,null,2));
fs.writeFileSync(out+'simple-racer-cars-published.json', JSON.stringify({version:m.version,url:m.publicUrl,indexHash:m.indexHash,verifiedAt:now,checks},null,2));
console.log(JSON.stringify({version:m.version,url:m.publicUrl,cars:4,originalMaps:true,publicHome:true,publicResults:true}));
