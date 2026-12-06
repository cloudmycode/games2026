const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/release/eight-maps'),version='20261115-eight-maps-scroll-v2';
fs.mkdirSync(out,{recursive:true});
const previous=JSON.parse(fs.readFileSync(path.join(root,'output/release/latest-release.json'),'utf8'));
if(previous.version!=='20261115-car-order-ammo')throw Error('Inspect the changed published baseline before preparing this release');
const remoteIndex=execFileSync('ssh',['-o','BatchMode=yes','-o','ConnectTimeout=15','root@39.105.229.91','cat /home/website/play.powerboth.com/public/national-drift/index.html'],{maxBuffer:1024*1024});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');if(hash(remoteIndex)!==previous.indexHash)throw Error('Live entry changed');
fs.writeFileSync(path.join(out,'previous-index.html'),remoteIndex);
fs.writeFileSync(path.join(out,'previous-release.json'),JSON.stringify(previous,null,2));
fs.copyFileSync(path.join(root,'output/release/car-order-build.json'),path.join(out,'previous-build.json'));
const backup=path.join(out,'source-snapshot');if(!fs.existsSync(backup)){
 fs.mkdirSync(backup);for(const name of ['assets','settings'])fs.cpSync(path.join(root,name),path.join(backup,name),{recursive:true});
 for(const name of ['package.json','tsconfig.json'])fs.copyFileSync(path.join(root,name),path.join(backup,name));
}
const config=JSON.parse(fs.readFileSync(path.join(root,'tools/web-build-car-order.json'),'utf8'));config.taskName='Eight maps production release';config.outputName='web-eight-maps-release';config.debug=false;
fs.writeFileSync(path.join(root,'tools/web-build-eight-maps.json'),JSON.stringify(config,null,2));
const release=JSON.parse(fs.readFileSync(path.join(root,'tools/car-order-release.json'),'utf8'));
Object.assign(release,{version,buildPath:'build/web-eight-maps-release',previousRelease:'output/release/eight-maps/previous-release.json',previousManifest:'output/release/eight-maps/previous-build.json',manifest:'eight-maps-build.json'});
fs.writeFileSync(path.join(root,'tools/eight-maps-release.json'),JSON.stringify(release,null,2));
fs.writeFileSync(path.join(out,'preparation.json'),JSON.stringify({version,previousVersion:previous.version,previousIndexHash:previous.indexHash,sourceSnapshot:backup,buildConfig:'tools/web-build-eight-maps.json',preparedAt:new Date().toISOString()},null,2));
console.log(JSON.stringify({version,previousVersion:previous.version,baselineVerified:true,sourceSnapshot:backup}));
