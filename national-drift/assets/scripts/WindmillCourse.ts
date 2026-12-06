import type { Point } from './HarborTrack';

/** A flat, readable village loop: three rounded return bends and one forgiving S. */
export const windmillLayout: Point[] = [
    { x: -34, z: 66 }, { x: -12, z: 66 }, { x: 46, z: 66 },
    { x: 78, z: 58 }, { x: 91, z: 39 }, { x: 85, z: 18 },
    { x: 61, z: 9 }, { x: 31, z: 9 }, { x: 10, z: -1 },
    { x: 6, z: -19 }, { x: 19, z: -36 }, { x: 44, z: -39 },
    { x: 66, z: -42 }, { x: 79, z: -58 }, { x: 71, z: -78 },
    { x: 43, z: -85 }, { x: 4, z: -85 }, { x: -37, z: -85 },
    { x: -66, z: -73 }, { x: -74, z: -53 }, { x: -61, z: -36 },
    { x: -40, z: -31 }, { x: -24, z: -19 }, { x: -24, z: -2 },
    { x: -41, z: 12 }, { x: -64, z: 18 }, { x: -78, z: 36 },
    { x: -76, z: 54 }, { x: -58, z: 66 },
];

/** All scenery uses the same world coordinates as the baked road. */
export const windmillCourse = {
    targetLength: 690,
    mill: { x: 42, z: -13 },
    barn: { x: -34, z: 86 },
    canalZ: 46,
};
