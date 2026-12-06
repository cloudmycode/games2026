const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/qa-fixes-20261115');fs.mkdirSync(out,{recursive:true});
const final=process.argv.includes('--final'),name=final?'web-career-fixes-final':'web-career-fixes';
const config=path.join(root,'tools/web-build-career-fixes.json');
const buildConfig=final?path.join(out,'web-build-final.json'):config;
if(final){const value=JSON.parse(fs.readFileSync(config,'utf8'));value.outputName=name;fs.writeFileSync(buildConfig,JSON.stringify(value,null,2));}
const log=fs.openSync(path.join(out,final?'build-final.log':'build.log'),'w');
const p=spawn('E:/Develop/Game/Tools/CocosCreator.exe',['--project',root,'--build','configPath='+buildConfig],{windowsHide:true,stdio:['ignore',log,log]});
console.log('Building production WebGL, process '+p.pid);
p.on('exit',code=>{fs.closeSync(log);try{if(code!==0&&code!==36)throw Error('Creator exited '+code);execFileSync(process.execPath,['tools/prepare-web.cjs','build/'+name],{cwd:root,stdio:'inherit',windowsHide:true});const f=path.join(root,'build',name,'index.html');let html=fs.readFileSync(f,'utf8');html=html.replace('</head>','<meta name="national-drift-release" content="20261115-career-fixes-'+(final?'r2':'r1')+'">\n</head>');fs.writeFileSync(f,html);console.log('BUILD AND PREPARATION COMPLETE '+name)}catch(e){console.error(e);process.exitCode=1}});
