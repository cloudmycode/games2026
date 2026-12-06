const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),load=n=>require(path.join(root,'temp/competitive-tests',n+'.js'));
const {HarborTrack}=load('HarborTrack'),{SupplyPickups}=load('SupplyPickups');
const folder=path.join(root,'output/review/track-scenes-v1');fs.mkdirSync(folder,{recursive:true});
const names={harbor:'货柜港',quarry:'赤土采石场',mountain:'盘山公路'};
const types={mud:'泥浆',spikes:'刺钉',ammo:'弹药',medical:'维修',nitro:'气瓶',scene:'场景'};
const place=(t,d,l=0,route='main')=>{const p=t.at(d,route);return {x:p.x-p.tz*l,z:p.z+p.tx*l,distance:d,lateral:l,route};};
const maps=['harbor','quarry','mountain'].map((id,index)=>{
 const t=new HarborTrack(id),L=t.length,m=t.mountain;
 const counts={mud:0,spikes:0,ammo:0,medical:0,nitro:0,scene:0},prefix={mud:'M',spikes:'S',ammo:'A',medical:'R',nitro:'N',scene:'C'};
 const records=[],add=(kind,point,title,detail,extra={})=>{const tag=prefix[kind]+(++counts[kind]);records.push({tag,kind,title,detail,...point,...extra});};
 for(const h of t.hazards){add(h.kind,place(t,(h.start+h.end)/2,(h.inside+h.outside)/2),types[h.kind],h.kind==='mud'?'不规则弧边泥浆，占部分路面。压过减速，驶离带泥；保留干净绕行线。':'半幅银色刺钉，闪光提示。另一侧保留正常车道，出口留修正空间。',{start:h.start,end:h.end,inside:h.inside,outside:h.outside});}
 const stock=id==='harbor'?[['nitro',.08*L,0,'起步加速瓶','出发后短直道，第一圈学习拾取即加速。'],['ammo',.15*L,-3.2,'第一弹药点','在首个障碍前补给，给玩家练习开火的机会。'],['medical',.31*L,3.2,'泥浆出口维修','驶离泥浆区后可修复此前碰撞。'],['nitro',.46*L,0,'回程直道加速瓶','放在直道，不诱导新手在弯心突然加速。'],['ammo',.69*L,-3.2,'刺钉后弹药','绕过刺钉后再取弹药，与危险区拉开。'],['medical',.90*L,3.2,'终点前维修','第一次经过即可争抢，后续圈不会补刷。']]
 :id==='quarry'?[['nitro',.08*L,0,'采掘直道加速瓶','长直道中心，制造起跑阶段的争抢。'],['medical',.31*L,4.65,'外线维修','宽路外线的补偿，和内线捷径形成取舍。'],['ammo',.36*L,-4.65,'内线弹药','泥浆出口后，奖励愿意承担捷径风险的车手。'],['nitro',.61*L,0,'后半程加速瓶','离开出口刺钉后，先回正车身再加速。'],['ammo',.70*L,3.2,'攻防弹药点','下一片泥浆前，保留正常过车宽度。'],['medical',.84*L,-3.2,'末段维修','最后刺钉前的机会，吃掉即消失。']]
 :[['nitro',.08*L,0,'山路起步加速瓶','位于起终点直道，远离发卡弯心。'],['ammo',.12*L,-3.2,'起步弹药点','与半幅刺钉分侧摆放，不强迫压刺钉取弹。'],['medical',m.turns[0].end+5,-3.2,'H1出口维修','出弯后的缓冲路段。'],['nitro',m.turns[0].end+12,0,'H1—H2短直道气瓶','车头回正后争抢，靠近H2时仍需刹车。'],['ammo',m.turns[1].end+12,3.2,'H2出口弹药','与出口刺钉留出安全间隔。'],['medical',m.start+(m.end-m.start)*.32,0,'山腰外线维修','外线绕行有明确维修收益；窄桥不放补给。','outer'],['ammo',m.start+(m.end-m.start)*.70,0,'山腰外线弹药','绕行后的火力回报；和维修点分开。','outer'],['medical',m.turns[2].end+9,3.2,'H3出口维修','回程发卡之后、终点之前，保留冲线争夺。']];
 for(const [kind,d,l,title,detail,route='main']of stock)add(kind,place(t,d,l,route),title,detail);
 const scenery=id==='harbor'?[[.04,'起终点维修棚','白蓝维修灯、工具架，建立私人车库与赛道的联系。'],[.20,'货柜弯','错落货柜与吊机剪影，货柜不侵占驾驶面。'],[.48,'码头直道','海面、护岸、吊机；外侧开阔，帮助观察车辆。'],[.76,'仓储回程','低矮仓库、灯杆与标线，避免遮住车身。']]
 :id==='quarry'?[[.05,'采石场门架','黄色施工门架和编号路牌。'],[.30,'采掘分岔','内线机械与外线岩壁形成不同视觉路线。'],[.56,'装卸区','低矮采矿设备、碎石堆和局部扬尘。'],[.85,'回程岩层','层叠岩台与警示路标，轮廓保持清楚。']]
 :[[.06,'山口计时站','小型山口岗亭、白蓝灯与方向标。'],[.39,'连续发卡弯','松林、低矮护栏与黄色发卡弯箭头。'],[.70,'山谷窄桥','桥梁支撑、深山谷、两端慢行标识。'],[.89,'山腰观景台','远景层叠山峰和小型观景平台，不挡驾驶视线。']];
 for(const [fraction,title,detail]of scenery)add('scene',place(t,fraction*L,-(t.halfWidth+12)),title,detail);
 return {id,index:index+1,name:names[id],laps:t.laps,length:Math.round(L),bounds:t.bounds,halfWidth:t.halfWidth,fork:t.fork,turns:m?m.turns:[],points:t.samples,outer:m?m.outer:[],bridge:m?{start:m.bridgeStart,end:m.bridgeEnd,A:m.start,B:m.end}:null,
  records,currentSupplies:new SupplyPickups(t).items,stock:counts,summary:id==='harbor'?'两圈入门 · 两组障碍 · 认识三类补给':id==='quarry'?'三圈攻防 · 内线风险 / 外线维修':'三圈山路 · 窄桥抢位 / 外线补给',
  stars:[2,1,0][index],goals:id==='harbor'?['港口新秀','弯道舞者','精准压制','港口之王']:id==='quarry'?['砂石突围','钢铁防线','氮气专家','双线征服']:['发卡舞者','窄桥稳手','双线决策','山路之王']};
});
fs.writeFileSync(path.join(folder,'data.js'),'window.REVIEW_DATA='+JSON.stringify({status:'proposal-only',maps,rule:'所有补给仅开赛时初始化，玩家与电脑共用，吃掉后整场不补刷；以下为待确认的位置方案。'})+';');
fs.writeFileSync(path.join(folder,'proposal-layout.json'),JSON.stringify({status:'proposal-only',maps},null,2));
const models=JSON.parse(fs.readFileSync(path.join(folder,'models.json'),'utf8'));fs.writeFileSync(path.join(folder,'models.js'),'window.REVIEW_MODELS='+JSON.stringify(models)+';');
console.log('Built three-track scene/obstacle review data; game layouts are unchanged.');
