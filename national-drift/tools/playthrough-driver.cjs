/* Browser-safe driver. It returns only controls a player can use; never writes car state. */
function createDriver(race, goals = {}) {
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 let remaining=0,current={steer:0,throttle:false,brake:false,fire:false,nitro:false,recover:false},burst=0,cooldown=0,burstSign=1,stalled=0;
 return function drive(dt) {
  if(race.phase!=='racing')return {steer:0,throttle:false,brake:false,fire:false,nitro:false,recover:false};
  remaining-=dt;if(remaining>0)return current;remaining=.05;
  const c=race.player,t=race.track,m=t.mountain;
  const route=m?(goals.mountainRoutes?['main','outer','main'][Math.min(c.completedLaps,2)]:'outer'):'main';
  const at=t.at(c.trackDistance,route),distance=8+c.speed*.54,far=t.at(c.trackDistance+distance,route);
  const bend=Math.acos(limit(at.tx*far.tx+at.tz*far.tz,-1,1));
  let lane=0;
  const fork=t.fork&&c.trackDistance>t.fork.start-50&&c.trackDistance<t.fork.end+12;
  if(fork)lane=goals.quarryRoutes?(c.completedLaps===1?-4.65:4.65):-4.65;
  if(!fork&&!m){
   for(const h of t.hazards){const gap=(h.start-c.trackDistance+t.length)%t.length;if((gap<28||c.trackDistance>=h.start&&c.trackDistance<h.end+4)&&lane>=h.inside-1.2&&lane<=h.outside+1.2){const candidates=[-3.3,0,3.3].filter(l=>t.laneClearance(c.trackDistance+12,l)>1.2&&(l<h.inside-1.2||l>h.outside+1.2));if(candidates.length)lane=candidates.sort((a,b)=>Math.abs(a-c.trackLateral)-Math.abs(b-c.trackLateral))[0]}}
   const items=race.supplies.items.filter(i=>{const gap=(i.distance-c.trackDistance+t.length)%t.length;return gap<30&&(i.kind==='nitro'||i.kind==='medical'&&c.health<c.maxHealth*.83||i.kind==='ammo'&&race.racers[0].gun.level>0&&race.racers[0].gun.ammo<race.racers[0].gun.capacity*.7)}).sort((a,b)=>(a.distance-c.trackDistance+t.length)%t.length-(b.distance-c.trackDistance+t.length)%t.length);
   if(items[0]&&!t.hazards.some(h=>items[0].distance>=h.start-5&&items[0].distance<=h.end+5))lane=items[0].lateral;
  }
  if(m)lane=0;
  const hunting=goals.hits&&race.racers[0].gun.level>0&&race.weapons.playerHits<6;
  const chase=hunting?race.racers.slice(1).filter(r=>{const gap=(r.car.trackDistance-c.trackDistance+t.length)%t.length;return r.car.active&&gap>3&&gap<28}).sort((a,b)=>(a.car.trackDistance-c.trackDistance+t.length)%t.length-(b.car.trackDistance-c.trackDistance+t.length)%t.length)[0]:null;
  if(chase&&!m&&!fork)lane=limit(chase.car.trackLateral,-t.halfWidth+1.3,t.halfWidth-1.3);
  const ahead=t.at(c.trackDistance+5+c.speed*.28,route),heading=Math.atan2(ahead.x-ahead.tz*lane-c.x,c.z-ahead.z-ahead.tx*lane),turn=Math.atan2(Math.sin(heading-c.heading),Math.cos(heading-c.heading));
  const maximum=c.boost>0?c.vehicle.boostSpeed+c.boostModifier:c.vehicle.topSpeed+c.speedModifier;
  let pace=maximum*.995-3.8*limit(bend/1.35,0,1);if(goals.establishRecord)pace*=.88;
  if(chase)pace=Math.min(pace,Math.max(7,chase.car.speed+(((chase.car.trackDistance-c.trackDistance+t.length)%t.length)-6)*.8));
  const curvature=bend/Math.max(1,distance);pace=Math.min(pace,Math.sqrt((12+c.vehicle.grip*c.lateralGrip*4)/Math.max(.001,curvature)));
  if(m){
   pace=Math.min(pace,(c.boost>0?27:23)-10*limit(bend/1.05,0,1));
   if(route==='outer'&&c.trackDistance>m.start-8&&c.trackDistance<m.end+5)pace=Math.min(pace,Math.max(9,20-14*Math.abs(turn)));
   if(route==='main'&&c.trackDistance>m.start-6&&c.trackDistance<m.bridgeEnd+5)pace=Math.min(pace,Math.abs(c.trackLateral)>.4?8.2:12);
  }
  if(fork)pace=Math.min(pace,c.vehicle.topSpeed>35?14:16);
  const narrow=t.snowBridge??t.cityPass;
  if(narrow&&c.trackDistance>narrow.start-15&&c.trackDistance<narrow.end+7)pace=Math.min(pace,Math.abs(c.trackLateral)>.7?12:17);
  if(['town','oasis','snow','twilight'].includes(t.id)){
   let prev=at,k=0;for(let d=3;d<=Math.max(18,distance);d+=3){const next=t.at(c.trackDistance+d);k=Math.max(k,Math.acos(limit(prev.tx*next.tx+prev.tz*next.tz,-1,1))/3);prev=next}
   pace=Math.min(pace,Math.sqrt((10+c.vehicle.grip*c.lateralGrip*3.5)/Math.max(.001,k)),Math.max(8,25-17*Math.abs(turn)));
  }
  const gun=race.racers[0].gun,semi=['pistol','revolver','shotgun','sniper','grenade','rocket'].includes(gun.family);
  const target=race.racers.slice(1).find(r=>{const dx=r.car.x-c.x,dz=r.car.z-c.z,forward=dx*Math.sin(c.heading)-dz*Math.cos(c.heading),side=dx*Math.cos(c.heading)+dz*Math.sin(c.heading);return r.car.active&&forward>2&&forward<(gun.family==='sniper'?26:14)&&Math.abs(side)<1.4});
  if(goals.hits&&gun.level>0&&race.weapons.playerHits<6&&c.time>9&&!target){const behind=race.racers.slice(1).some(r=>r.car.active&&((r.car.trackDistance-c.trackDistance+t.length*1.5)%t.length-t.length/2)<-3&&((r.car.trackDistance-c.trackDistance+t.length*1.5)%t.length-t.length/2)>-35);if(behind)pace=Math.min(pace,12)}
  let steer=limit(turn/.50,-1,1),brake=c.speed>pace+.8;
  cooldown-=.05;
  const driftGoal=goals.driftSeconds??0;
  const zone=m?.turns.find((z,i)=>c.trackDistance>z.start&&c.trackDistance<z.end&&!(race.stats.mountainDriftMask&(1<<i)));
  if(goals.mountainDrift&&zone&&c.speed>8){brake=true;steer=Math.sign(steer||1)*Math.max(.35,Math.abs(steer))}
  else if(!m&&!fork&&!narrow&&race.stats.driftSeconds<driftGoal&&c.speed>12&&cooldown<=0&&burst<=0){burst=.65;cooldown=3.2;burstSign=Math.abs(steer)>.05?Math.sign(steer):-burstSign}
  // Bridges restrict drift locally, rather than disabling it on their entire map.
  if(!m&&!fork&&(!narrow||c.trackDistance<narrow.start-30||c.trackDistance>narrow.end+25)&&race.stats.driftSeconds<driftGoal&&c.speed>12&&cooldown<=0&&burst<=0){burst=.65;cooldown=3.2;burstSign=Math.abs(steer)>.05?Math.sign(steer):-burstSign}
  if(burst>0){burst-=.05;brake=true;steer=burstSign*Math.max(.45,Math.abs(steer))}
  stalled=c.speed<1.2?stalled+.05:0;
  current={steer,throttle:!brake&&c.speed<pace-.05,brake,
   fire:gun.level>0&&!!target&&(!semi||Math.floor(c.time*10)%2===0),
   nitro:!hunting&&!fork&&bend<.18&&c.speed>10&&(!m||c.trackDistance<m.start-20||c.trackDistance>m.end+15),recover:stalled>5};
  if(current.recover)stalled=0;
  return current;
 };
}
module.exports={createDriver};
