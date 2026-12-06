function goalsFor(p,track){const left=p.achievementsFor(track).filter(a=>!a.claimed).map(a=>a.id);return {establishRecord:track==='quarry'&&p.bestTimeFor(track)===0,hits:left.includes('harbor.hits'),quarryRoutes:left.includes('quarry.routes'),mountainRoutes:left.includes('mountain.bridge')||left.includes('mountain.routes'),mountainDrift:left.includes('mountain.drift'),driftSeconds:left.includes('harbor.drift')?3:left.includes('twilight.drift')?6:left.includes('oasis.drift')?7:left.includes('quarry.boosts')?5:0};}
function nextTrack(p,order){return order.find(id=>p.trackUnlocked(id)&&p.achievementsFor(id).some(a=>!a.claimed))??order.find(id=>p.trackUnlocked(id)&&(!p.trackProgress(id).challengeComplete||p.trackProgress(id).trophyMask!==7))??null;}
function shop(p){const purchases=[];const gear=(id,target)=>{if(!p.library.owned[id]){const before=p.balance;if(p.purchaseGear(id)==='bought')purchases.push({item:id,level:1,spent:before-p.balance})}while(p.library.owned[id]>0&&p.library.owned[id]<target){const before=p.balance;if(p.upgradeGear(id)!=='bought')break;purchases.push({item:id,level:p.library.owned[id],spent:before-p.balance})}if(p.library.owned[id])p.equipGear(id)};
 if(!p.career.completed.length)return purchases;
 gear(p.library.owned.rifle?'rifle':'pistol',1);
 if(p.library.owned.slick)gear('slick',1);else gear('sport',1);
 gear('steel',1);
 const route=['feiyan','sprint','stock','formula'],current=route.indexOf(p.selectedCar);
 for(let i=route.length-1;i>current;i--){const id=route[i];if(p.ownsCar(id)||!p.carUnlocked(id))continue;const before=p.balance;if(p.purchaseCar(id)==='bought'){purchases.push({item:'car:'+id,spent:before-p.balance});break}}
 gear('standard',3);gear('steel',3);
 if(p.career.completed.length>=2)gear('slick',1);
 if(!p.library.owned.slick)gear('sport',2);
 return purchases;
}
module.exports={goalsFor,nextTrack,shop};
