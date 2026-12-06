import type { Graphics } from 'cc';
import { color, dot } from './DockArt';

// Pixel anchors on the overhead harbor illustration.
export const dockLantern = {
    x: 77, y: 72, angle: -0.19, length: 430, glow: 14,
    panes: [
        [-27, 11, -19, 6, -19, -4, -25, 0],
        [-16, 5, -9, 3, -9, -7, -16, -5],
        [-5, 3, 8, 3, 8, -8, -5, -8],
        [12, 4, 24, 10, 22, -2, 12, -7],
    ],
};

export const dockRoof = { x: 36, y: 4, width: 77, height: 66 };

export function paintRoofMask(g: Graphics): void {
    const point = (x: number, y: number): [number, number] =>
        [x - dockRoof.x - dockRoof.width / 2, dockRoof.y + dockRoof.height / 2 - y];
    g.clear();
    g.fillColor = color('#FFFFFF');
    g.moveTo(...point(75, 5));
    g.bezierCurveTo(...point(96, 5), ...point(109, 20), ...point(111, 35));
    g.bezierCurveTo(...point(113, 50), ...point(99, 63), ...point(89, 66));
    g.bezierCurveTo(...point(74, 72), ...point(57, 68), ...point(48, 58));
    g.bezierCurveTo(...point(39, 51), ...point(36, 41), ...point(40, 29));
    g.bezierCurveTo(...point(45, 14), ...point(60, 5), ...point(75, 5));
    g.close();
    g.fill();
}

function shape(g: Graphics, points: readonly number[], fill: string): void {
    g.fillColor = color(fill);
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.close();
    g.fill();
}

function glow(g: Graphics, x: number, y: number, r: number): void {
    dot(g, x, y, r * 2.4, '#FFE3910E');
    dot(g, x, y, r * 1.65, '#FFE68F1C');
    dot(g, x, y, r * 1.11, '#FFD97342');
    dot(g, x, y, r * 0.54, '#FFE5A480');
    dot(g, x, y, r * 0.23, '#FFF4CD');
}

function beam(g: Graphics, x: number, y: number, angle: number, reach: number, soft: boolean): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const at = (forward: number, across: number): [number, number] =>
        [x + dx * forward - dy * across, y + dy * forward + dx * across];
    const layers = [
        [1, 0.125, '#FFD04A28', '#FFD04A1D'], [0.84, 0.094, '#FFD64D34', '#FFD64D27'],
        [0.66, 0.069, '#FFDE5C3C', '#FFDE5C2F'], [0.45, 0.046, '#FFE87845', '#FFE87835'],
    ] as const;
    for (const [length, width, fill, faint] of layers) {
        const l = reach * length;
        const w = l * width * 1.18;
        g.fillColor = color(soft ? faint : fill);
        g.moveTo(...at(3, 3.5));
        g.bezierCurveTo(...at(l * 0.49, w * 0.47), ...at(l * 0.90, w), ...at(l, 0));
        g.bezierCurveTo(...at(l * 0.90, -w), ...at(l * 0.49, -w * 0.47), ...at(3, -3.5));
        g.close();
        g.fill();
    }
}

function rotatingBeam(g: Graphics, x: number, y: number, angle: number, reach: number, time: number): void {
    const turn = angle - time * Math.PI * 2 / 6.2;
    beam(g, x, y, turn, reach, false);
    beam(g, x, y, turn + Math.PI, reach * 0.77, true);
}

export function paintLantern(g: Graphics, time: number): void {
    g.clear();
    rotatingBeam(g, 0, 0, dockLantern.angle, dockLantern.length, time);
    for (const pane of dockLantern.panes) shape(g, pane, '#FFCA57B0');
    glow(g, 0, 0, dockLantern.glow * (1 + 0.09 * Math.sin(time * 2.2)));
}
