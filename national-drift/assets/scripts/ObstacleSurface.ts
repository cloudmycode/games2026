import { clamp, HarborTrack, Hazard } from './HarborTrack';

export const mudCarryDistance = 12;

// One deterministic silhouette is shared by the road mesh and tire contact tests.
export function mudEdges(hazard: Hazard, distance: number, inset = 0): [number, number] {
    const t = clamp((distance - hazard.start) / (hazard.end - hazard.start), 0, 1);
    const envelope = Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2)));
    const middle = (hazard.inside + hazard.outside) * .5;
    const half = (hazard.outside - hazard.inside) * .5;
    const meander = .17 * Math.sin(t * Math.PI * 4.4) * envelope;
    const width = Math.max(0, half - inset) * envelope;
    const left = .88 + .08 * Math.sin(t * Math.PI * 7 + .4) + .04 * Math.cos(t * Math.PI * 13);
    const right = .88 + .07 * Math.sin(t * Math.PI * 6 - .7) + .05 * Math.cos(t * Math.PI * 11);
    return [middle + meander - width * left, middle + meander + width * right];
}

export function isMuddy(hazards: readonly Hazard[], distance: number, lateral: number): boolean {
    for (const hazard of hazards) {
        if (hazard.kind !== 'mud' || distance <= hazard.start || distance >= hazard.end) continue;
        const [inside, outside] = mudEdges(hazard, distance);
        if (lateral >= inside && lateral <= outside) return true;
    }
    return false;
}

export interface SpikeSite { x: number; z: number; tx: number; tz: number; height: number; }

export function spikeSites(track: HarborTrack): SpikeSite[] {
    const sites: SpikeSite[] = [];
    for (const hazard of track.hazards) {
        if (hazard.kind !== 'spikes') continue;
        let row = 0;
        for (let d = hazard.start + .48; d < hazard.end - .22; d += .78, row++) {
            const p = track.at(d);
            for (let lane = hazard.inside + .38 + (row % 2) * .18; lane < hazard.outside - .2; lane += .73) {
                sites.push({ x: p.x - p.tz * lane, z: p.z + p.tx * lane,
                    tx: p.tx, tz: p.tz, height: .52 + .045 * Math.sin(sites.length * 1.7) });
            }
        }
    }
    return sites;
}
