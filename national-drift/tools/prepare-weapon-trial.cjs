/* The published test entry shares approved assets, but every save and setting is namespaced. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),build=path.resolve(process.argv[2]),dir=path.join(__dirname,'weapon-trial');fs.mkdirSync(dir,{recursive:true});
const storage=fs.readFileSync(path.join(__dirname,'car-trial/storage.js'),'utf8').replaceAll('national-drift-car-trial-v1/','national-drift-weapon-trial-v1/').replaceAll('DriftCarTrial','DriftWeaponTrial').replaceAll('Car trial','Weapon trial');
fs.writeFileSync(path.join(dir,'storage.js'),storage);
const boot=fs.readFileSync(path.join(dir,'boot.js'),'utf8');let html=fs.readFileSync(path.join(build,'index.html'),'utf8');
html=html.replace(/<title>.*?<\/title>/,'<title>13款武器测试版｜极速漂移</title>').replace('<head>','<head>\n<meta name="national-drift-entry" content="isolated-weapon-trial">\n<script>\n'+storage+'\n'+boot+'\n</script>');
let gates=0;html=html.replace(/System\.import\(('\.\/index\.[^']+\.js')\)/g,(_m,entry)=>{gates++;return '(window.DriftWeaponTrial?.isolationReady ? System.import('+entry+') : Promise.reject(new Error("Weapon trial storage isolation failed")))';});assert.equal(gates,1);
fs.writeFileSync(path.join(build,'weapons-trial.html'),html);
const metadata=path.resolve(root,process.argv[3]||'output/release/weapon-release/trial-entry.json');fs.mkdirSync(path.dirname(metadata),{recursive:true});fs.writeFileSync(metadata,JSON.stringify({namespace:'national-drift-weapon-trial-v1/',file:'weapons-trial.html',hash:crypto.createHash('sha256').update(html).digest('hex'),allThirteenOwned:true,productionSaveKeyUnchanged:true},null,2));
console.log('Prepared isolated 13-weapon trial entry.');
