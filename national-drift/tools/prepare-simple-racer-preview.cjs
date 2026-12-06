/* A review-only entry using the real game and a separate save namespace. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||'build/web-simple-racer-sample');
const boot=`<script>
(function(){
 const prefix='simple-racer-sample/',storage=window.localStorage,proto=Storage.prototype;
 for(const name of ['getItem','setItem','removeItem']){const original=proto[name];proto[name]=function(key,...args){return original.call(this,this===storage&&String(key).startsWith('national-drift/')?prefix+key:key,...args);};}
 window.SimpleRacerPreview={ready:false,separateSave:true};
 const timer=setInterval(()=>{
  const app=window.cc?.director?.getScene()?.getChildByName('Race Controller')?.getComponent('RacePrototype');
  if(!app?.front?.active||!app?.hud)return;
  clearInterval(timer);
  const p=app.progression;
  if(!p.ownsCar('gale')){
   for(const track of ['harbor','quarry','mountain'])for(let i=0;i<8;i++)p.settle(p.nextRaceId(),1,70+i,track);
   while(p.pendingUnlock)p.acknowledgeUnlock();
   for(const id of ['jifeng','leiting','gale'])p.purchaseCar(id,false);
   p.selectCar('feiyan');
  }
  p.suggestedTrack=()=> 'harbor';app.tutorial.dismiss();
  app.applyVehicle();app.previewCar=p.selectedCar;app.syncShowroom();app.draw();
  window.SimpleRacerPreview.ready=true;
  const badge=document.createElement('div');badge.id='simple-racer-preview-badge';
  badge.textContent='原地图场景 · Simple Racer 四车体验 · 预览进度单独保存';
  badge.style.cssText='position:fixed;z-index:15000;top:8px;left:50%;transform:translateX(-50%);padding:5px 12px;border:1px solid #62cbd2;border-radius:16px;background:#0b2738df;color:#daf8fa;font:12px system-ui;white-space:nowrap;pointer-events:none';
  document.body.append(badge);
 },100);
})();
</script>`;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('</head>',boot+'\n</head>');
fs.writeFileSync(path.join(root,'sample-preview.html'),html);
console.log('Prepared Simple Racer four-car preview: sample-preview.html');
