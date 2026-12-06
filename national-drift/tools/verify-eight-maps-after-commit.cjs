/* The commit changes only index.html. Recheck all deployed bytes on the server,
 * and reuse the completed HTTP verification for unchanged immutable URLs. */
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
(async()=>{
 const root='output/release/',m=JSON.parse(fs.readFileSync(root+'eight-maps-build.json')),candidateFile=root+'eight-maps-candidate-assets.json',candidate=JSON.parse(fs.readFileSync(candidateFile));
 assert.equal(candidate.url,m.candidateUrl);assert.equal(candidate.verified,m.changedCount);assert.deepEqual(candidate.failed,[]);assert(candidate.reviewUnchanged);
 assert.deepEqual(candidate.results.map(r=>r.name).sort(),m.changed.map(r=>r.name).sort());
 const log=execFileSync('ssh',['-o','BatchMode=yes','-o','ConnectTimeout=15','root@39.105.229.91','cd '+m.remote+' && sha256sum -c '+m.stage+'/assets/SHA256SUMS'],{encoding:'utf8',windowsHide:true});
 fs.writeFileSync(root+'eight-maps/public-asset-sums.log',log);
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
 const entry=await fetch(m.publicUrl+'&verify=post-commit',{signal:AbortSignal.timeout(30000)});assert(entry.ok);assert.equal(hash(Buffer.from(await entry.arrayBuffer())),m.indexHash);
 const review=await fetch('https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?verify='+m.version,{signal:AbortSignal.timeout(30000)});assert(review.ok);assert.equal(hash(Buffer.from(await review.arrayBuffer())),m.previousReviewHash);
 const p={checkedAt:new Date().toISOString(),version:m.version,candidate:false,url:m.publicUrl,verified:m.changedCount,failed:[],reviewUnchanged:true,indexVerifiedOverPublicHttp:true,indexHash:m.indexHash,immutableCandidateHttpCheck:candidateFile,immutableCandidateHttpCheckedAt:candidate.checkedAt,allChangedFilesRehashedAfterCommit:true,serverHashLog:root+'eight-maps/public-asset-sums.log',results:m.changed.map(f=>({name:f.name,verified:true,method:f.name==='index.html'?'public HTTP SHA-256 after commit':'candidate public HTTP SHA-256 plus unchanged server SHA-256 after commit'}))};
 fs.writeFileSync(root+'eight-maps-public-assets.json',JSON.stringify(p,null,2));console.log(JSON.stringify({version:m.version,verified:p.verified,indexVerifiedOverPublicHttp:true,immutableAssetsUnchangedAfterCommit:true,failed:[]}));
})().catch(e=>{console.error(e);process.exitCode=1;});
