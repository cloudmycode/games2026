import { TrackId } from './HarborTrack';
export interface RaceAchievements { driftSeconds: number; hits: number; boosts: number; healthRatio: number; innerRoute: boolean; outerRoute: boolean;
    mountainDriftMask?: number; mountainBridgePasses?: number; mountainRouteMask?: number;
    suppliesCollected?: number; wallContacts?: number; snowBridgePasses?: number; }
export interface Achievement { id: string; track: TrackId; name: string; goal: string; coins: number; reached(place: number, stats: RaceAchievements): boolean; }
export interface AchievementRow { id: string; name: string; goal: string; coins: number; claimed: boolean; }
export const achievements: readonly Achievement[] = [
    {id:'twilight.finish',track:'twilight',name:'暮光初行',goal:'完成暮光环城比赛',coins:140,reached:()=>true},
    {id:'twilight.drift',track:'twilight',name:'霓虹舞步',goal:'一场完赛中累计漂移 6 秒',coins:160,reached:(_,s)=>s.driftSeconds>=6},
    {id:'twilight.health',track:'twilight',name:'环城稳手',goal:'完赛时保留至少 70% 生命',coins:140,reached:(_,s)=>s.healthRatio>=.70},
    {id:'twilight.gold',track:'twilight',name:'暮光领跑',goal:'获得暮光环城第一名',coins:220,reached:place=>place===1},
    {id:'snow.finish',track:'snow',name:'湖畔初行',goal:'完成雪松湖畔比赛',coins:130,reached:()=>true},
    {id:'snow.drift',track:'snow',name:'湖桥稳手',goal:'一场完赛中两次通过湖口短桥且不撞护栏',coins:150,reached:(_,s)=>(s.snowBridgePasses??0)>=2},
    {id:'snow.health',track:'snow',name:'雪松稳手',goal:'完赛时保留至少 70% 生命',coins:130,reached:(_,s)=>s.healthRatio>=.70},
    {id:'snow.gold',track:'snow',name:'湖畔领跑',goal:'获得雪松湖畔第一名',coins:210,reached:place=>place===1},
    {id:'oasis.finish',track:'oasis',name:'绿洲初行',goal:'完成赤沙绿洲比赛',coins:120,reached:()=>true},
    {id:'oasis.drift',track:'oasis',name:'绿洲冲刺',goal:'一场完赛中成功使用氮气 3 次',coins:140,reached:(_,s)=>s.boosts>=3},
    {id:'oasis.health',track:'oasis',name:'沙海稳手',goal:'完赛时保留至少 70% 生命',coins:120,reached:(_,s)=>s.healthRatio>=.70},
    {id:'oasis.gold',track:'oasis',name:'绿洲领跑',goal:'获得赤沙绿洲第一名',coins:200,reached:place=>place===1},
    { id:'town.finish',track:'town',name:'河湾初行',goal:'完成青石河湾镇比赛',coins:110,reached:()=>true },
    { id:'town.drift',track:'town',name:'街角走线',goal:'一场完赛中护栏碰撞不超过 3 次',coins:130,reached:(_,s)=>s.wallContacts!==undefined&&s.wallContacts<=3 },
    { id:'town.health',track:'town',name:'古镇稳手',goal:'完赛时保留至少 70% 生命',coins:110,reached:(_,s)=>s.healthRatio>=.70 },
    { id:'town.gold',track:'town',name:'河湾领跑',goal:'获得青石河湾镇第一名',coins:190,reached:place=>place===1 },
    { id: 'windmill.finish', track: 'windmill', name: '稻香初见', goal: '完成稻香风车村比赛', coins: 100, reached: () => true },
    { id: 'windmill.drift', track: 'windmill', name: '田园补给', goal: '一场完赛中拾取至少 1 个赛道补给', coins: 120, reached: (_, s) => (s.suppliesCollected??0)>=1 },
    { id: 'windmill.health', track: 'windmill', name: '丰收归途', goal: '完赛时保留至少 70% 生命', coins: 100, reached: (_, s) => s.healthRatio >= .70 },
    { id: 'windmill.gold', track: 'windmill', name: '风车领跑', goal: '获得稻香风车村第一名', coins: 180, reached: place => place === 1 },
    { id: 'harbor.finish', track: 'harbor', name: '港口新秀', goal: '完成货柜港比赛', coins: 40, reached: () => true },
    { id: 'harbor.drift', track: 'harbor', name: '弯道舞者', goal: '一场完赛中累计漂移 3 秒', coins: 60, reached: (_, s) => s.driftSeconds >= 3 },
    { id: 'harbor.hits', track: 'harbor', name: '精准压制', goal: '一场完赛中有效命中对手 6 次', coins: 80, reached: (_, s) => s.hits >= 6 },
    { id: 'harbor.gold', track: 'harbor', name: '港口之王', goal: '获得货柜港第一名', coins: 120, reached: place => place === 1 },
    { id: 'quarry.podium', track: 'quarry', name: '砂石突围', goal: '赤土采石场进入前三名', coins: 100, reached: place => place <= 3 },
    { id: 'quarry.health', track: 'quarry', name: '钢铁防线', goal: '完赛时保留至少 70% 生命', coins: 100, reached: (_, s) => s.healthRatio >= .70 },
    { id: 'quarry.boosts', track: 'quarry', name: '氮气专家', goal: '一场完赛中成功使用氮气 2 次', coins: 80, reached: (_, s) => s.boosts >= 2 },
    { id: 'quarry.routes', track: 'quarry', name: '双线征服', goal: '一场完赛中分别走过内线与外线', coins: 120, reached: (_, s) => s.innerRoute && s.outerRoute },
    { id: 'mountain.drift', track: 'mountain', name: '发卡舞者', goal: '一场完赛中在 H1、H2、H3 各漂移至少 0.3 秒', coins: 120, reached: (_, s) => s.mountainDriftMask === 7 },
    { id: 'mountain.bridge', track: 'mountain', name: '窄桥稳手', goal: '一场完赛中两次过窄桥，桥区不撞护栏', coins: 100, reached: (_, s) => (s.mountainBridgePasses ?? 0) >= 2 },
    { id: 'mountain.routes', track: 'mountain', name: '双线决策', goal: '一场完赛中分别走过窄桥和山腰外线', coins: 100, reached: (_, s) => s.mountainRouteMask === 3 },
    { id: 'mountain.gold', track: 'mountain', name: '山路之王', goal: '获得盘山公路第一名', coins: 180, reached: place => place === 1 },
];
export function validAchievements(value: unknown): value is string[] {
    return Array.isArray(value) && new Set(value).size === value.length && value.every(id => achievements.some(a => a.id === id));
}
export function achievementCoins(ids: readonly string[]): number { return ids.reduce((sum, id) => sum + (achievements.find(a => a.id === id)?.coins ?? 0), 0); }
export function newlyReached(track: TrackId, place: number, stats: RaceAchievements, claimed: readonly string[]): string[] {
    if (![stats.driftSeconds, stats.hits, stats.boosts, stats.healthRatio].every(v => Number.isFinite(v) && v >= 0) || stats.healthRatio > 1
        || !Number.isInteger(stats.hits) || !Number.isInteger(stats.boosts) || typeof stats.innerRoute !== 'boolean' || typeof stats.outerRoute !== 'boolean') return [];
    for (const [value, max] of [[stats.mountainDriftMask ?? 0, 7], [stats.mountainBridgePasses ?? 0, 3], [stats.mountainRouteMask ?? 0, 3],
        [stats.suppliesCollected ?? 0, 100], [stats.wallContacts ?? 0, 100000], [stats.snowBridgePasses ?? 0, 3]]) {
        if (!Number.isInteger(value) || value < 0 || value > max) return [];
    }
    return achievements.filter(a => a.track === track && !claimed.includes(a.id) && a.reached(place, stats)).map(a => a.id);
}
