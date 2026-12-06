const fs=require('node:fs');let source=fs.readFileSync('tools/record-live-demo.cjs','utf8');
const prefix=source.slice(0,source.indexOf('async function fixture('));
const setup=source.slice(source.indexOf('async function main(){'),source.indexOf(" await click('[data-front-menu=equipment]');"));
const ending=source.slice(source.indexOf('main().catch('));
const body=`
 const shot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
 let audioStart;
 const begin=async()=>{audioStart=await ev('DriftDemoAudio.start()');recording=true;await call('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1280,maxHeight:720,everyNthFrame:1});};
 const end=async extra=>{recording=false;await call('Page.stopScreencast');const audio=await ev('DriftDemoAudio.stop()');for(let i=0;i<audio.length;i++){fs.writeFileSync(path.join(out,'audio-'+i+'.webm'),Buffer.from(audio[i].base64,'base64'));delete audio[i].base64;audio[i].file='audio-'+i+'.webm';}assert.deepEqual(failures,[]);assert(frames.length>100);const info={url,capturedAt:new Date().toISOString(),width:1280,height:720,frames,chapters,audio,audioStart,failures,...extra};fs.writeFileSync(path.join(out,'recording.json'),JSON.stringify(info,null,2));console.log(JSON.stringify({frames:frames.length,seconds:frames.at(-1).timestamp-frames[0].timestamp,audioTracks:audio.length,allRivalsStopped:extra.allSurvivingRivalsFinishedAndStopped}));};
 await require('./wreck-continuity-record-actions.cjs')({call,ev,query,wait,waitGame,click,pause,chapter,begin,end,shot});
}
`;
source=(prefix+setup+body+ending).replaceAll('output/video/pixel-workshop-20261114-v2','output/video/wreck-continuity-20261114').replaceAll("option('version','20261114-pixel-workshop')","option('version','20261114-race-continuity')");
if(source.includes('car.step=')||source.includes('app.enabled=false'))throw Error('Recorder must retain original real-time simulation');
fs.writeFileSync('tools/record-wreck-continuity.cjs',source);console.log('Prepared recorder without AI or physics overrides');
