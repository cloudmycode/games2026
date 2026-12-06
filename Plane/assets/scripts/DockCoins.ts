import type { Graphics } from 'cc';
import { color, dot } from './DockArt';
import { carPath, driveProgress } from './CarRoute';

function ellipse(g: Graphics, x: number, y: number, rx: number, ry: number, fill: string): void {
    g.fillColor = color(fill);
    g.ellipse(x, y, rx, ry);
    g.fill();
}

export function paintCoin(g: Graphics, x: number, y: number, radius: number, spin = 0.26): void {
    const yaw = Math.sin(spin);
    const facing = Math.cos(spin);
    const face = radius * (0.085 + Math.abs(facing) * 0.915);
    const depth = radius * (0.075 + Math.abs(yaw) * 0.21);
    const front = x + yaw * depth * 0.55;
    ellipse(g, x, y - radius * 0.07, face + depth, radius * 1.02, '#824A16');
    ellipse(g, x, y, face + depth * 0.8, radius * 0.96, '#CE7C20');
    ellipse(g, front, y + radius * 0.035, face, radius * 0.97, '#FFE080');
    ellipse(g, front, y + radius * 0.02, face * 0.81, radius * 0.79, '#EC9D23');
    ellipse(g, front, y + radius * 0.045, face * 0.70, radius * 0.69, facing >= 0 ? '#FFCC48' : '#FFC13A');
    ellipse(g, front - face * 0.27, y + radius * 0.64, face * 0.34, radius * 0.085, '#FFF4BA');
    g.fillColor = color('#C47A21');
    g.moveTo(front, y + radius * 0.43);
    g.lineTo(front + face * 0.36, y);
    g.lineTo(front, y - radius * 0.42);
    g.lineTo(front - face * 0.36, y);
    g.close();
    g.fill();
    ellipse(g, front, y + radius * 0.06, face * 0.13, radius * 0.15, '#FFF29C');
}

export function coinGlint(g: Graphics, x: number, y: number, size: number): void {
    const inset = size * 0.20;
    g.fillColor = color('#FFF2B6');
    g.moveTo(x, y + size);
    g.lineTo(x + inset, y + inset);
    g.lineTo(x + size * 0.73, y);
    g.lineTo(x + inset, y - inset);
    g.lineTo(x, y - size);
    g.lineTo(x - inset, y - inset);
    g.lineTo(x - size * 0.73, y);
    g.lineTo(x - inset, y + inset);
    g.close();
    g.fill();
}

export function coinPaths(x: number, y: number, toX: number, toY: number, count: number) {
    const side = Math.sign(x);
    const rise = toY - y;
    const launchRise = Math.min(143, rise * 0.70);
    const approachRise = Math.min(164, rise * 0.58);
    return Array.from({ length: count }, (_, i) => {
        const spread = (i - (count - 1) / 2) * 38;
        return carPath([
            [x + spread * 0.10, y],
            [x + side * 55 + spread, y + launchRise + i * 4],
            [toX - side * 104 + spread * 0.52, toY - approachRise + i * 2],
            [toX, toY],
        ]);
    });
}

function flightProgress(t: number): number {
    // Ease the travelled distance, so the curve itself doesn't change the intended pace.
    return t + 0.079 * Math.sin(t * Math.PI * 2);
}

export function paintCoinFlight(g: Graphics, paths: ReturnType<typeof coinPaths>, age: number, amount: number): number {
    let credited = 0;
    for (let i = 0; i < paths.length; i++) {
        const t = (age - i * 0.049) / (0.83 + i * 0.026);
        if (t >= 1) {
            credited = Math.floor(amount * (i + 1) / paths.length);
            continue;
        }
        if (t <= 0) continue;
        const { x, y } = paths[i].at(flightProgress(t));
        const trail = paths[i].at(flightProgress(Math.max(0, t - 0.054)));
        const depth = t < 0.43
            ? 0.26 + 1.10 * driveProgress(t / 0.43)
            : 1.36 - 1.15 * driveProgress((t - 0.43) / 0.57);
        const size = (14.8 + i % 3 * 1.3) * depth;
        dot(g, trail.x, trail.y, size * 0.20, '#FFDE6D82');
        dot(g, (x + trail.x) / 2, (y + trail.y) / 2, size * 0.12, '#FFF0AF9A');
        paintCoin(g, x, y, size, i * 0.68 + (i % 2 ? -1 : 1) * t * Math.PI * 3.4);
        if (i % 2 === 0) coinGlint(g, x + size * 0.97, y + size * 0.61, size * 0.28 * Math.sin(Math.PI * t));
    }
    return credited;
}
