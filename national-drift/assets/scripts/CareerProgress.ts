import { weaponCatalog, WeaponFamily } from './WeaponCatalog';
import { TrackId, trackOrder } from './HarborTrack';
import { VehicleId, vehicles, starterVehicle, legacyStarterVehicle, vehicleTiers } from './VehicleCatalog';
import { GearLibrary, gearById } from './EquipmentCatalog';
export type UnlockId = 'track:quarry' | 'track:mountain' | 'track:windmill' | 'track:town' | 'track:oasis' | 'track:snow' | 'track:twilight' | `car:${VehicleId}` | `gear:${WeaponFamily}` | 'gear:capacity' | 'gear:slick';
export const unlockIds:readonly UnlockId[] = ['track:quarry','track:mountain','track:windmill','track:town','track:oasis','track:snow','track:twilight',...vehicleTiers.map(id=>('car:'+id) as UnlockId),...weaponCatalog.map(w=>('gear:'+w.id) as UnlockId),'gear:capacity','gear:slick'];
export interface CareerState { version:1; tracks:TrackId[]; cars:VehicleId[]; completed:TrackId[]; unseen:UnlockId[]; pending:UnlockId[]; vehicleWins:number; }
export interface UnlockNotice { id:UnlockId; kind:'track'|'car'|'gear'; title:string; name:string; detail:string; footer:string; }
export function newCareer():CareerState { return {version:1,tracks:['harbor'],cars:[starterVehicle],completed:[],unseen:[],pending:[],vehicleWins:0}; }
export function cloneCareer(state:CareerState):CareerState { return {...state,tracks:[...state.tracks],cars:[...state.cars],completed:[...state.completed],unseen:[...state.unseen],pending:[...state.pending]}; }
export function validCareer(state:CareerState):boolean {
 const subset=(v:unknown,a:readonly string[]):boolean=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(x=>typeof x==='string'&&a.includes(x));
 return !!state&&state.version===1&&subset(state.tracks,trackOrder)&&state.tracks.includes('harbor')
  &&subset(state.cars,vehicleTiers)&&(state.cars.includes(starterVehicle)||state.cars.includes(legacyStarterVehicle))&&subset(state.completed,trackOrder)
  &&state.completed.every(t=>state.tracks.includes(t))&&subset(state.unseen,unlockIds)&&subset(state.pending,unlockIds)
  &&Number.isInteger(state.vehicleWins)&&state.vehicleWins>=0&&state.vehicleWins<vehicleTiers.length;
}
/** Old unlocked/owned cars establish the minimum collection level; existing notices are retained. */
export function upgradeVehicleCareer(previous:CareerState,owned:readonly VehicleId[],legacy:boolean):CareerState {
 const state=cloneCareer(previous);
 if(legacy||state.vehicleWins===undefined){
  state.vehicleWins=Math.max(0,...state.cars.map(id=>vehicleTiers.indexOf(id)),...owned.map(id=>vehicleTiers.indexOf(id)));
  state.cars=[...new Set([...vehicleTiers.slice(0,state.vehicleWins+1),...state.cars,...owned])];
 }
 return state;
}
export function migrateCareer(harborTrophies:number,quarryTrophies:number,quarryBest:number,ownsJifeng:boolean):CareerState {
 const state=newCareer();state.cars.push('feiyan');
 if(harborTrophies>0){state.completed.push('harbor');state.cars.push('jifeng');}
 if(harborTrophies>0||quarryBest>0||quarryTrophies>0)state.tracks.push('quarry');
 if(quarryTrophies>0)state.completed.push('quarry');
 if(ownsJifeng&&!state.cars.includes('jifeng'))state.cars.push('jifeng');
 return state;
}
export function unlockAfterWin(previous:CareerState,track:TrackId,library:GearLibrary,harborGold:boolean):{career:CareerState;unlocked:UnlockId[]} {
 const career=cloneCareer(previous),unlocked:UnlockId[]=[];
 if(!career.completed.includes(track))career.completed.push(track);
 const record=(id:UnlockId):void=>{unlocked.push(id);if(!career.unseen.includes(id))career.unseen.push(id);if(!career.pending.includes(id))career.pending.push(id);};
 const gear=(id:WeaponFamily|'capacity'|'slick'):void=>{if(!library.unlocked[id]){library.unlocked[id]=true;record(('gear:'+id) as UnlockId);}};
 if(track==='harbor'&&!career.tracks.includes('quarry')){career.tracks.push('quarry');record('track:quarry');}
 if(track==='quarry'&&!career.tracks.includes('mountain')){career.tracks.push('mountain');record('track:mountain');}
 if(track==='mountain'&&!career.tracks.includes('windmill')){career.tracks.push('windmill');record('track:windmill');}
 if(track==='snow'&&!career.tracks.includes('twilight')){career.tracks.push('twilight');record('track:twilight');}
 if(track==='oasis'&&!career.tracks.includes('snow')){career.tracks.push('snow');record('track:snow');}
 if(track==='town'&&!career.tracks.includes('oasis')){career.tracks.push('oasis');record('track:oasis');}
 if(track==='windmill'&&!career.tracks.includes('town')){career.tracks.push('town');record('track:town');}
 career.vehicleWins=Math.min(vehicleTiers.length-1,career.vehicleWins+1);
 for(const id of vehicleTiers.slice(0,career.vehicleWins+1))if(!career.cars.includes(id)){career.cars.push(id);record(('car:'+id) as UnlockId);}
 if(track==='harbor'){gear('capacity');if(harborGold)gear('slick');}
 return {career,unlocked};
}
export function unlockNotice(id:UnlockId):UnlockNotice {
 if(id==='track:twilight')return {id,kind:'track',title:'解锁新关卡',name:'暮光环城',detail:'体育馆、公园 S 弯与暮色商业街',footer:'雪松湖畔前三后解锁 · 三圈环城竞速'};
 if(id==='track:snow')return {id,kind:'track',title:'解锁新关卡',name:'雪松湖畔',detail:'雪松林、蓝湖木屋与湖口短桥',footer:'绿洲前三后解锁 · 三圈湖畔竞速'};
 if(id==='track:oasis')return {id,kind:'track',title:'解锁新关卡',name:'赤沙绿洲',detail:'湖畔高速弧线、砂岩通道与渐紧长弯',footer:'河湾镇前三后解锁 · 三圈绿洲竞速'};
 if(id==='track:town')return {id,kind:'track',title:'解锁新关卡',name:'青石河湾镇',detail:'沿河街道、双石桥与连续街角',footer:'风车村前三后解锁 · 三圈河湾竞速'};
 if(id==='track:windmill')return {id,kind:'track',title:'解锁新关卡',name:'稻香风车村',detail:'金色稻田、风车大弯与连续 S 弯',footer:'宽桥双车并行 · 三圈田园竞速'};
 if(id==='track:quarry')return {id,kind:'track',title:'解锁新关卡',name:'赤土采石场',detail:'内线泥浆捷径，外线刺钉绕行',footer:'完赛进入前三，即可通关'};
 if(id==='track:mountain')return {id,kind:'track',title:'解锁新关卡',name:'盘山公路',detail:'连续发卡弯，窄桥捷径与山腰外线',footer:'前三继续解锁更高等级车型'};
 if(id.startsWith('car:')){const car=vehicles[id.slice(4) as VehicleId];return {id,kind:'car',title:'解锁新车型',name:car.name,detail:car.grade+' · '+car.description,footer:'已开放购买 · '+car.price+' 金币'};}
 const gear=gearById(id.slice(5))!;return {id,kind:'gear',title:gear.slot==='weapon'?'解锁新武器':'解锁新装备',name:gear.name,detail:gear.description,footer:'已开放购买 · '+gear.price+' 金币'};
}
