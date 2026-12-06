/** Display-only scales. Physics, prices, saved equipment and race balance do not depend on them. */
export const metricSegments = 12;
export const metricScales = {
    speed: { min: 0, max: 180, inverse: false },
    acceleration: { min: .4, max: 3.6, inverse: true },
    grip: { min: .65, max: 2.2, inverse: false },
    health: { min: 0, max: 230, inverse: false },
    damage: { min: 0, max: 70, inverse: false },
    nitro: { min: 0, max: 4.2, inverse: false },
    boost: { min: 0, max: 220, inverse: false },
    wet: { min: 0, max: 100, inverse: false },
    nitroCapacity: { min: 0, max: 150, inverse: false },
    range: { min: 0, max: 30, inverse: false },
    fireInterval: { min: 0, max: 2.5, inverse: true },
    rifleAmmo: { min: 0, max: 300, inverse: false },
    shotgunAmmo: { min: 0, max: 30, inverse: false },
    grenadeAmmo: { min: 0, max: 14, inverse: false },
} as const;
export type MetricScaleId = keyof typeof metricScales;
export function metricQuality(id: MetricScaleId, value: number): number {
    if (!Number.isFinite(value)) return 0;
    const scale = metricScales[id], ratio = (value - scale.min) / (scale.max - scale.min);
    return Math.max(0, Math.min(1, scale.inverse ? 1 - ratio : ratio));
}
export function metricSegmentFill(quality: number, index: number): number {
    return Math.max(0, Math.min(1, quality * metricSegments - index));
}
