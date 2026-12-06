const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),source=path.join(__dirname,'home-front'),approved=path.join(source,'approved');
function selectors(value){let depth=0,start=0,out=[];for(let i=0;i<value.length;i++){if('(['.includes(value[i]))depth++;if(')]'.includes(value[i]))depth--;if(value[i]===','&&!depth){out.push(value.slice(start,i));start=i+1;}}out.push(value.slice(start));return out;}
function scope(css){css=css.replace(/\/\*[\s\S]*?\*\//g,'');let out='',at=0;while(at<css.length){const open=css.indexOf('{',at);if(open<0){out+=css.slice(at);break;}const head=css.slice(at,open).trim();let depth=1,end=open+1;for(;end<css.length&&depth;end++){if(css[end]==='{')depth++;else if(css[end]==='}')depth--;}const body=css.slice(open+1,end-1);if(head.startsWith('@media')||head.startsWith('@supports'))out+=head+'{'+scope(body)+'}';else if(head.startsWith('@'))out+=head+'{'+body+'}';else out+=selectors(head).map(v=>{v=v.trim();if(v.startsWith(':root'))return v.replace(':root','#drift-front-root');if(v.startsWith('html')){const n=v.indexOf(' ');return n<0?v+' #drift-front-root':v.slice(0,n)+' #drift-front-root '+v.slice(n+1);}if(v.startsWith('body'))return v.replace(/^body/,'#drift-front-root');return '#drift-front-root '+v;}).join(',')+'{'+body+'}';at=end;}return out;}
module.exports=function prepareHome(build){
 const ts=require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
 const files={};for(const name of ['menu-reference.js','home-showroom-pixel-v3.webp'])files[name]=fs.readFileSync(path.join(approved,name));
 files['metric-scale.js']='(function(exports){\n'+ts.transpileModule(fs.readFileSync(path.join(root,'assets/scripts/MetricScales.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2017,module:ts.ModuleKind.CommonJS}}).outputText+'\n})(window.DriftMetricScale={});';
 files['wallet-coin.js']=fs.readFileSync(path.join(source,'wallet-coin.js'),'utf8');
 // The approved full-motion presentation is a product choice, independent of preview/system defaults.
 files['home.css']=scope(fs.readFileSync(path.join(approved,'review-v8.css'),'utf8')+'\n'+fs.readFileSync(path.join(approved,'home-v14.css'),'utf8')).replaceAll('html:not(.preview-full-motion) #drift-front-root','#drift-front-root[data-motion=reduced]').replaceAll('html.preview-reduced-motion #drift-front-root','#drift-front-root[data-motion=reduced]')+'\n'+fs.readFileSync(path.join(source,'front.css'),'utf8');
 files['front.js']=fs.readFileSync(path.join(source,'front.js'),'utf8');
 const workshop=path.join(source,'workshop');
 files['workshop/workshop.js']=fs.readFileSync(path.join(workshop,'workshop.js'),'utf8').replace('__WORKSHOP_HTML__',()=>JSON.stringify(fs.readFileSync(path.join(workshop,'workshop.html'),'utf8')));
 files['workshop/renderer.js']=fs.readFileSync(path.join(workshop,'renderer.js'),'utf8').replace('__MODEL_FUNCTIONS__',()=>fs.readFileSync(path.join(workshop,'model-functions.js'),'utf8'));
 for(const name of ['three.min.js','model-pack.js','models.json','workshop-background.webp','assets.js'])files['workshop/'+name]=fs.readFileSync(path.join(workshop,name));
 files['home.css']+='\n'+fs.readFileSync(path.join(workshop,'workshop.css'),'utf8')+'\n'+fs.readFileSync(path.join(workshop,'production.css'),'utf8');
 const wallet=require('./review/shared-wallet.cjs');
 files['home.css']+='\n'+wallet.css({scope:'#drift-front-root',container:'#drift-front-root #stage',wallet:'.home-wallet',inverseUiScale:true})+'\n'+wallet.css({scope:'#drift-workshop',container:'#drift-workshop .wk-screen',wallet:'.wk-wallet'});
 const results=require('./prepare-results.cjs')();Object.assign(files,results.files);files['home.css']+='\n'+results.css;
 let scenery=fs.readFileSync(path.join(approved,'scene-world.js'),'utf8').replace(/\r\n/g,'\n').replace("image.src='home-showroom-pixel-v3.webp'","image.src=window.DriftHomeAssetBase+'home-showroom-pixel-v3.webp'");
 scenery=scenery.replace('new ResizeObserver(()=>{width=stage.clientWidth;height=stage.clientHeight;paint();apply();}).observe(stage);',"const resizeObserver=new ResizeObserver(()=>{width=stage.clientWidth;height=stage.clientHeight;paint();apply();});resizeObserver.observe(stage);\nwindow.SceneWorld.dispose=function(){resizeObserver.disconnect();image.onload=image.onerror=null;image.removeAttribute('src');canvas.width=canvas.height=0;};");
 if(!scenery.includes('SceneWorld.dispose=function'))throw Error('Scenery disposal adaptation failed');files['scene-world.js']=scenery;
 let renderer=fs.readFileSync(path.join(approved,'garage-3d.js'),'utf8').replace(/\r\n/g,'\n').replaceAll('window.REVIEW_MODELS','window.DriftHomeModels');
 renderer=renderer.replace("const canvas=document.getElementById('scene3d'),gl=", "const motionRoot=document.getElementById('drift-front-root'),canvas=document.getElementById('scene3d'),gl=").replace('(window.ReviewMotion?window.ReviewMotion.reduced():reduceMotion.matches)',"(motionRoot.dataset.motion==='reduced')");
 renderer=renderer.replace('const meshes={},homeScales={},homeGrounding={};','const meshes={},homeScales={},homeGrounding={},attachments={};let visible=false,disposed=false,frameId=0;');
 renderer=renderer.replace('new ResizeObserver(([entry])=>{viewportWidth=entry.contentRect.width;viewportHeight=entry.contentRect.height;}).observe(canvas);','const viewportObserver=new ResizeObserver(([entry])=>{viewportWidth=entry.contentRect.width;viewportHeight=entry.contentRect.height;});viewportObserver.observe(canvas);');
 renderer=renderer.replace('for(const [id,data]of Object.entries(window.DriftHomeModels)){','function installVehicle(id,data){');
 renderer=renderer.replace('function buffer(data){const a={};',"const index32=gl.getExtension('OES_element_index_uint');function buffer(data){const a={};const wide=data.positions.length/3>65535;if(wide&&!index32)throw Error('32-bit mesh indices unavailable');a.type=wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;");
 renderer=renderer.replace('new Uint16Array(v)','(wide?new Uint32Array(v):new Uint16Array(v))').replace('m.count,gl.UNSIGNED_SHORT,0','m.count,m.type,0');
 renderer=renderer.replace('function frame(ms){requestAnimationFrame(frame);if(document.hidden)return;','function frame(ms){frameId=0;if(disposed||!visible)return;frameId=requestAnimationFrame(frame);if(document.hidden)return;');
 renderer=renderer.replace("draw(vehicle,transform(0,HOME_TOP-g.minY*s,0,homeYaw,s),locked&&mode==='garage'?[0,0,0]:[1,1,1]);",()=>"const carFrame=transform(0,HOME_TOP-g.minY*s,0,homeYaw,s);draw(vehicle,carFrame,locked&&mode==='garage'?[0,0,0]:[1,1,1]);if(!(locked&&mode==='garage'))for(const id of attachments[vehicle]||[])draw(id,carFrame);");
 const install=`
window.GarageScene.installModels=function(pack){
 const remove=id=>{if(meshes[id]){for(const k of ['p','c','u','i'])if(meshes[id][k])gl.deleteBuffer(meshes[id][k]);delete meshes[id];}};
 for(const [id,data]of Object.entries(pack.cars)){const fixedScale=homeScales[id];remove(id);installVehicle(id,data);if(fixedScale)homeScales[id]=fixedScale;}
 for(const ids of Object.values(attachments))for(const id of ids)remove(id);
 for(const [car,list]of Object.entries(pack.attachments)){attachments[car]=list.map((data,i)=>{const id=car+'-mounted-'+i;meshes[id]=buffer({...data,byteColors:true});return id;});}
 thumbnailCache.clear();
};
window.GarageScene.setVisible=function(value){if(disposed)return;visible=value;if(visible&&!frameId){prev=performance.now()/1000;frameId=requestAnimationFrame(frame);}else if(!visible&&frameId){cancelAnimationFrame(frameId);frameId=0;}};
window.GarageScene.dispose=function(){if(disposed)return;disposed=true;visible=false;cancelAnimationFrame(frameId);frameId=0;viewportObserver.disconnect();thumbnailCache.clear();for(const [id,m]of Object.entries(meshes)){for(const k of ['p','c','u','i'])if(m[k])gl.deleteBuffer(m[k]);delete meshes[id];}for(const texture of atlasTextures.values())gl.deleteTexture(texture);atlasTextures.clear();gl.deleteTexture(whiteTexture);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);canvas.width=canvas.height=0;gl.getExtension('WEBGL_lose_context')?.loseContext();};
`;
 renderer=renderer.replace('requestAnimationFrame(frame);\n})();',()=>install+'\n})();');
 if(!renderer.includes('installModels=function')||renderer.includes('for(const [id,data]of Object.entries(window.DriftHomeModels))'))throw Error('Home renderer adaptation failed');
 files['garage-3d.js']='window.DriftHomeModels={};\n'+require('./prepare-weapon-metal.cjs')(renderer);
 for(const f of fs.readdirSync(path.join(approved,'fonts')))files['fonts/'+f]=fs.readFileSync(path.join(approved,'fonts',f));
 const digest=crypto.createHash('sha256');for(const [name,data]of Object.entries(files))digest.update(name).update(data);const hash=digest.digest('hex').slice(0,12),base='home-ui/'+hash+'/';
 const out=path.join(build,base);fs.mkdirSync(out,{recursive:true});for(const [name,data]of Object.entries(files)){fs.mkdirSync(path.dirname(path.join(out,name)),{recursive:true});fs.writeFileSync(path.join(out,name),data);}
 const html=fs.readFileSync(path.join(source,'front.html'),'utf8'),scripts=['metric-scale.js','scene-world.js','garage-3d.js','menu-reference.js','wallet-coin.js','workshop/three.min.js','workshop/model-pack.js','workshop/assets.js','workshop/renderer.js','workshop/workshop.js','results/renderer.js','results/results.js','front.js'];
 const fragment='<!-- drift-home:start -->\n<link rel="stylesheet" href="'+base+'home.css">\n'+html+'\n<script>window.DriftHomeAssetBase='+JSON.stringify(base)+'</script>\n'+scripts.map(s=>'<script src="'+base+s+'"></script>').join('\n')+'\n<!-- drift-home:end -->';
 const index=path.join(build,'index.html');let page=fs.readFileSync(index,'utf8').replace(/<!-- drift-home:start -->[\s\S]*?<!-- drift-home:end -->/g,'');page=page.replace('<!-- Polyfills bundle. -->',()=>fragment+'\n<!-- Polyfills bundle. -->');if(!page.includes(fragment))throw Error('Game startup marker missing');fs.writeFileSync(index,page);
 fs.writeFileSync(path.join(build,'home-ui/manifest.json'),JSON.stringify({hash,base,files:Object.keys(files),runtime:'Cocos authoritative state / live mesh presentation',reviewRevision:'wallet-thick-v14'},null,2));console.log('Prepared production home:',base);
};
if(require.main===module)module.exports(path.resolve(process.argv[2]||'build/web-quiet-race'));
