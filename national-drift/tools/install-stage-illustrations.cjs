const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const manifest=JSON.parse(fs.readFileSync('output/art/stage-illustrations/prompts.json','utf8').replace(/^\uFEFF/,''));
for(const asset of manifest.assets){
 const source=path.join('C:/Users/wang/.codex/generated_images/01a1dad2-5c0f-77d1-85fa-43fa8bcd3c72',asset.source);
 fs.copyFileSync(source,asset.file);
 const template=JSON.parse(fs.readFileSync('assets/resources/track-art/'+asset.key+'.png.meta','utf8'));
 const uuid=fs.existsSync(asset.file+'.meta')?JSON.parse(fs.readFileSync(asset.file+'.meta','utf8')).uuid:crypto.randomUUID();
 const meta=JSON.parse(JSON.stringify(template).split(template.uuid).join(uuid));
 for(const part of Object.values(meta.subMetas))part.displayName=asset.key+'-illustration-v1';
 fs.writeFileSync(asset.file+'.meta',JSON.stringify(meta,null,2)+'\n');
 console.log('Installed '+asset.file);
}
