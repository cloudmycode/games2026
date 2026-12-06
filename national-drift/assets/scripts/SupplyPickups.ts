import { HarborTrack } from './HarborTrack';
import { ArmedRacer } from './GunBattle';
import { RoadRoute } from './MountainRoad';
export type SupplyKind = 'medical' | 'ammo' | 'nitro';
export interface SupplyItem { id: number; kind: SupplyKind; x: number; z: number; distance: number; lateral: number; age: number; route?: RoadRoute; }
export interface SupplySlot { kind: SupplyKind; distance: number; lateral: number; route: RoadRoute; }
/** Current initial stock; the proposed scene layouts remain separate review documents. */
export function initialSupplySlots(track: HarborTrack): SupplySlot[] {
    if(track.id==='twilight')return [
        {kind:'nitro',distance:.075*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.27*track.length,lateral:-2.5,route:'main'},
        {kind:'medical',distance:.43*track.length,lateral:2.5,route:'main'},
        {kind:'nitro',distance:.66*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.73*track.length,lateral:-2.5,route:'main'},
        {kind:'medical',distance:.96*track.length,lateral:2.5,route:'main'},
    ];
    if(track.id==='snow')return [
        {kind:'nitro',distance:.07*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.24*track.length,lateral:-2.5,route:'main'},
        {kind:'medical',distance:.41*track.length,lateral:2.5,route:'main'},
        {kind:'nitro',distance:.70*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.81*track.length,lateral:-2.5,route:'main'},
        {kind:'medical',distance:.94*track.length,lateral:2.5,route:'main'},
    ];
    if(track.id==='oasis')return [
        {kind:'nitro',distance:.065*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.23*track.length,lateral:-2.6,route:'main'},
        {kind:'medical',distance:.39*track.length,lateral:2.6,route:'main'},
        {kind:'nitro',distance:.60*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.74*track.length,lateral:-2.6,route:'main'},
        {kind:'medical',distance:.93*track.length,lateral:2.6,route:'main'},
    ];
    if (track.id === 'town') return [
        {kind:'nitro',distance:.075*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.22*track.length,lateral:-2.6,route:'main'},
        {kind:'medical',distance:.36*track.length,lateral:2.6,route:'main'},
        {kind:'nitro',distance:.62*track.length,lateral:0,route:'main'},
        {kind:'ammo',distance:.70*track.length,lateral:2.6,route:'main'},
        {kind:'medical',distance:.92*track.length,lateral:-2.6,route:'main'},
    ];
    if (track.id === 'windmill') return [
        { kind: 'nitro', distance: .075 * track.length, lateral: 0, route: 'main' },
        { kind: 'ammo', distance: .13 * track.length, lateral: -2.6, route: 'main' },
        { kind: 'medical', distance: .35 * track.length, lateral: -2.6, route: 'main' },
        { kind: 'ammo', distance: .49 * track.length, lateral: 2.6, route: 'main' },
        { kind: 'nitro', distance: .57 * track.length, lateral: 0, route: 'main' },
        { kind: 'medical', distance: .94 * track.length, lateral: 2.6, route: 'main' },
    ];
    const slots: SupplySlot[] = [];
    for (let i = 0; i < 4; i++) {
        const distance = (.12 + i * .23) * track.length, mountain = track.mountain;
        slots.push({ kind: i % 2 === 0 ? 'ammo' : 'medical', distance, lateral: i % 2 ? 3.2 : -3.2,
            route: mountain && distance >= mountain.start && distance <= mountain.end ? 'outer' : 'main' });
    }
    if (track.mountain) {
        const { start, end } = track.mountain;
        slots.push({ kind: 'medical', distance: start + (end - start) * .32, lateral: -2.7, route: 'outer' },
            { kind: 'ammo', distance: start + (end - start) * .70, lateral: 2.7, route: 'outer' });
    }
    slots.push({ kind: 'nitro', distance: track.length * .08, lateral: 0, route: 'main' },
        { kind: 'nitro', distance: track.mountain ? track.mountain.turns[0].end + 12 : track.length * (track.id === 'harbor' ? .46 : .60), lateral: 0, route: 'main' });
    return slots;
}
/** One shared, finite initial stock. No timer, lap refill, or random in-race spawns. */
export class SupplyPickups {
    readonly items: SupplyItem[] = [];
    playerCollected = 0;
    playerNitroCollected = 0;
    playerAmmoCollected = 0;
    playerRepairCollected = 0;
    private id = 0;
    constructor(private readonly track: HarborTrack) { this.restart(); }
    restart(): void {
        this.items.length = 0; this.playerCollected = this.playerNitroCollected = this.playerAmmoCollected = this.playerRepairCollected = this.id = 0;
        for (const slot of initialSupplySlots(this.track)) this.place(slot);
    }
    update(dt: number, racers: readonly ArmedRacer[]): void {
        let remaining = 0;
        for (const item of this.items) {
            item.age += dt; let collected = false;
            if (item.age >= .42) for (const racer of racers) {
                if (!racer.car.active || Math.hypot(item.x - racer.car.x, item.z - racer.car.z) > 1.55) continue;
                let amount = 0;
                if (item.kind === 'nitro') amount = Number(racer.car.collectNitro());
                else if (item.kind === 'medical') amount = racer.car.heal(Math.ceil(racer.car.maxHealth * .30));
                else if (racer.gun.level > 0) {
                    amount = Math.min(racer.gun.capacity - racer.gun.ammo, Math.max(1, Math.ceil(racer.gun.capacity * .35)));
                    racer.gun.ammo += amount;
                }
                if (amount > 0) {
                    collected = true;
                    if (racer.id === 0) {
                        this.playerCollected++;
                        if (item.kind === 'nitro') this.playerNitroCollected++;
                        else if (item.kind === 'ammo') this.playerAmmoCollected++;
                        else this.playerRepairCollected++;
                    }
                    break;
                }
            }
            if (!collected) this.items[remaining++] = item;
        }
        this.items.length = remaining;
    }
    private place(slot: SupplySlot): void {
        for (const offset of [0, -1.5, 1.5, -3, 3]) for (const lateral of [slot.lateral, 0, -3.2, 3.2]) {
            const point = this.track.at(slot.distance + offset, slot.route);
            if (this.track.laneClearance(point.distance, lateral, slot.route) < 1.15
                || slot.route === 'main' && this.track.hazards.some(h => point.distance >= h.start - 1 && point.distance <= h.end + 1 && lateral >= h.inside - 1 && lateral <= h.outside + 1)) continue;
            const x = point.x - point.tz * lateral, z = point.z + point.tx * lateral;
            if (this.items.some(item => Math.hypot(item.x - x, item.z - z) < 5)) continue;
            this.items.push({ id: this.id++, kind: slot.kind, x, z, distance: point.distance, lateral, age: 0, route: slot.route }); return;
        }
        throw new Error('Initial supply has no safe road position: ' + this.track.id + ' ' + slot.kind);
    }
}
