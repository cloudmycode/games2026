import { GunState } from './GunBattle';
/** Display units only: firing continues to deduct the actual number of projectiles. */
export function ammoDisplay(gun: Pick<GunState, 'family' | 'capacity' | 'ammo'>): { unit: number; cells: number; fill: number[] } {
    const unit = gun.capacity > 30 ? 10 : 1, cells = Math.ceil(gun.capacity / unit);
    const ammo = Math.max(0, Math.min(gun.capacity, gun.ammo));
    return { unit, cells, fill: Array.from({ length: cells }, (_, i) => Math.max(0, Math.min(1, (ammo - i * unit) / Math.min(unit, gun.capacity - i * unit)))) };
}
