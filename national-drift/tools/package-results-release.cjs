/* Incremental package: content hashes first, atomic entry-point publish last. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),build=path.join(root,'build/web-home-release'),out=path.join(root,'output/release');
const version='20261114-results',remote='/home/website/play.powerboth.com/public/national-drift';
const previousIndexHash='2fc196672412ab7ca449d81333b47072661738e92aa92a2e497098c856c023bf',previousReviewHash='e8747913efe24c8f34053497dd217db90651a993eb78cf6f186ac607c56d3531';
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const pkg=path.join(out,'results-package-'+version);fs.mkdirSync(path.join(pkg,'assets'),{recursive:true});
const add=(src,name)=>{const dest=path.join(build,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,src),dest);};
add('output/National-Drift-策划案.html','docs/National-Drift-策划案.html');
for(const name of ['result-live-gold.png','result-live-gear-rifle.png','result-live-map-unlock.png','result-phone-en.png'])add('output/release/results-game/'+name,'docs/release/results-game/'+name);
for(const name of ['index.html','review-v4.js'])add('output/review/track-scenes-v1/'+name,'docs/review/track-scenes-v1/'+name);
const index=fs.readFileSync(path.join(build,'index.html'),'utf8'),assetBase=index.match(/DriftHomeAssetBase="([^"]+)"/)[1];
let candidates=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name),name=path.relative(build,f).replaceAll('\\','/');if(e.isDirectory()){if(name.startsWith('home-ui/')&&name.split('/').length===2&&!assetBase.startsWith(name+'/'))continue;walk(f);}else candidates.push({name,hash:hash(fs.readFileSync(f)),size:fs.statSync(f).size});}}walk(build);
const remoteText=execFileSync('ssh',['-o','BatchMode=yes','-o','ConnectTimeout=15','root@39.105.229.91',"cd '"+remote+"' && find . -type f -exec sha256sum {} +"],{encoding:'utf8',maxBuffer:8*1024*1024});
const existing=new Map();for(const line of remoteText.split('\n')){const m=line.match(/^([a-f0-9]{64}) [ *]\.\/(.+)$/);if(m)existing.set(m[2],m[1]);}
if(existing.get('index.html')!==previousIndexHash)throw Error('Formal game changed since baseline; review before publishing.');
if(existing.get('docs/review/track-scenes-v1/index.html')!==previousReviewHash)throw Error('Review changed since baseline; review before publishing.');
const changed=candidates.filter(f=>f.hash!==existing.get(f.name));
for(const f of changed){if(f.name.includes('..')||path.isAbsolute(f.name)||/[\r\n]/.test(f.name))throw Error('Unsafe package path');const dest=path.join(pkg,'assets',f.name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(build,f.name),dest);}
fs.writeFileSync(path.join(pkg,'files.txt'),changed.map(f=>f.name).join('\n')+'\n');
fs.writeFileSync(path.join(pkg,'assets/SHA256SUMS'),changed.map(f=>f.hash+'  '+f.name).join('\n')+'\n');
const manifest={version,buildPath:build,assetBase,remote,stage:'/home/website/play.powerboth.com/.national-drift-results-20261114',previousIndexHash,previousReviewHash,indexHash:hash(Buffer.from(index)),candidateCount:candidates.length,changedCount:changed.length,changedBytes:changed.reduce((n,f)=>n+f.size,0),changed,candidates};
fs.writeFileSync(path.join(out,'results-build.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({assetBase,candidates:candidates.length,changed:changed.length,changedMiB:manifest.changedBytes/1048576,indexHash:manifest.indexHash},null,2));
