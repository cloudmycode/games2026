/** Standard cars unlock first in grade order; the quad and kart close the collection. */
export const vehicleTiers = ["derby","feiyan","offroad","sprint","muscle","monster","truck","stock","jifeng","gale","leiting","formula","quad","kart"] as const;
/** Opponent matching follows vehicle performance independently of the garage display order. */
export const vehiclePerformanceTiers = ['kart', 'quad', 'derby', 'feiyan', 'offroad', 'sprint', 'muscle', 'monster', 'truck', 'stock', 'jifeng', 'gale', 'leiting', 'formula'] as const;
export type VehicleId = typeof vehicleTiers[number];
export type VehicleGrade = 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
export const vehicleGrades: readonly VehicleGrade[] = ['C', 'B', 'A', 'S', 'SS', 'SSS'];
/** Harbor teaches equal-car racing; later tracks advance exactly one letter grade. */
export function opponentGrade(grade: VehicleGrade): VehicleGrade {
 return vehicleGrades[Math.min(vehicleGrades.length - 1, vehicleGrades.indexOf(grade) + 1)];
}
export const starterVehicle: VehicleId = 'derby';
export const legacyStarterVehicle: VehicleId = 'kart';
/** Shared atlas paint strips preserve trim, glass and decal UVs. */
export const vehiclePaints = {
 red:{color:'#ed6555',atlasV:850/1024}, orange:{color:'#f3a14e',atlasV:638/1024}, yellow:{color:'#edcb36',atlasV:798/1024},
 lime:{color:'#cfe887',atlasV:867/1024}, green:{color:'#39cf9b',atlasV:775/1024}, blue:{color:'#69b8ef',atlasV:821/1024},
 cyan:{color:'#6ed5e4',atlasV:889/1024}, purple:{color:'#cf79d9',atlasV:1020/1024}, white:{color:'#e6e6d8',atlasV:535/1024},
} as const;
export type VehiclePaintId = keyof typeof vehiclePaints;
export const defaultVehiclePaint:Record<VehicleId,VehiclePaintId> = {
 kart:'red',quad:'yellow',derby:'blue',feiyan:'lime',offroad:'green',sprint:'red',muscle:'purple',
 monster:'orange',truck:'cyan',stock:'yellow',jifeng:'orange',gale:'white',leiting:'blue',formula:'red',
};
export interface Vehicle {
 readonly id:VehicleId; readonly name:string; readonly badge:string; readonly grade:VehicleGrade; readonly color:string; readonly price:number; readonly paint?:VehiclePaintId;
 readonly category:string; readonly description:string; readonly wheels:string;
 readonly topSpeed:number; readonly boostSpeed:number; readonly acceleration:number; readonly steering:number; readonly grip:number;
 readonly halfTrack:number; readonly frontAxle:number; readonly rearAxle:number; readonly wheelRadius:number; readonly exhaustX:number; readonly exhaustZ:number;
}
function car(id:VehicleId,name:string,badge:string,grade:VehicleGrade,price:number,category:string,description:string,stats:readonly number[],shape:readonly number[]):Vehicle {
 const [topSpeed,boostSpeed,acceleration,steering,grip]=stats;
 const [halfTrack,frontAxle,rearAxle,wheelRadius,exhaustX,exhaustZ]=shape;
 return {id,name,badge,grade,price,category,description,color:vehiclePaints[defaultVehiclePaint[id]].color,wheels:'独立四轮 · 可升级轮胎',topSpeed,boostSpeed,acceleration,steering,grip,halfTrack,frontAxle,rearAxle,wheelRadius,exhaustX,exhaustZ};
}
export const vehicles:Readonly<Record<VehicleId,Vehicle>> = {
 derby:car('derby','铁牙 D','DERBY / D','C',0,'碰撞入门型','方正车体配前部防护，稳健起步',[18.4,24.4,6.3,.95,.98],[.98,-1.16,1.12,.37,.45,1.94]),
 feiyan:car('feiyan','飞燕 S','FEIYAN / S','B',800,'灵活型','车身紧凑，连续弯更容易回正',[22,29,7.8,1.02,1.03],[.99,-1.11,1.09,.37,.52,1.90]),
 offroad:car('offroad','荒原 X','OFFROAD / X','B',1200,'越野皮卡','高离地大轮胎，湿滑路面更稳',[22.8,29.8,7.5,.98,1.10],[1.12,-1.30,1.24,.46,.55,2.18]),
 sprint:car('sprint','翼锋 SP','SPRINT / SP','A',1800,'翼式短道型','巨大顶翼与外露车轮，短道变向利落',[26,33.8,9.5,1.06,1.10],[1.03,-1.16,1.10,.40,.46,1.90]),
 muscle:car('muscle','狂飙 M','MUSCLE / M','A',2400,'经典肌肉型','长车头宽车体，强劲加速适合漂移',[27,35,10.2,.98,1.06],[1.10,-1.38,1.28,.39,.52,2.18]),
 monster:car('monster','巨兽 MT','MONSTER / MT','A',2800,'巨轮重装型','抬高底盘与巨型车轮，稳健重装路线',[26.4,34.2,8.9,.90,1.18],[1.27,-1.22,1.19,.69,.57,2.15]),
 truck:car('truck','重锤 RT','TRUCK / RT','A',3200,'竞速卡车型','高大驾驶室与短底盘，高速保持稳定',[27.6,35.8,9.2,.91,1.16],[1.13,-1.28,1.25,.47,.52,2.20]),
 stock:car('stock','赤焰 SC','STOCK / SC','S',4000,'专业房车型','宽体赛车与竞速调校，弯道直线兼顾',[31,39.8,12,1.03,1.17],[1.10,-1.34,1.28,.39,.52,2.20]),
 jifeng:car('jifeng','疾风 RS','JIFENG / RS','S',4600,'高速型','直道极速更高，进急弯需早刹',[32,41,12.7,1.02,1.12],[1.08,-1.36,1.27,.37,.45,2.16]),
 gale:car('gale','岚影 R','GALE / R','S',5200,'山路操控型','短轴距高抓地，连续变向更利落',[31.5,40.4,12.3,1.16,1.35],[1.04,-1.19,1.13,.37,.49,1.98]),
 leiting:car('leiting','雷霆 GT','THUNDER / GT','SS',6600,'旗舰型','宽体低重心，强劲加速与高速稳定',[36.5,46,14.8,1.06,1.30],[1.12,-1.40,1.34,.37,.56,2.22]),
 formula:car('formula','极光 F1','FORMULA / F1','SSS',9000,'方程式终极型','单座开放式赛车，前后翼与极致竞速轮廓',[42,52.5,17,1.13,1.42],[1.10,-1.50,1.31,.42,.40,2.22]),
 quad:car('quad','野蜂 Q','QUAD / Q','C',1400,'全地形四轮车','短小开放车体，兼顾灵活与湿地抓地',[17.8,23.8,6.1,1.05,1.02],[.84,-.78,.77,.38,.37,1.38]),
 kart:car('kart','小旋风 K','KART / K','C',1200,'轻型卡丁车','低矮短车身，轻巧转向易上手',[17.2,23,5.8,1.1,.94],[.82,-.76,.76,.27,.32,1.35]),
};
/** Each top-three finish opens the next purchase eligibility in collection order. */
export function vehicleWinsRequired(id:VehicleId):number { return vehicleTiers.indexOf(id); }
