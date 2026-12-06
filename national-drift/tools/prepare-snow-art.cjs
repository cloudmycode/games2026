const fs=require('node:fs'),crypto=require('node:crypto');
const source='C:/Users/wang/.codex/generated_images/01a1dad2-5c0f-77d1-85fa-43fa8bcd3c72/exec-d86e04af-5656-4ff8-bd2e-752c36a98f52.png',file='assets/resources/track-art/snow-illustration-v1.png';
fs.copyFileSync(source,file);
const old=JSON.parse(fs.readFileSync('assets/resources/track-art/oasis-illustration-v1.png.meta','utf8')),uuid=old.uuid;
const meta=JSON.parse(JSON.stringify(old).split(uuid).join(fs.existsSync(file+'.meta')?JSON.parse(fs.readFileSync(file+'.meta','utf8')).uuid:crypto.randomUUID()));
for(const part of Object.values(meta.subMetas))part.displayName='snow-illustration-v1';
fs.writeFileSync(file+'.meta',JSON.stringify(meta,null,2)+'\n');
for(const name of ['SnowCourse','SnowLayout','SnowScenery'])if(!fs.existsSync('assets/scripts/'+name+'.ts.meta'))fs.writeFileSync('assets/scripts/'+name+'.ts.meta',JSON.stringify({ver:'4.0.24',importer:'typescript',imported:true,uuid:crypto.randomUUID(),files:[],subMetas:{},userData:{}},null,2));
console.log('Installed Cedar Lake formal illustration');
