/* Guard the two-step deployment with the actual browser regression reports. */
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root='output/release/',dir=root+'eight-maps/',read=n=>JSON.parse(fs.readFileSync(n,'utf8')),m=read(root+'eight-maps-build.json'),phase=process.argv[2],host='root@39.105.229.91',base='/home/website/play.powerboth.com/';
const ssh=command=>execFileSync('ssh',['-o','BatchMode=yes','-o','ConnectTimeout=15',host,command],{encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true});
const reportFile=dir+'deployment.json';let d=fs.existsSync(reportFile)?read(reportFile):{version:m.version};
if(d.version!==m.version){assert.equal(phase,'stage');fs.copyFileSync(reportFile,dir+'deployment-'+d.version+'.json');d={version:m.version};}
function runtime(label){const p=read(dir+label+'/check.json');assert.equal(p.release,m.version);assert.equal(p.productionMapGrowth.length,5);assert.equal(p.allEightScenes.length,8);assert.equal(p.migrations.length,3);assert(p.reloadByteIdentical&&p.oldAssetsAndScoresPreserved);assert(p.horizontalScroll&&Object.values(p.horizontalScroll).every(v=>v===true));assert.deepEqual(p.failures,[]);return p;}
function log(label,text){fs.writeFileSync(dir+label+'.log',text);}
if(phase==='stage'){
 runtime('local');const file='temp/rollback-'+m.version+'.sh';
 const rollback=`set -eu
live=${m.remote}
stage=${m.stage}
test "$(sha256sum "$stage/backup/index.html" | cut -d ' ' -f 1)" = ${m.previousIndexHash}
test "$(sha256sum "$live/index.html" | cut -d ' ' -f 1)" = ${m.indexHash}
if test -f "$stage/backup/home-ui/manifest.json"; then cp -p "$stage/backup/home-ui/manifest.json" "$live/home-ui/manifest.json"; fi
cp -p "$stage/backup/index.html" "$live/.index.rollback-${m.version}.tmp"
mv "$live/.index.rollback-${m.version}.tmp" "$live/index.html"
test "$(sha256sum "$live/index.html" | cut -d ' ' -f 1)" = ${m.previousIndexHash}
printf 'Restored previous release entry; all versioned assets retained.\\n'
`;
 fs.writeFileSync(file,rollback);execFileSync('scp',['-o','BatchMode=yes','-o','ConnectTimeout=15',file,host+':'+base+'rollback-'+m.version+'.sh'],{stdio:'inherit',windowsHide:true});
 log('stage',ssh('bash '+base+'stage-'+m.version+'.sh'));
 ssh('cp '+base+'rollback-'+m.version+'.sh '+m.stage+'/rollback.sh && bash -n '+m.stage+'/rollback.sh');
 d.stagedAt=new Date().toISOString();d.rollbackScriptHash=crypto.createHash('sha256').update(rollback).digest('hex');d.rollbackScript=m.stage+'/rollback.sh';
}else if(phase==='commit'){
 runtime('local');const p=runtime('candidate');assert.equal(p.url,m.candidateUrl);const a=read(root+'eight-maps-candidate-assets.json');assert.equal(a.verified,m.changedCount);assert.deepEqual(a.failed,[]);assert(a.reviewUnchanged);
 log('commit',ssh('bash '+base+'commit-'+m.version+'.sh'));d.committedAt=new Date().toISOString();d.atomicSwitch=true;
}else if(phase==='verify'){
 const lines=ssh('sha256sum '+m.remote+'/index.html '+m.stage+'/backup/index.html '+m.stage+'/rollback.sh && bash -n '+m.stage+'/rollback.sh').trim().split('\n');
 const hashes=lines.map(v=>v.split(/\s+/)[0]);assert.equal(hashes[0],m.indexHash);assert.equal(hashes[1],m.previousIndexHash);assert.equal(hashes[2],d.rollbackScriptHash);
 d.liveIndexHash=hashes[0];d.backupIndexHash=hashes[1];d.rollbackScriptVerified=true;d.verifiedAt=new Date().toISOString();
}else throw Error('Expected stage, commit or verify');
fs.writeFileSync(reportFile,JSON.stringify(d,null,2));console.log(JSON.stringify({phase,version:m.version,...d}));
