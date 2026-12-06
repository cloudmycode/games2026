import { beltBottom } from './BeltRoute';

type Point = readonly [x: number, y: number];
export type CarCurve = readonly [Point, Point, Point, Point];

const subdivisions = 16;
export const laneY = -368;
export const laneSpacing = 156;
export const queuePitch = 100;
export const queueCoverY = -502;
export const queueCarLength = 84;
export const roadCarLength = 51;
export const stagingY = beltBottom - 72;
export const mergeEnd = 46;
export const rampTurn = 30;

export function queueCurve(x: number): CarCurve {
    return [[x, laneY], [x, laneY + 62], [0, stagingY - 61], [0, stagingY]];
}

export const mergeCurve: CarCurve = [[0, stagingY], [0, -224], [9, beltBottom], [mergeEnd, beltBottom]];

function cubic(a: number, b: number, c: number, d: number, t: number): number {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

function tangent(a: number, b: number, c: number, d: number, t: number): number {
    const u = 1 - t;
    return u * u * (b - a) + 2 * u * t * (c - b) + t * t * (d - c);
}

function pose(curve: CarCurve, t: number) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = curve;
    const dx = tangent(x0, x1, x2, x3, t);
    const dy = tangent(y0, y1, y2, y3, t);
    return {
        x: cubic(x0, x1, x2, x3, t),
        y: cubic(y0, y1, y2, y3, t),
        heading: Math.atan2(dy, dx) * 180 / Math.PI,
    };
}

function straight(from: Point, to: Point): CarCurve {
    const dx = (to[0] - from[0]) / 3;
    const dy = (to[1] - from[1]) / 3;
    return [from, [from[0] + dx, from[1] + dy], [to[0] - dx, to[1] - dy], to];
}

// Sample by distance so cars keep rolling through changes in curvature.
export function carPath(...curves: CarCurve[]) {
    let length = 0;
    const samples: { curve: CarCurve; t: number; start: number; end: number }[] = [];
    for (const curve of curves) {
        let previous = pose(curve, 0);
        for (let index = 1; index <= subdivisions; index++) {
            const t = index / subdivisions;
            const next = pose(curve, t);
            const start = length;
            length += Math.hypot(next.x - previous.x, next.y - previous.y);
            previous = next;
            samples.push({ curve, t, start, end: length });
        }
    }
    return {
        length,
        at(progress: number) {
            const distance = Math.max(0, Math.min(1, progress)) * length;
            const sample = samples.find(item => item.end >= distance) ?? samples[samples.length - 1];
            const fraction = (distance - sample.start) / (sample.end - sample.start);
            return pose(sample.curve, sample.t - (1 - fraction) / subdivisions);
        },
    };
}

export function parkingFacing(slot: number): number {
    return slot > 0 ? -1 : 1;
}

export function deckPaths(x: number, y: number, berth: number, rampY: number, laneOffset: number, slot: number,
    scaleX: number, scaleY: number) {
    const side = Math.sign(berth);
    const facing = parkingFacing(slot);
    const deck = (across: number, along: number): Point => [berth + side * across * scaleX, rampY + along * scaleY];
    const turnIn: Point = [x - side * rampTurn, rampY];
    const deckEdge = deck(laneOffset + 18, 0);
    const deckTurn = deck(laneOffset, facing * 18);
    const lead = Math.max(46, Math.abs(slot) + 25);
    const pullAhead = deck(laneOffset, slot + facing * lead);
    const parked = deck(-laneOffset, slot);
    const forward = carPath(
        [[x, y], [x, y + side * 16], [x - side * 14, rampY], turnIn],
        straight(turnIn, deckEdge),
        [deckEdge, deck(laneOffset + 8, 0), deck(laneOffset, facing * 8), deckTurn],
        straight(deckTurn, pullAhead),
    );
    // Reverse along the aisle first, then turn across once clear of the parked row.
    const reverse = carPath([
        pullAhead, deck(laneOffset, slot + facing * lead * 0.04),
        deck(-laneOffset, slot + facing * lead * 0.14), parked,
    ]);
    return { forward, reverse };
}

// Hermite easing with configurable speeds at the two ends.
export function driveProgress(t: number, initialSpeed = 0, finalSpeed = 0): number {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u) + u * (1 - u) * (initialSpeed * (1 - u) - finalSpeed * u);
}
