const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
(async()=>{
 const manifest=process.argv.find(v=>v.startsWith('--manifest='))?.slice(11)||'simple-racer-cars-build.json',prefix=manifest.replace(/-build\.json$/,''),m=JSON.parse(fs.readFileSync('output/release/'+manifest)),candidate=process.argv.includes('--candidate'),results=[];let next=0;
 const timeout=Number(process.argv.find(v=>v.startsWith('--timeout='))?.slice(10)||30000),workers=Number(process.argv.find(v=>v.startsWith('--workers='))?.slice(10)||5);assert(timeout>=1000&&timeout<=300000&&workers>=1&&workers<=8);
 async function worker(){while(next<m.changed.length){const f=m.changed[next++],base=f.name==='index.html'&&candidate?m.candidateUrl:'https://play.powerboth.com/national-drift/'+f.name;let error;
  for(let attempt=0;attempt<2;attempt++)try{const r=await fetch(base+'?verify='+m.version,{signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('HTTP '+r.status);const hash=crypto.createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex');assert.equal(hash,f.hash,'SHA-256 mismatch');results.push({name:f.name,verified:true});error=null;break;}catch(e){error=String(e);}
  if(error)results.push({name:f.name,verified:false,error});
 }}
 await Promise.all(Array.from({length:workers},worker));
 const review=await fetch('https://play.powerboth.com/national-drift/docs/review/track-scenes-v1/?verify='+m.version,{signal:AbortSignal.timeout(30000)});assert(review.ok);assert.equal(crypto.createHash('sha256').update(Buffer.from(await review.arrayBuffer())).digest('hex'),m.previousReviewHash);
 const report={checkedAt:new Date().toISOString(),candidate,url:candidate?m.candidateUrl:m.publicUrl,verified:results.filter(r=>r.verified).length,failed:results.filter(r=>!r.verified),reviewUnchanged:true,results};
 fs.writeFileSync('output/release/'+prefix+'-'+(candidate?'candidate':'public')+'-assets.json',JSON.stringify(report,null,2));console.log(JSON.stringify({verified:report.verified,failed:report.failed,candidate,reviewUnchanged:true}));if(report.failed.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
