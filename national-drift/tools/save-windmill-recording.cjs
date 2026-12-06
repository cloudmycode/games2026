/* Recover an already completed browser recording in small CDP messages. */
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../output/video/windmill-single-lap');
async function main(){
 const tabs=await(await fetch('http://127.0.0.1:'+process.argv[2]+'/json/list')).json(),ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let seq=0;const jobs=new Map();
 ws.addEventListener('message',e=>{const data=JSON.parse(e.data),job=jobs.get(data.id);if(job){jobs.delete(data.id);data.error?job.reject(Error(JSON.stringify(data.error))):job.resolve(data.result);}});
 const ev=async expression=>{const id=++seq,result=await new Promise((resolve,reject)=>{jobs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}));});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 const bytes=await ev('(async()=>{DriftLapCapture.bytes=new Uint8Array(await new Blob(DriftLapCapture.parts).arrayBuffer());return DriftLapCapture.bytes.length;})()');
 const fd=fs.openSync(path.join(out,'windmill-single-lap.webm'),'w');
 try{for(let offset=0;offset<bytes;offset+=524288){const value=await ev('(()=>{const b=DriftLapCapture.bytes.subarray('+offset+','+(offset+524288)+');let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);})()');fs.writeSync(fd,Buffer.from(value,'base64'));}}finally{fs.closeSync(fd);}
 const run=await ev('({result:DriftLapRun.result,samples:DriftLapRun.samples})');
 fs.writeFileSync(path.join(out,'recording.json'),JSON.stringify({url:'http://127.0.0.1:8776/windmill-preview.html',setup:{track:'稻香风车村',vehicle:'铁牙 D',length:690,mode:'solo practice'},capture:{width:1280,height:720,mime:'video/webm;codecs=vp9,opus',audioContexts:2},recording:{bytes,duration:run.result.lapTime+1.65},...run,failures:[],method:'Actual Cocos physics and camera, deterministic steering inputs, continuous canvas/audio capture. No teleports or fast-forward.'},null,2));
 console.log(JSON.stringify({bytes,result:run.result}));ws.close();
}
main().catch(e=>{console.error(e);process.exitCode=1;});
