const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'output/car-trial');
const release=JSON.parse(fs.readFileSync(path.resolve(root,process.argv[2]||'output/release/latest-release.json')));
const base=fs.readFileSync(path.join(folder,'production-base.html'),'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(hash(base),release.indexHash,'Production baseline changed; fetch and inspect the current release first');
const scripts=['storage.js','planar.js','boot.js'].map(name=>fs.readFileSync(path.join(__dirname,'car-trial',name),'utf8'));
let html=base.replace(/<title>.*?<\/title>/,'<title>14 车全解锁试玩｜极速漂移</title>');
const marker='<meta name="national-drift-entry" content="isolated-fourteen-car-trial">';
html=html.replace(/<head>/i,'<head>\n'+marker+'\n<script>\n'+scripts.join('\n')+'\n</script>');
// Failure to isolate storage must never fall back to the ordinary game's save.
let bootCount=0;html=html.replace(/System\.import\(('\.\/index\.[^']+\.js')\)/g,(_match,entry)=>{bootCount++;return '(window.DriftCarTrial?.isolationReady ? System.import('+entry+') : Promise.reject(new Error("Independent trial storage unavailable")))';});
assert.equal(bootCount,1);assert(html.indexOf('const prefix =')<html.indexOf('<!-- drift-home:start -->'));
fs.writeFileSync(path.join(folder,'cars-trial.html'),html);
const manifest={version:'20261115-car-order-ammo-trial',publicVersion:'20261115-car-order-ammo',sourceRelease:release.version,productionIndexHash:release.indexHash,file:'cars-trial.html',hash:hash(html),bytes:Buffer.byteLength(html),namespace:'national-drift-car-trial-v1/',cars:14,planarProjection:true,planarShadowsDefault:true,shadowToggle:true,publicUrl:'https://play.powerboth.com/national-drift/cars-trial.html',productionUrl:release.verifiedUrl||release.publicUrl};
fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest));
