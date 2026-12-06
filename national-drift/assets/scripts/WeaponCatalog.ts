/** Independent weapon models in presentation order. Every weapon ID stores its own upgrade level. */
export const weaponFamilies = ['pistol', 'revolver', 'smg', 'rifle', 'rifleB', 'shotgun', 'sniper', 'lmg', 'hmg', 'grenade', 'flame', 'rocket', 'minigun'] as const;
export type WeaponFamily = typeof weaponFamilies[number];
/** Shared vehicle presentation multiplier; inspection views retain the approved physical proportions. */
export const weaponMountScale = 1.25;
export type WeaponMode = 'bullet' | 'pellet' | 'sniper' | 'grenade' | 'flame' | 'rocket';
export interface WeaponDefinition {
    id: WeaponFamily; source: string; name: string; shortName: string; nameEn: string;
    description: string; descriptionEn: string; mode: WeaponMode; automatic: boolean;
    damage: number; interval: number; range: number; speed: number; capacity: number; heat: number;
    pellets?: number; spread?: number; blast?: number; price: number; upgrades: readonly [number, number];
    /** Reference length in metres, before the shared vehicle presentation multiplier. */
    length: number;
}
export const weaponCatalog: readonly WeaponDefinition[] = [
    { id: 'pistol', source: 'handgun', name: '手枪', shortName: '手枪', nameEn: 'Handgun',
        description: '按一次射一发，低后坐力、射速适中，适合入门', descriptionEn: 'One shot per press. Light damage and steady handling.',
        mode: 'bullet', automatic: false, damage: 8, interval: .60, range: 12, speed: 60, capacity: 24, heat: .05,
        price: 430, upgrades: [600, 850], length: 0.52 },
    { id: 'revolver', source: 'revolver', name: '左轮手枪', shortName: '左轮', nameEn: 'Revolver',
        description: '按次单发，射速较慢，单发伤害更高', descriptionEn: 'Slow single shots with stronger stopping power.',
        mode: 'bullet', automatic: false, damage: 16, interval: 1.0, range: 13, speed: 62, capacity: 12, heat: .08,
        price: 750, upgrades: [900, 1200], length: 0.58 },
    { id: 'smg', source: 'submachinegun', name: '冲锋枪', shortName: '冲锋枪', nameEn: 'Submachine Gun',
        description: '按住高速连射，单发较轻，近距追击更灵活', descriptionEn: 'Hold for rapid fire. Light rounds and short range.',
        mode: 'bullet', automatic: true, damage: 4, interval: .105, range: 11, speed: 62, capacity: 40, heat: .035,
        price: 1000, upgrades: [1200, 1600], length: 0.6 },
    { id: 'rifle', source: 'assault_rifle_A', name: '突击步枪 A', shortName: '步枪 A', nameEn: 'Assault Rifle A',
        description: '按住稳定连射，兼顾伤害、射程与弹药', descriptionEn: 'Balanced automatic fire, range and ammunition.',
        mode: 'bullet', automatic: true, damage: 7, interval: .20, range: 15, speed: 66, capacity: 40, heat: .065,
        price: 1300, upgrades: [1500, 2000], length: 0.9 },
    { id: 'rifleB', source: 'assault_rifle_B', name: '突击步枪 B', shortName: '步枪 B', nameEn: 'Assault Rifle B',
        description: '快射型连发，射速更高，需要留意枪管热量', descriptionEn: 'Faster automatic fire; manage barrel heat.',
        mode: 'bullet', automatic: true, damage: 6, interval: .13, range: 16, speed: 68, capacity: 45, heat: .055,
        price: 1600, upgrades: [1800, 2400], length: 0.85 },
    { id: 'shotgun', source: 'shotgun', name: '霰弹枪', shortName: '霰弹枪', nameEn: 'Shotgun',
        description: '按次单发，近距六颗散射，贴身命中杀伤更大', descriptionEn: 'One shell per press, six pellets in a close-range cone.',
        mode: 'pellet', automatic: false, damage: 5, interval: .95, range: 8, speed: 55, capacity: 12, heat: .20, pellets: 6, spread: .20,
        price: 1900, upgrades: [2100, 2800], length: 1.0 },
    { id: 'sniper', source: 'sniper_rifle', name: '狙击步枪', shortName: '狙击枪', nameEn: 'Sniper Rifle',
        description: '仅五发；点击后红光瞄准，再自动命中最近对手并拉栓上膛', descriptionEn: 'Five rounds. Press for a brief red laser aim, hit the nearest rival in range, then cycle the bolt.',
        mode: 'sniper', automatic: false, damage: 52, interval: 2.30, range: 24, speed: 0, capacity: 5, heat: .05,
        price: 2400, upgrades: [2600, 3400], length: 1.25 },
    { id: 'lmg', source: 'light_machinegun', name: '轻机枪', shortName: '轻机枪', nameEn: 'Light Machine Gun',
        description: '按住持续连射，适合中距离压制，注意节约弹药', descriptionEn: 'Sustained automatic fire. Controlled bursts preserve ammunition.',
        mode: 'bullet', automatic: true, damage: 6, interval: .14, range: 17, speed: 66, capacity: 60, heat: .055,
        price: 2800, upgrades: [3000, 3800], length: 0.95 },
    { id: 'hmg', source: 'heavy_machinegun', name: '重机枪', shortName: '重机枪', nameEn: 'Heavy Machine Gun',
        description: '重型连射，射速略慢、单发更重，过热后需冷却', descriptionEn: 'Slower heavy automatic rounds with high per-hit damage.',
        mode: 'bullet', automatic: true, damage: 10, interval: .24, range: 18, speed: 68, capacity: 40, heat: .11,
        price: 3200, upgrades: [3500, 4400], length: 1.05 },
    { id: 'grenade', source: 'grenade_launcher', name: '榴弹发射器', shortName: '榴弹枪', nameEn: 'Grenade Launcher',
        description: '按次抛射，继承车速，落地或命中后范围爆炸', descriptionEn: 'Arcing grenades inherit car velocity and explode on impact or landing.',
        mode: 'grenade', automatic: false, damage: 26, interval: 1.45, range: 16, speed: 24, capacity: 8, heat: .16, blast: 2.7,
        price: 3700, upgrades: [4000, 5100], length: 0.8 },
    { id: 'flame', source: 'flamethrower', name: '喷火器', shortName: '喷火器', nameEn: 'Flamethrower',
        description: '按住喷射六米锥形火焰；持续耗油，脱离后余燃一秒', descriptionEn: 'Hold for a six-metre flame cone. Burns fuel continuously and leaves brief afterburn.',
        mode: 'flame', automatic: true, damage: 2, interval: .10, range: 6, speed: 0, capacity: 60, heat: .012, spread: .32,
        price: 4200, upgrades: [4500, 5700], length: 0.95 },
    { id: 'rocket', source: 'rocket_launcher', name: '火箭筒', shortName: '火箭筒', nameEn: 'Rocket Launcher',
        description: '按次发射直线火箭，弹药少、射速慢，命中范围杀伤高', descriptionEn: 'Slow, scarce rockets fly straight and cause a powerful area blast.',
        mode: 'rocket', automatic: false, damage: 48, interval: 1.90, range: 22, speed: 42, capacity: 6, heat: .18, blast: 3.4,
        price: 4800, upgrades: [5200, 6600], length: 1.2 },
    { id: 'minigun', source: 'minigun', name: '加特林机枪', shortName: '加特林', nameEn: 'Minigun',
        description: '按住超高速连射，弹药有限，短促爆发兼顾节弹与散热', descriptionEn: 'Extremely fast automatic fire. Use short bursts to control heat.',
        mode: 'bullet', automatic: true, damage: 4, interval: .07, range: 18, speed: 72, capacity: 60, heat: .045,
        price: 5600, upgrades: [6000, 7500], length: 1.1 },
];
export function weaponDefinition(id: WeaponFamily): WeaponDefinition { return weaponCatalog.find(w => w.id === id)!; }

export function weaponMaxLevel(id: WeaponFamily): number { return weaponDefinition(id).upgrades.length + 1; }
