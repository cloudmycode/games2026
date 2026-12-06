const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const adb='C:/Users/wang/AppData/Local/Android/Sdk/platform-tools/adb.exe',device='emulator-5554';
const out=path.resolve('output/android-effects-economy-20261115',process.argv[2]||'fx-before');fs.mkdirSync(out,{recursive:true});
const run=(...a)=>execFileSync(adb,['-s',device,...a],{encoding:'utf8',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 run('install','-r',path.resolve('build/android/proj/build/CocosGame/outputs/apk/debug/CocosGame-debug.apk'));
 run('shell','am','force-stop','com.nationaldrift.prototype');run('shell','am','start','-W','-n','com.nationaldrift.prototype/com.cocos.game.AppActivity');
 const pid=run('shell','pidof','com.nationaldrift.prototype').trim(),samples=[];let log='';
 for(let i=0;i<180&&samples.length<5;i++){
  log=run('logcat','-d','--pid='+pid,'-t','1800');
  for(const line of log.split('\n').filter(x=>x.includes('FX-PROBE '))){
   const sample=JSON.parse(line.slice(line.indexOf('FX-PROBE ')+9));if(samples.some(x=>x.stage===sample.stage))continue;
   const filename='stage-'+sample.stage+'.png',remote='/sdcard/Download/drift-fx-stage-'+sample.stage+'.png';
   run('shell','screencap','-p',remote);run('pull',remote,path.join(out,filename));samples.push({...sample,screenshot:filename});console.log(JSON.stringify(sample));
  }
  await pause(200);
 }
 fs.writeFileSync(path.join(out,'logcat.txt'),log);fs.writeFileSync(path.join(out,'samples.json'),JSON.stringify(samples,null,2));run('shell','am','force-stop','com.nationaldrift.prototype');
 if(samples.length!==5)throw Error('Incomplete native effects fixture: '+samples.length+' stages; see logcat.txt');
 for(const [stage,key]of [[1,'jet'],[2,'gun'],[3,'wreck'],[4,'gun']]){const mesh=samples.find(s=>s.stage===stage)[key];if(!mesh.active||!mesh.ia||mesh.ia.indexCount!==mesh.indices||mesh.ia.vertexCount!==mesh.vertices||mesh.indices===0)throw Error('Native draw submission missing: '+stage+'/'+key)}
 console.log('PASS visible native draw submissions: blue nitro, enlarged handgun bullets, wreck particles, weapon blast.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
