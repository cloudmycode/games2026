import { Color, Graphics, view } from 'cc';
export const garageHeadingSize = 32;
export const garageHeadingColor = new Color('#dceefa');
export function garageHeaderLayout(): { x: number; y: number; unit: number; font: number } {
    const ui = view.getVisibleSize(), frame = view.getFrameSize(), unit = ui.height / (frame.height || ui.height);
    const inset = Math.max(18, Math.min(32, frame.width * .022)), center = frame.height <= 540 ? 28 : 40;
    return { x: inset * unit, y: ui.height - center * unit, unit, font: (frame.height <= 540 ? 22 : 30) * unit };
}
export function garageBackArrow(g: Graphics, x: number, y: number, scale = 1): void {
    g.moveTo(x + 29 * scale, y + 14 * scale); g.lineTo(x + 15 * scale, y); g.lineTo(x + 29 * scale, y - 14 * scale);
    g.strokeColor = garageHeadingColor; g.lineWidth = (scale === 1 ? 3.5 : 2.5 * scale); g.stroke();
}
