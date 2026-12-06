import { HarborTrack } from './HarborTrack';
import type { SimpleMesh } from './SimpleRacerData';

export type HarborPoint = [number, number, number];
export interface HarborDistrict { id: string; name: string; start: number; end: number; accent: string; }
export interface HarborProp {
    key: string; district: string; distance: number; lateral: number; x: number; z: number;
    yaw: number; scale: number; width: number; depth: number; height: number; clearance: number;
}
export interface HarborArtManifest {
    version: number; length: number; districts: HarborDistrict[]; props: HarborProp[];
    landmarks: { name: string; x: number; z: number; width: number; depth: number; height: number; clearance: number }[];
    batches: number; vertices: number;
}

export function harborDistricts(track: HarborTrack): HarborDistrict[] {
    return [
        ['paddock', '起终点维修区', 0, .20, '#3ca7bf'],
        ['quay', '货柜吊装码头', .20, .40, '#d6ad51'],
        ['freight', '港口仓储区', .40, .56, '#579baf'],
        ['breakwater', '临海防波堤', .56, .75, '#55b6bc'],
        ['marina', '游艇港弯道', .75, .90, '#e2b659'],
        ['spectators', '回程看台区', .90, 1, '#b86a50'],
    ].map(([id, name, start, end, accent]) => ({ id: id as string, name: name as string,
        start: (start as number) * track.length, end: (end as number) * track.length, accent: accent as string }));
}

export function harborAnchor(track: HarborTrack, distance: number, lateral: number): { x: number; z: number; yaw: number } {
    const p = track.at(distance);
    return { x: p.x - p.tz * lateral, z: p.z + p.tx * lateral, yaw: Math.atan2(-p.tz, p.tx) };
}

/** Probe the entire footprint, including long edges, against every racing segment. */
export function harborFootprintClearance(track: HarborTrack, x: number, z: number, width: number, depth: number, yaw = 0): number {
    let clearance = Infinity;
    const nx = Math.max(1, Math.ceil(width / 1.5)), nz = Math.max(1, Math.ceil(depth / 1.5));
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const px = (i / nx - .5) * width, pz = (j / nz - .5) * depth;
        const p = track.project(x + c * px + s * pz, z - s * px + c * pz);
        clearance = Math.min(clearance, Math.abs(p.lateral) - track.halfWidth);
    }
    return clearance;
}

export function harborMeshSize(mesh: SimpleMesh): HarborPoint {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < mesh.positions.length; i++) {
        const axis = i % 3; lo[axis] = Math.min(lo[axis], mesh.positions[i]); hi[axis] = Math.max(hi[axis], mesh.positions[i]);
    }
    return hi.map((value, axis) => value - lo[axis]) as HarborPoint;
}

export function harborArtLayout(track: HarborTrack, sources: Record<string, SimpleMesh>): HarborArtManifest {
    const districts = harborDistricts(track), props: HarborProp[] = [], sizes = new Map<string, HarborPoint>();
    for (const [key, mesh] of Object.entries(sources)) sizes.set(key, harborMeshSize(mesh));
    const place = (key: string, distance: number, lateral: number, rotation = 0, scale = 1): void => {
        const size = sizes.get(key)!;
        for (let attempt = 0; attempt < 5; attempt++) {
            const offset = lateral + Math.sign(lateral) * attempt * .8, p = harborAnchor(track, distance, offset), yaw = p.yaw + rotation * Math.PI / 180;
            const width = size[0] * scale, depth = size[2] * scale;
            const clearance = harborFootprintClearance(track, p.x, p.z, width, depth, yaw);
            if (clearance < .48) continue;
            const d = track.at(distance).distance;
            props.push({ key, district: districts.find(zone => d >= zone.start && d < zone.end)!.id,
                distance: d, lateral: offset, x: p.x, z: p.z, yaw, scale, width, depth, height: size[1] * scale, clearance });
            return;
        }
    };
    const w = track.halfWidth;
    for (let d = 0; d < track.length; d += 4.4) {
        place('barrier', d, -w - 1, 90);
        if (d < 3 || d > 62) place('barrier', d, w + 1, 90);
    }
    for (let d = 5; d < track.length; d += 34) {
        place('flag', d, w + 3.1, 90);
        if (d > 70) place('flag', d + 12, -w - 3.1, -90, .85);
    }
    for (let d = 14; d < track.length; d += 27) place('streetlamp', d, w + 6.5, 180);
    for (const d of [97, 116, 141, 181, 208, 264, 289, 315, 337]) place('tires', d, w + 3.3);
    for (const d of [98, 126, 171, 209, 276, 305, 337]) place('arrow', d, w + 2.1, 180);
    for (const hazard of track.hazards) place('danger', hazard.start - 6,
        (hazard.kind === 'mud' ? -1 : 1) * (w + 2.2), hazard.kind === 'mud' ? 0 : 180);
    place('pitstop', 20, 16); place('tent', 48, 15);
    place('tools', 21, 10.9, 180); place('tools', 26, 11.2, 180); place('fuel', 32, 11.2, 180);
    place('stands', 63, 19, 180); place('stands', 351, 19, 180);
    place('pitstopSmall', 180, -17, 180); place('tentRed', 326, 17, 180);
    for (const d of [4, 286]) place('flagTower', d, -w - 5);
    for (const d of [53, 152, 265, 358]) place('floodlight', d, w + 14, 180, .85);
    for (let d = 6; d < 62; d += 5.5) place('cone', d, w + 1.2);
    for (let d = 112; d < 145; d += 3) place('fence', d, w + 8.5, 90, .7);
    return { version: 2, length: track.length, districts, props, landmarks: [], batches: 0, vertices: 0 };
}
