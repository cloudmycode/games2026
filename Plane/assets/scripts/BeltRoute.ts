export const beltHalfWidth = 270;
export const beltTop = 341;
export const beltBottom = -194;
export const beltCorner = 100;

const straightX = beltHalfWidth - beltCorner;
const sideLength = beltTop - beltBottom - 2 * beltCorner;
const cornerLength = Math.PI * beltCorner / 2;
const topStart = straightX + cornerLength + sideLength + cornerLength;
export const beltLength = 2 * (2 * straightX + sideLength) + 4 * cornerLength;

interface BeltPoint {
    x: number;
    y: number;
    dx: number;
    dy: number;
}

function straight(x: number, y: number, dx: number, dy: number, length: number) {
    return { length, at: (distance: number): BeltPoint => ({
        x: x + dx * distance, y: y + dy * distance, dx, dy,
    }) };
}

function corner(x: number, y: number, start: number) {
    return { length: cornerLength, at: (distance: number): BeltPoint => {
        const angle = start + distance / beltCorner;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        return { x: x + cosine * beltCorner, y: y + sine * beltCorner, dx: -sine, dy: cosine };
    } };
}

// Distance starts at the merge on the bottom edge and increases around the loop.
const route = [
    straight(0, beltBottom, 1, 0, straightX),
    corner(straightX, beltBottom + beltCorner, -Math.PI / 2),
    straight(beltHalfWidth, beltBottom + beltCorner, 0, 1, sideLength),
    corner(straightX, beltTop - beltCorner, 0),
    straight(straightX, beltTop, -1, 0, 2 * straightX),
    corner(-straightX, beltTop - beltCorner, Math.PI / 2),
    straight(-beltHalfWidth, beltTop - beltCorner, 0, -1, sideLength),
    corner(-straightX, beltBottom + beltCorner, Math.PI),
    straight(-straightX, beltBottom, 1, 0, straightX),
];

export function beltPoint(distance: number): BeltPoint {
    let offset = (distance % beltLength + beltLength) % beltLength;
    for (const section of route) {
        if (offset < section.length) return section.at(offset);
        offset -= section.length;
    }
    return route[0].at(0);
}

export function loadingDistance(berth: number, y: number): number {
    if (berth === 0) return topStart + 2 * straightX + cornerLength + beltTop - beltCorner - y;
    return straightX + cornerLength + y - (beltBottom + beltCorner);
}
