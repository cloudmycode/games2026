const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const build='build/web-eight-maps-release',version=JSON.parse(fs.readFileSync('tools/eight-maps-release.json')).version;
execFileSync(process.execPath,['tools/prepare-web.cjs',build],{stdio:'inherit'});
const file=build+'/index.html';let html=fs.readFileSync(file,'utf8');html=html.replace(/<meta name="national-drift-release"[^>]*>\s*/g,'').replace('</head>','<meta name="national-drift-release" content="'+version+'">\n</head>');fs.writeFileSync(file,html);console.log('Prepared normal production entry '+version);
