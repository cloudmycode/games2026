const fs=require('node:fs'),path=require('node:path'),wallet=require('./review/shared-wallet.cjs');
module.exports=function(){
 const root=path.resolve(__dirname,'..'),dir=path.join(__dirname,'home-front/results'),read=name=>fs.readFileSync(path.join(dir,name),'utf8'),files={};
 files['results/results.js']=read('results.js').replace('__RESULT_HTML__',()=>JSON.stringify(read('results.html'))).replace('__RESULT_EFFECTS__',()=>read('effects.js').replaceAll('modelCanvas','canvas'));
 const modelFunctions=fs.readFileSync(path.join(__dirname,'home-front/workshop/model-functions.js'),'utf8').replace('new T.Float32BufferAttribute(data.c,3)','new T.Float32BufferAttribute(data.c.map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)),3)');
 files['results/renderer.js']=read('renderer.js').replace('__MODEL_FUNCTIONS__',()=>modelFunctions).replace('__TROPHY_FUNCTIONS__',()=>read('trophy-model.js'));
 const trackArtwork={harbor:'harbor',quarry:'quarry',mountain:'mountain',windmill:'windmill-illustration-v1',town:'town-illustration-v1',oasis:'oasis-illustration-v1',snow:'snow-illustration-v1',twilight:'twilight-illustration-v1'};
 for(const [id,art]of Object.entries(trackArtwork))files['results/track-art/'+id+'.png']=fs.readFileSync(path.join(root,'assets/resources/track-art',art+'.png'));
 let coin=fs.readFileSync(path.join(__dirname,'home-front/approved/home-v14.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').split('}').filter(rule=>/coin-solid|coin-face|coin-rim-strip/.test(rule)&&!rule.includes('@')&&!rule.includes('html.')).map(rule=>{const i=rule.indexOf('{');return rule.slice(0,i).split(',').map(s=>'#drift-results '+s.trim()).join(',')+rule.slice(i)+'}';}).join('\n');
 return {files,css:read('approved.css')+'\n'+coin+'\n'+wallet.css({scope:'#drift-results',container:'#drift-results .rr-game',wallet:'.rr-coins-total',font:'DriftResultLatin',centered:true})+'\n'+read('production.css')};
};
