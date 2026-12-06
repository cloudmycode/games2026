import { Color, Graphics } from 'cc';

/** Shared front-facing surfaces. No nodes, textures or animation loops are owned here. */
export const gameUI = {
    backdrop: new Color(2, 8, 18, 165),
    page: new Color('#081b30'),
    panel: new Color(8, 25, 45, 242),
    inset: new Color(13, 38, 59, 218),
    shadow: new Color(1, 7, 16, 112),
    border: new Color('#78b7d3'),
    insetBorder: new Color('#6999b344'),
    inner: new Color('#d1f1ff36'),
    highlight: new Color('#b9ebff'),
    text: new Color('#e8f3fb'),
    muted: new Color('#a9bfce'),
    disabled: new Color('#7d95a8'),
};

const primary = Array.from({ length: 12 }, (_, i) => {
    const t = i / 11, stops = [[5, 24, 46], [12, 44, 77], [23, 74, 115]];
    const a = t < .52 ? 0 : 1, p = a ? (t - .52) / .48 : t / .52;
    return new Color(...stops[a].map((v, c) => Math.round(v + (stops[a + 1][c] - v) * p)) as [number, number, number]);
});
const primaryPressed = primary.map(c => new Color(Math.min(255, c.r * 1.25 + 6), Math.min(255, c.g * 1.25 + 6), Math.min(255, c.b * 1.25 + 6)));
const secondary = primary.map(c => new Color(c.r * .65 + 2, c.g * .57 + 3, c.b * .55 + 4));
const secondaryPressed = primary.map(c => new Color(c.r + 4, c.g + 9, c.b + 12));
const disabled = primary.map(c => new Color(c.r * .45 + 13, c.g * .38 + 19, c.b * .32 + 24));
const reflection = new Color('#77e3f71c'), sheen = new Color(119, 227, 247, 0);
const secondaryEdge = new Color('#648fa8'), disabledEdge = new Color('#426079');

/** Upper-left and lower-right cuts; all other corners stay square. */
export function cutUIPath(g: Graphics, x: number, y: number, w: number, h: number, cut: number): void {
    g.moveTo(x + cut, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + cut);
    g.lineTo(x + w - cut, y); g.lineTo(x, y); g.lineTo(x, y + h - cut); g.close();
}

export function drawUIPanel(g: Graphics, x: number, y: number, w: number, h: number, inset = false): void {
    const cut = Math.min(inset ? 12 : 24, h * .15);
    if (!inset) {
        cutUIPath(g, x + 2, y - 5, w, h, cut); g.fillColor = gameUI.shadow; g.fill();
    }
    cutUIPath(g, x, y, w, h, cut); g.fillColor = inset ? gameUI.inset : gameUI.panel; g.fill();
    cutUIPath(g, x, y, w, h, cut); g.strokeColor = inset ? gameUI.insetBorder : gameUI.border;
    g.lineWidth = inset ? 1.2 : 2.4; g.stroke();
    if (!inset) {
        cutUIPath(g, x + 4, y + 4, w - 8, h - 8, cut - 2);
        g.strokeColor = gameUI.inner; g.lineWidth = .8; g.stroke();
        g.moveTo(x + cut + 5, y + h - 1); g.lineTo(x + Math.min(w * .35, 180), y + h - 1);
        g.strokeColor = gameUI.highlight; g.lineWidth = 2.2; g.stroke();
    }
}

export function drawUIButton(g: Graphics, x: number, y: number, w: number, h: number,
    kind: 'primary' | 'secondary' | 'disabled', pressed = false, sweep = false): number {
    const cut = Math.min(14, h * .23), faceY = y - (pressed ? 2 : 0);
    cutUIPath(g, x + 1, y - 3, w, h, cut); g.fillColor = gameUI.shadow; g.fill();
    const bands = kind === 'disabled' ? disabled : kind === 'primary'
        ? pressed ? primaryPressed : primary : pressed ? secondaryPressed : secondary;
    for (let i = 0; i < bands.length; i++) {
        const a = faceY + i * h / bands.length, b = faceY + (i + 1) * h / bands.length;
        const leftA = x + Math.max(0, a - faceY - h + cut), leftB = x + Math.max(0, b - faceY - h + cut);
        const rightA = x + w - Math.max(0, faceY + cut - a), rightB = x + w - Math.max(0, faceY + cut - b);
        g.moveTo(leftA, a); g.lineTo(rightA, a); g.lineTo(rightB, b); g.lineTo(leftB, b); g.close();
        g.fillColor = bands[i]; g.fill();
    }
    if (kind === 'primary') {
        g.moveTo(x + w * .34, faceY + h * .55); g.lineTo(x + w * .50, faceY + h - 2);
        g.lineTo(x + w * .88, faceY + h - 2); g.lineTo(x + w * .70, faceY + h * .5); g.close();
        g.fillColor = reflection; g.fill();
        const phase = Date.now() % 6000 / 6000;
        if (sweep && phase < .18 && h >= 50) {
            const t = phase / .18, sx = x + 18 + (w - 94) * t;
            sheen.a = Math.round(Math.sin(t * Math.PI) * 38);
            g.moveTo(sx, faceY + 14); g.lineTo(sx + 16, faceY + 14);
            g.lineTo(sx + 58, faceY + h - 14); g.lineTo(sx + 42, faceY + h - 14); g.close();
            g.fillColor = sheen; g.fill();
        }
    }
    cutUIPath(g, x, faceY, w, h, cut);
    g.strokeColor = kind === 'disabled' ? disabledEdge : kind === 'primary' ? gameUI.border : secondaryEdge;
    g.lineWidth = kind === 'primary' ? 2 : 1.5; g.stroke();
    cutUIPath(g, x + 2, faceY + 2, w - 4, h - 4, cut - 1);
    g.strokeColor = gameUI.inner; g.lineWidth = .8; g.stroke();
    return faceY;
}

export function drawUIButtonArrow(g: Graphics, x: number, y: number, h: number, pressed: boolean): void {
    const offset = pressed ? 3 : 0, size = Math.min(9, h * .14);
    g.moveTo(x + offset, y + h / 2 + size); g.lineTo(x + size + offset, y + h / 2);
    g.lineTo(x + offset, y + h / 2 - size); g.strokeColor = gameUI.text; g.lineWidth = 2.5; g.stroke();
}
