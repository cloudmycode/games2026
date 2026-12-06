export type PartSlot = 'tires' | 'armor' | 'weapon';
import { weaponCatalog, weaponDefinition, weaponMaxLevel, WeaponFamily, weaponFamilies, WeaponMode } from './WeaponCatalog';
import { weaponMuzzles } from './WeaponMounts';
export type { WeaponFamily } from './WeaponCatalog';
export { weaponFamilies } from './WeaponCatalog';
export type WeaponInventory = Record<WeaponFamily, PartState>;
export const weaponNames = weaponCatalog.reduce((names, w) => { names[w.id] = w.name; return names; }, {} as Record<WeaponFamily, string>);
export interface WeaponPart extends Part {
    family: WeaponFamily; mode: WeaponMode; automatic: boolean; range: number; speed: number; pellets: number; spread: number; blast: number; capacity: number;
}
export interface PartState { owned: number; equipped: number; }
export type Equipment = Record<PartSlot, PartState>;
export interface Loadout { tires: number; armor: number; weapon: number; }
export interface Part {
    id: string; name: string; level: number; price: number; description: string;
    grip: number; health: number; barrels: number; damage: number; interval: number; heat: number;
    stats: readonly string[];
}
export const partSlots: readonly PartSlot[] = ['tires', 'armor', 'weapon'];
export const slotNames: Record<PartSlot, string> = { tires: '轮胎', armor: '装甲', weapon: '常规武器' };
const base = { grip: 1, health: 0, barrels: 0, damage: 0, interval: .3, heat: .13 };

// Stable IDs, prices, display text, physics and weapon performance live in this one catalogue.
// Prices are the cost of each successive tier; all parts are permanent and shared by owned cars.
export const parts: Record<PartSlot, readonly Part[]> = {
    tires: [
        { ...base, id: 'tires-stock', name: '原厂轮胎', level: 0, price: 0, description: '稳定起步的基础轮胎', stats: ['抓地力 ×1.00', '全车型通用'] },
        { ...base, id: 'tires-sport', name: '运动轮胎', level: 1, price: 430, grip: 1.12, description: '出弯更稳，加速与极速同步提升', stats: ['抓地力 +12%', '浅绿胎圈 · 六辐'] },
        { ...base, id: 'tires-rally', name: '拉力轮胎', level: 2, price: 900, grip: 1.15, description: '加强侧向支撑与泥地稳定', stats: ['抓地力 +15%', '青蓝胎圈 · 加宽胎'] },
        { ...base, id: 'tires-race', name: '竞技轮胎', level: 3, price: 1800, grip: 1.30, description: '铺装路性能更强，泥地需要绕行', stats: ['抓地力 +30%', '金色胎圈 · 加宽胎'] },
    ],
    armor: [
        { ...base, id: 'armor-stock', name: '原厂防护', level: 0, price: 0, description: '车身基础防护', stats: ['生命上限 100', '全车型通用'] },
        { ...base, id: 'armor-reinforced', name: '加固装甲', level: 1, price: 430, health: 30, description: '加装前后防撞梁', stats: ['生命上限 130', '钢制前后防撞梁'] },
        { ...base, id: 'armor-alloy', name: '合金装甲', level: 2, price: 1000, health: 45, description: '强化侧面与轮拱防护', stats: ['生命上限 145', '合金侧裙护板'] },
        { ...base, id: 'armor-heavy', name: '重型装甲', level: 3, price: 1600, health: 75, description: '承受更持久的正面交锋', stats: ['生命上限 175', '重型护板 · 琥珀嵌条'] },
    ],
    weapon: [
        { ...base, id: 'weapon-none', name: '卸下武器', level: 0, price: 0, description: '空置车顶武器槽', stats: ['不发射子弹', '随时可重新装备'] },
        { ...base, id: 'weapon-single', name: '单管机枪', level: 1, price: 0, barrels: 1, damage: 5, interval: .28, heat: .13,
            description: '随车配发，长按连续射击', stats: ['每发 5 伤害 · 单管', '每秒约 3.6 发', '射程 14 米 · 过热冷却'] },
        { ...base, id: 'weapon-twin', name: '双联机枪', level: 2, price: 1500, barrels: 2, damage: 4, interval: .30, heat: .19,
            description: '双管并排，扩大正前方火力', stats: ['每发 4 伤害 · 双管齐射', '每秒约 6.7 发', '射程 15 米 · 更快升温'] },
        { ...base, id: 'weapon-quad', name: '四联机枪', level: 3, price: 2000, barrels: 4, damage: 3, interval: .34, heat: .25,
            description: '上下双排，适合短促爆发', stats: ['每发 3 伤害 · 四管齐射', '每秒约 11.8 发', '射程 16 米 · 需控制点射'] },
    ],
};

export function partAt(slot: PartSlot, level: number): Part { return parts[slot][level] || parts[slot][0]; }
export function defaultEquipment(tireLevel = 0): Equipment {
    return { tires: { owned: tireLevel, equipped: tireLevel }, armor: { owned: 0, equipped: 0 }, weapon: { owned: 1, equipped: 1 } };
}
export function validEquipment(value: Equipment): boolean {
    return !!value && typeof value === 'object' && partSlots.every(slot => {
        const state = value[slot];
        return !!state && Number.isInteger(state.owned) && state.owned >= 0
            && state.owned < parts[slot].length && Number.isInteger(state.equipped)
            && state.equipped >= 0 && state.equipped <= state.owned;
    });
}
export function barrelOffsets(level: number): number[] {
    return level === 3 ? [-.24, .24, -.56, .56] : level === 2 ? [-.24, .24] : level === 1 ? [0] : [];
}
export function barrelHeight(index: number): number { return index > 1 ? 2.37 : 2.12; }

export function weaponPart(family: WeaponFamily, level: number): WeaponPart {
    const w = weaponDefinition(family), strength = Math.max(0, Math.min(weaponMaxLevel(family), level)), upgrade = Math.max(0, strength - 1);
    return { ...base, id: w.id + '-' + strength, family, name: w.name, level: strength,
        description: w.description, price: strength === 1 ? w.price : w.upgrades[strength - 2] || 0,
        stats: [], mode: w.mode, automatic: w.automatic, barrels: strength ? 1 : 0,
        damage: strength ? Math.round(w.damage * (1 + upgrade * .12) * 10) / 10 : 0,
        interval: w.interval * (1 - upgrade * .05), heat: w.heat,
        range: strength ? w.range + upgrade * (family === 'sniper' ? 2 : family === 'flame' ? 0 : 1) : 0,
        speed: w.speed, pellets: w.pellets || 1, spread: w.spread || 0, blast: w.blast || 0,
        capacity: strength ? (family === 'sniper' ? 5 : Math.round(w.capacity * (1 + upgrade * .15))) : 0 };
}
export function weaponBarrels(_family: WeaponFamily, level: number): number[] { return level > 0 ? [0] : []; }
export function weaponMuzzle(family: WeaponFamily, _index = 0): { forward: number; height: number } { return weaponMuzzles[family]; }
export function weaponStats(part: WeaponPart): string[] {
    if (!part.level) return ['车顶武器槽空置', '选择已拥有武器即可重新装备', '不会发射子弹'];
    const power = part.mode === 'flame' ? '持续伤害 ' + Math.round(part.damage / part.interval) + ' / 秒 · 余燃 1 秒'
        : part.mode === 'pellet' ? part.pellets + ' 颗 × ' + part.damage + ' 伤害'
        : '每发 ' + part.damage + ' 伤害' + (part.blast ? ' · 爆炸半径 ' + part.blast.toFixed(1) + ' 米' : '');
    return [power, '射程 ' + part.range + ' 米 · 间隔 ' + part.interval.toFixed(2) + ' 秒',
        part.family === 'sniper' ? '五发弹匣 · 最近目标必中 · 按次上膛射击' : (part.automatic ? '按住连续射击' : '按一次射一发') + ' · ' + part.capacity + (part.family === 'flame' ? ' 燃料' : ' 发')];
}
export function defaultWeapons(rifle: PartState = { owned: 1, equipped: 1 }): WeaponInventory {
    return weaponFamilies.reduce((inventory, f) => { inventory[f] = f === 'rifle' ? { ...rifle } : { owned: 0, equipped: 0 }; return inventory; }, {} as WeaponInventory);
}
export function validWeapons(inventory: WeaponInventory): boolean {
    return !!inventory && weaponFamilies.every(family => {
        const state = inventory[family];
        return !!state && Number.isInteger(state.owned) && state.owned >= 0 && state.owned <= weaponMaxLevel(family)
            && Number.isInteger(state.equipped) && state.equipped >= 0 && state.equipped <= state.owned;
    });
}
