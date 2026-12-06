const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),log=fs.openSync(path.join(root,'temp/eight-maps-build.log'),'w');
const p=spawn('E:/Develop/Game/Tools/CocosCreator.exe',['--project',root,'--build','configPath='+path.join(root,'tools/web-build-eight-maps.json')],{windowsHide:true,detached:true,stdio:['ignore',log,log]});p.unref();console.log('Production build process '+p.pid);
