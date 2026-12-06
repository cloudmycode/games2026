import { Color, Graphics } from 'cc';

export const segmentedMeterColors = {
    track: new Color('#293c47'), fill: new Color('#a9bac4'), green: new Color('#70d6a4'), red: new Color('#f17f76'),
    ghostGreen: new Color(112, 214, 164, 92), ghostRed: new Color(241, 127, 118, 92),
};

/** Shared twelve-cell, twelve-degree meter in HUD coordinates, with optional comparison and upgrade preview. */
export function drawSegmentedMeter(g: Graphics, x: number, top: number, width: number, height: number,
    base: number, current: number, following: number, gap = 3): void {
    const clamp = (value: number): number => Math.max(0, Math.min(1, value));
    const a = clamp(base), b = clamp(current), c = clamp(following), count = 12, cell = (width - gap * (count - 1)) / count;
    const shift = Math.tan(12 * Math.PI / 180) * height / 2, colors = segmentedMeterColors;
    const block = (left: number, w: number, color: Color): void => {
        g.fillColor = color; g.moveTo(left + shift, top); g.lineTo(left + w + shift, top);
        g.lineTo(left + w - shift, top - height); g.lineTo(left - shift, top - height); g.close(); g.fill();
    };
    for (let i = 0; i < count; i++) {
        const left = x + i * (cell + gap), low = i / count, high = (i + 1) / count;
        const part = (from: number, to: number, color: Color): void => {
            const l = Math.max(low, from), r = Math.min(high, to);
            if (r > l) block(left + (l - low) * count * cell, (r - l) * count * cell, color);
        };
        const solid = (from: number, to: number, color: Color): void => {
            if (c > b) { part(from, Math.min(to, b), color); part(Math.max(from, c), to, color); }
            else part(from, to, color);
        };
        block(left, cell, colors.track); solid(0, Math.min(a, b), colors.fill);
        if (b > a) solid(a, b, colors.green); else solid(b, a, colors.red);
        if (c > b) part(b, c, colors.ghostGreen); else if (c < b) part(c, b, colors.ghostRed);
    }
}
