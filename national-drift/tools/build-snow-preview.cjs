const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),log=fs.openSync(path.join(root,'temp/snow-build.log'),'w');
const p=spawn('E:/Develop/Game/Tools/CocosCreator.exe',['--project',root,'--build','configPath='+path.join(root,'tools/web-build-snow.json')],{windowsHide:true,detached:true,stdio:['ignore',log,log]});p.unref();console.log('Build process '+p.pid);
