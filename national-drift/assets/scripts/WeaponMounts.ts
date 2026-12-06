// Shared source-car mount heights keep every weapon aligned to its vehicle.
import type { VehicleId } from './VehicleCatalog';
import { simpleCars } from './SimpleRacerData';
export const weaponMuzzles = {"pistol": {"height": 1.786034, "forward": 0.46848}, "revolver": {"height": 1.761812, "forward": 0.656772}, "smg": {"height": 1.796975, "forward": 0.316135}, "rifle": {"height": 1.879349, "forward": 0.657541}, "rifleB": {"height": 1.797584, "forward": 0.844334}, "shotgun": {"height": 1.92529, "forward": 0.98493}, "sniper": {"height": 1.781, "forward": 1.236429}, "lmg": {"height": 1.808151, "forward": 0.710466}, "hmg": {"height": 1.729284, "forward": 0.833622}, "grenade": {"height": 1.795704, "forward": 0.520092}, "flame": {"height": 1.691188, "forward": 0.741902}, "rocket": {"height": 1.867941, "forward": 0.508805}, "minigun": {"height": 1.810483, "forward": 0.86882}};
export function weaponRoofOffset(id: VehicleId): number { return simpleCars[id].weaponOffsetY; }
