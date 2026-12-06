import { weaponCatalog } from './WeaponCatalog';
import { WeaponFamily, weaponPart } from './PartsCatalog';
import { Vehicle } from './VehicleCatalog';
import { metricQuality, MetricScaleId } from './MetricScales';

export type GearSlot = 'tires' | 'nitro' | 'armor' | 'weapon';
export interface Gear {
    id: string; slot: GearSlot; name: string; description: string; variant: number;
    price: number; upgrades: readonly number[]; condition?: 'harbor-podium' | 'harbor-gold' | 'quarry-podium' | 'mountain-podium';
    shortName?: string; nameEn?: string; descriptionEn?: string;
    grip?: readonly number[]; hp?: readonly number[]; speed?: readonly number[];
    acc?: readonly number[]; wet?: readonly number[]; duration?: readonly number[]; boost?: readonly number[];
    family?: WeaponFamily;
}
export interface GearLibrary {
    owned: Record<string, number>; unlocked: Record<string, boolean>; selected: Record<GearSlot, string | null>;
}
export const gearSlots: readonly GearSlot[] = ['tires', 'nitro', 'armor', 'weapon'];
export const gearSlotNames: Record<GearSlot, string> = { tires: '轮胎', nitro: '气瓶', armor: '装甲', weapon: '武器' };
export const gearCatalog: readonly Gear[] = [
    { id: 'sport', slot: 'tires', name: '街道运动胎', description: '出弯更稳，同时改善加速与极速', variant: 1, price: 430, upgrades: [700, 1000],
        grip: [.12, .20, .28], speed: [1.8, 3, 4.5], acc: [-.10, -.18, -.26], wet: [.74, .77, .80] },
    { id: 'rally', slot: 'tires', name: '湿地拉力胎', description: '泥地更稳定，适度牺牲极速', variant: 2, price: 900, upgrades: [1100, 1500],
        grip: [.15, .23, .31], speed: [-.5, 0, .5], acc: [.03, .01, -.01], wet: [.86, .90, .94] },
    { id: 'slick', slot: 'tires', name: '竞技热熔胎', description: '铺装路更快，泥地建议绕行', variant: 3, price: 1800, upgrades: [2000, 2700], condition: 'harbor-gold',
        grip: [.30, .38, .46], speed: [6, 8, 10], acc: [-.22, -.30, -.38], wet: [.64, .66, .68] },
    { id: 'standard', slot: 'nitro', name: '标准氮气瓶', description: '轻巧可靠，稳定持续喷射', variant: 0, price: 0, upgrades: [650, 950],
        duration: [0, .6, 1.2], boost: [0, 3, 6], acc: [0, -.04, -.08] },
    { id: 'capacity', slot: 'nitro', name: '长效储能气瓶', description: '喷射更久，瓶重略微影响起步', variant: 1, price: 1100, upgrades: [1300, 1700], condition: 'harbor-podium',
        duration: [1, 1.5, 2], boost: [0, 2, 4], acc: [.08, .07, .06] },
    { id: 'light', slot: 'nitro', name: '轻量竞速气瓶', description: '爆发极速更高，持续时间较短', variant: 2, price: 1500, upgrades: [1700, 2300],
        duration: [-.2, 0, .2], boost: [12, 15, 18], acc: [-.08, -.10, -.12] },
    { id: 'steel', slot: 'armor', name: '钢制防撞装甲', description: '基础耐久提升，保持轻量手感', variant: 1, price: 430, upgrades: [750, 1100],
        hp: [30, 50, 70], speed: [0, -.3, -.5], acc: [0, .02, .03] },
    { id: 'alloy', slot: 'armor', name: '合金侧围装甲', description: '更多生命值，增加少量负重', variant: 2, price: 1000, upgrades: [1300, 1700],
        hp: [45, 65, 85], speed: [-1, -.8, -.5], acc: [.10, .08, .06], grip: [-.02, -.015, -.01] },
    { id: 'heavy', slot: 'armor', name: '重型防爆装甲', description: '承受持续交锋，牺牲部分机动', variant: 3, price: 1600, upgrades: [1800, 2400],
        hp: [75, 95, 115], speed: [-3, -2.5, -2], acc: [.18, .16, .14], grip: [-.05, -.045, -.04] },
    ...weaponCatalog.map((w, index) => ({ id: w.id, slot: 'weapon' as const, family: w.id, name: w.name,
        shortName: w.shortName, nameEn: w.nameEn, descriptionEn: w.descriptionEn,
        description: w.description, variant: index, price: w.price, upgrades: w.upgrades,
        speed: [0, -.1, -.2], acc: [0, .01, .02] })),
];
export const gearMaxLevel = (item: Gear): number => item.upgrades.length + 1;
export const gearById = (id: string): Gear | undefined => gearCatalog.find(item => item.id === id);
export const gripQuality = (value: number): number => metricQuality('grip', value);
export const gearAt = (slot: GearSlot): readonly Gear[] => gearCatalog.filter(item => item.slot === slot);
export function gearValue(item: Gear | undefined, key: 'grip' | 'hp' | 'speed' | 'acc' | 'wet' | 'duration' | 'boost', level: number): number {
    return level > 0 ? item?.[key]?.[level - 1] ?? 0 : 0;
}
export function defaultLibrary(): GearLibrary {
    const library: GearLibrary = { owned: {}, unlocked: {}, selected: { tires: null, nitro: 'standard', armor: null, weapon: 'rifle' } };
    for (const item of gearCatalog) { library.owned[item.id] = 0; library.unlocked[item.id] = !item.condition; }
    library.owned.standard = library.owned.rifle = 1;
    library.unlocked.rifle = true;
    return library;
}
export function validLibrary(library: GearLibrary): boolean {
    return !!library && !!library.owned && !!library.unlocked && !!library.selected
        && gearCatalog.every(item => Number.isInteger(library.owned[item.id]) && library.owned[item.id] >= 0 && library.owned[item.id] <= gearMaxLevel(item)
            && typeof library.unlocked[item.id] === 'boolean' && (!library.owned[item.id] || library.unlocked[item.id]))
        && gearSlots.every(slot => { const id = library.selected[slot]; return id === null ? slot !== 'nitro' : gearById(id)?.slot === slot && library.owned[id] > 0; });
}
export const cloneLibrary = (library: GearLibrary): GearLibrary => ({ owned: { ...library.owned }, unlocked: { ...library.unlocked }, selected: { ...library.selected } });
export interface CarMetrics { speed: number; acceleration: number; grip: number; health: number; damage: number; nitro: number; boost: number; wet: number; }
export function carMetrics(vehicle: Vehicle, library: GearLibrary, preview?: { id: string; level: number }): CarMetrics {
    const selected = { ...library.selected }; if (preview) selected[gearById(preview.id)!.slot] = preview.id;
    const values: CarMetrics = { speed: vehicle.topSpeed * 3.6, acceleration: (1000 / 60) / vehicle.acceleration, grip: vehicle.grip,
        health: 100, damage: 0, nitro: 2.2, boost: vehicle.boostSpeed * 3.6, wet: .72 };
    for (const slot of gearSlots) {
        const id = selected[slot]; if (!id) continue;
        const item = gearById(id)!, level = preview?.id === id ? preview.level : library.owned[id];
        values.speed += gearValue(item, 'speed', level); values.acceleration += gearValue(item, 'acc', level);
        values.grip += vehicle.grip * gearValue(item, 'grip', level); values.health += gearValue(item, 'hp', level);
        values.nitro += gearValue(item, 'duration', level); values.boost += gearValue(item, 'boost', level);
        if (slot === 'tires') values.wet = gearValue(item, 'wet', level);
        if (item.family) { const gun = weaponPart(item.family, level); values.damage = gun.damage * (item.family === 'shotgun' ? gun.pellets : gun.barrels); }
    }
    return values;
}
export interface GearMetric { scale: MetricScaleId; name: string; value: number; next: number; unit: string; digits: number; quality: (v: number) => number; inverse?: boolean; }
export function gearMetrics(vehicle: Vehicle, library: GearLibrary, item: Gear): GearMetric[] {
    const level = Math.max(1, library.owned[item.id]), next = Math.min(gearMaxLevel(item), level + 1);
    const a = carMetrics(vehicle, library, { id: item.id, level }), b = carMetrics(vehicle, library, { id: item.id, level: next });
    const spec = (name: string, value: number, following: number, unit: string, digits: number, scale: MetricScaleId, inverse = false): GearMetric => ({ scale, name, value, next: following, unit, digits, quality: v => metricQuality(scale, v), inverse });
    const speed = () => spec('装后极速', a.speed, b.speed, 'km/h', 1, 'speed');
    const acceleration = () => spec('0–60 加速 · 越低越好', a.acceleration, b.acceleration, 's', 2, 'acceleration', true);
    if (item.slot === 'tires') return [spec('抓地系数', a.grip, b.grip, '×', 2, 'grip'),
        spec('湿地速度保留', a.wet * 100, b.wet * 100, '%', 0, 'wet'), speed(), acceleration()];
    if (item.slot === 'nitro') return [spec('持续喷射', a.nitro, b.nitro, 's', 1, 'nitro'),
        spec('氮气极速', a.boost, b.boost, 'km/h', 1, 'boost'), spec('氮气储量', 100, 100, '点', 0, 'nitroCapacity'), acceleration()];
    if (item.slot === 'armor') return [spec('生命上限', a.health, b.health, 'HP', 0, 'health'), speed(), acceleration(),
        spec('操控抓地', a.grip, b.grip, '×', 2, 'grip')];
    const gun = weaponPart(item.family!, level), following = weaponPart(item.family!, next);
    return [spec(item.family === 'flame' ? '持续伤害 / 秒' : '单轮理论伤害', item.family === 'flame' ? gun.damage / gun.interval : a.damage, item.family === 'flame' ? following.damage / following.interval : b.damage, '点', 0, 'damage'), spec('有效射程', gun.range, following.range, 'm', 0, 'range'),
        spec('开火间隔 · 越低越好', gun.interval, following.interval, 's', 2, 'fireInterval', true),
        spec(item.family === 'flame' ? '燃料容量' : '弹药容量', gun.capacity, following.capacity, item.family === 'flame' ? '格' : '发', 0, gun.capacity > 30 ? 'rifleAmmo' : gun.capacity > 14 ? 'shotgunAmmo' : 'grenadeAmmo')];
}
