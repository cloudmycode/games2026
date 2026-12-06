/* Isolate the approved weapon release from the separate, in-progress vehicle-speed experiment. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),project=path.join(root,'temp/weapon-release-project'),out=path.join(root,'output/release/weapon-release');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(project,{recursive:true});
const previous=JSON.parse(fs.readFileSync(path.join(root,'output/release/latest-release.json')));
assert.equal(previous.version,'20261114-fourteen-cars-r2','Inspect the newly published baseline before preparing this release');
fs.writeFileSync(path.join(out,'previous-release.json'),JSON.stringify(previous,null,2));
fs.copyFileSync(path.join(root,'output/release/fourteen-cars-build.json'),path.join(out,'previous-build.json'));
for(const dir of ['assets','settings'])fs.cpSync(path.join(root,dir),path.join(project,dir),{recursive:true});
fs.copyFileSync(path.join(root,'package.json'),path.join(project,'package.json'));
// This snapshot was taken after the approved laser/bolt weapons work and before the speed-grade experiment.
const baseline=path.join(root,'output/release/source-backup-speed-grades/assets/scripts');
const restored=[];for(const name of fs.readdirSync(baseline)){
 if(name==='RacePrototype.ts')continue; // Use the new entry-controlled production/trial switch.
 fs.copyFileSync(path.join(baseline,name),path.join(project,'assets/scripts',name));restored.push(name);
}
for(const [name,marker]of [['GunBattle.ts','sniperAimDuration = .45'],['RaceHud.ts','红光瞄准'],['HarborView.ts',"gun.family === 'flame' ? 0"]])assert(fs.readFileSync(path.join(project,'assets/scripts',name),'utf8').includes(marker),name+' missing approved weapon changes');
fs.mkdirSync(path.join(project,'temp'),{recursive:true});
fs.copyFileSync(path.join(root,'tsconfig.json'),path.join(project,'tsconfig.json'));
fs.cpSync(path.join(root,'temp/declarations'),path.join(project,'temp/declarations'),{recursive:true});
fs.copyFileSync(path.join(root,'temp/tsconfig.cocos.json'),path.join(project,'temp/tsconfig.cocos.json'));
const config=JSON.parse(fs.readFileSync(path.join(root,'tools/web-build.json')));config.outputName='web-weapons-release';config.taskName='Approved 13 weapons production and isolated trial';
fs.writeFileSync(path.join(project,'weapon-build.json'),JSON.stringify(config,null,2));
const files={};for(const name of fs.readdirSync(path.join(project,'assets/scripts')).filter(n=>n.endsWith('.ts')))files[name]=crypto.createHash('sha256').update(fs.readFileSync(path.join(project,'assets/scripts',name))).digest('hex');
fs.writeFileSync(path.join(out,'source-snapshot.json'),JSON.stringify({project,previousVersion:previous.version,restoredVehicleBaseline:restored,files,preparedAt:new Date().toISOString()},null,2));
console.log(JSON.stringify({project,build:path.join(project,'build/web-weapons-release'),restoredVehicleBaseline:restored}));
