const assert=require('node:assert/strict');
const {EngineDriveModel}=require(require('node:path').resolve(process.argv[2]));
const input=(speed,throttle=true,brake=false,boost=0)=>({speed,topSpeed:20,throttle,brake,boost}),m=new EngineDriveModel();
const run=(seconds,v)=>{for(let i=0;i<seconds*60;i++)m.step(1/60,v);return {...m.frame};};let previous=1050,maxStep=0;const gears=new Set();
for(let i=0;i<360;i++){const f=m.step(1/60,input(Math.min(20,i/60*8)));maxStep=Math.max(maxStep,Math.abs(f.rpm-previous));previous=f.rpm;gears.add(f.gear);assert(f.rates.every(r=>r>=.3&&r<=2.8));assert(Math.abs(f.weights.reduce((sum,w)=>sum+w*w,0)-1)<1e-6);}assert(maxStep<750);assert.deepEqual([...gears],[1,2,3,4]);
run(8,input(20));const before={...m.frame};assert.deepEqual(m.frame.weights,[0,0,0,1]);for(let i=0;i<600;i++){m.step(1/60,input(20));assert(Math.abs(m.frame.rpm-before.rpm)<.001);assert(Math.abs(m.frame.volume-before.volume)<.00001);}
const lifted=run(1,input(15,false));assert(lifted.volume<before.volume*.6);assert(lifted.rpm<before.rpm);assert(lifted.cutoff<before.cutoff*.6);const reapplied=run(1,input(15));assert(reapplied.volume>lifted.volume);assert(reapplied.rpm>lifted.rpm);
const boost=run(2,input(27,true,false,1));assert(boost.rpm<7800&&boost.volume<.6);const stopped=run(4,input(0,false,true));assert(stopped.rpm<1051&&stopped.volume>.1&&stopped.volume<.13);
console.log('PASS restored B engine: four gears during acceleration, exclusive short loop at top speed, steady 10 seconds, smooth lift, idle and boost.');
