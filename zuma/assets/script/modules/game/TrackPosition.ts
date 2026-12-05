export const MARBLE_ENTRY_INDEX = 160;

export type GuideAdjustment = readonly [start: number, from: number, to: number, end: number, offset: number];

// Short bends where the painted groove's midpoint drifts from the marble path.
// Only the opening guide follows these measured offsets.
export const GUIDE_ADJUSTMENTS: Readonly<Partial<Record<number, readonly GuideAdjustment[]>>> = {
    1:  [[1417, 1421, 1431, 1436, 2]],
    20: [[1654, 1659, 1674, 1679, 1.75]],
    36: [[442, 447, 462, 467, 1.45]],
    56: [[211, 216, 230, 237, 2.25]],
};
