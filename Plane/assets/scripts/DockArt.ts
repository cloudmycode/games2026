import { Color, Graphics } from 'cc';
import { beltBottom, beltCorner, beltHalfWidth, beltLength, beltPoint, beltTop } from './BeltRoute';
import { laneSpacing, laneY, parkingFacing, queueCoverY, stagingY } from './CarRoute';
import type { Cargo } from './DockRules';

export const ink = '#153761';
export const muted = '#3E6383';
export const cream = '#FFF9E5';
export const teal = '#176C9B';
export const colors: Record<Cargo, { light: string; face: string; dark: string }> = {
    coral: { light: '#FFAB92', face: '#FF6456', dark: '#9D322F' },
    mint: { light: '#B8F46D', face: '#6DCB3B', dark: '#286829' },
    blue: { light: '#A6EEFF', face: '#39B9F5', dark: '#15538F' },
    gold: { light: '#FFF0A1', face: '#FFBE3E', dark: '#9A5420' },
};

const plateColors = {
    cream: ['#254768', '#DCA866', '#FFE8A9', '#FFF7DE'],
    blue: ['#133C71', '#1A75B7', '#39AAED', '#83DDFF'],
    gold: ['#694522', '#DD851D', '#FFC847', '#FFF1A2'],
    navy: ['#062C51', '#154977', '#1B6296', '#5BBEE5'],
    inactive: ['#34536C', '#6B8B9D', '#9DB2BA', '#C1CDD0'],
} as const;

const palette = new Map<string, Color>();
export function color(value: string): Color {
    let swatch = palette.get(value);
    if (!swatch) {
        swatch = new Color().fromHEX(value);
        palette.set(value, swatch);
    }
    return swatch;
}

export function box(g: Graphics, x: number, y: number, w: number, h: number, r: number, fill: string): void {
    g.fillColor = color(fill);
    if (r) g.roundRect(x - w / 2, y - h / 2, w, h, r);
    else g.rect(x - w / 2, y - h / 2, w, h);
    g.fill();
}

export function plate(g: Graphics, x: number, y: number, w: number, h: number, r: number,
    style: keyof typeof plateColors, showHighlight = true): void {
    const [edge, depth, face, highlight] = plateColors[style];
    box(g, x + 2, y - 8, w + 4, h + 2, r + 2, '#102C5A65');
    box(g, x, y - 3, w, h + 6, r, edge);
    box(g, x, y - 3, w - 6, h, r - 2, depth);
    box(g, x, y + 3, w - 7, h - 9, r - 3, face);
    if (showHighlight) box(g, x, y + h / 2 - 10, w - 2 * r, 4, 2, highlight);
}

export function dot(g: Graphics, x: number, y: number, r: number, fill: string): void {
    g.fillColor = color(fill);
    g.circle(x, y, r);
    g.fill();
}

export function videoIcon(g: Graphics, x: number, y: number, fill: string): void {
    box(g, x - 3, y - 1, 23, 17, 4, fill);
    polygon(g, [x + 8, y + 4, x + 17, y + 9, x + 17, y - 11, x + 8, y - 6], fill);
    dot(g, x - 10, y + 12, 5, fill);
    dot(g, x + 2, y + 12, 5, fill);
    polygon(g, [x - 6, y + 4, x - 6, y - 6, x + 1, y - 1], '#FFF3CB');
}

export function line(g: Graphics, points: readonly number[], width: number, stroke: string | Color): void {
    g.lineWidth = width;
    g.strokeColor = typeof stroke === 'string' ? color(stroke) : stroke;
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.stroke();
}

function polygon(g: Graphics, points: readonly number[], fill: string): void {
    g.fillColor = color(fill);
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.close();
    g.fill();
}

// Moving cars point up in local coordinates. Parked cars can face either end of the deck.
export function car(g: Graphics, x: number, y: number, length: number, kind: Cargo, facing = 1): void {
    const at = (offset: number) => y + facing * length * offset;
    const { light, face, dark } = colors[kind];
    const width = length * 0.71;
    const radius = width * 0.34;
    box(g, x + length * 0.025, at(-0.027), width * 1.1, length, radius, '#13294D55');
    for (const side of [-1, 1]) {
        const wheelX = x + side * width * 0.47;
        for (const axle of [-1, 1]) {
            const wheelY = at(axle * 0.25);
            box(g, wheelX, wheelY, width * 0.22, length * 0.21, width * 0.08, '#17263B');
            box(g, wheelX, wheelY + facing * length * 0.02, width * 0.15, length * 0.07, width * 0.04, '#50647C');
        }
        box(g, x + side * width * 0.49, at(0.13), width * 0.17, length * 0.09, width * 0.06, dark);
    }
    box(g, x - facing * length * 0.16, at(-0.47), width * 0.13, length * 0.095, width * 0.04, '#24374C');
    box(g, x, y, width, length, radius, '#20334A');
    box(g, x, at(-0.006), width * 0.91, length * 0.94, radius * 0.94, dark);
    box(g, x, at(0.019), width * 0.87, length * 0.88, radius * 0.88, face);
    box(g, x, at(0.32), width * 0.74, length * 0.24, width * 0.24, light);
    box(g, x, at(-0.046), width * 0.76, length * 0.46, width * 0.22, '#204258');
    box(g, x, at(0.12), width * 0.68, length * 0.11, width * 0.12, '#5B9DB5');
    box(g, x, at(-0.21), width * 0.55, length * 0.078, width * 0.11, '#3D7289');
    box(g, x, at(-0.049), width * 0.58, length * 0.24, width * 0.15, face);
    box(g, x, at(-0.023), width * 0.53, length * 0.18, width * 0.14, light);
    box(g, x, at(-0.354), width * 0.60, length * 0.09, width * 0.09, light);
    box(g, x, at(0.407), width * 0.28, length * 0.035, width * 0.025, dark);
    for (const side of [-1, 1]) {
        dot(g, x + side * width * 0.29, at(0.365), width * 0.095, '#FFFBE6');
        box(g, x + side * width * 0.28, at(-0.391), width * 0.16, length * 0.065, width * 0.043, '#FE7269');
    }
    const mark = width * 0.079;
    const roof = at(-0.024);
    if (kind === 'coral') dot(g, x, roof, mark, dark);
    if (kind === 'mint') polygon(g, [x, roof + mark, x + mark, roof - mark, x - mark, roof - mark], dark);
    if (kind === 'blue') box(g, x, roof, mark * 1.7, mark * 1.7, mark * 0.15, dark);
    if (kind === 'gold') polygon(g, [x, roof + mark, x + mark, roof, x, roof - mark, x - mark, roof], dark);
}

function hull(g: Graphics, halfWidth: number, y: number, scale: number, fill: string): void {
    const at = (offset: number) => y + offset * scale;
    g.fillColor = color(fill);
    g.moveTo(0, at(121));
    g.bezierCurveTo(halfWidth * 0.41, at(121), halfWidth, at(96), halfWidth, at(52));
    g.lineTo(halfWidth, at(-73));
    g.bezierCurveTo(halfWidth, at(-96), halfWidth * 0.73, at(-111), halfWidth * 0.47, at(-111));
    g.lineTo(-halfWidth * 0.47, at(-111));
    g.bezierCurveTo(-halfWidth * 0.73, at(-111), -halfWidth, at(-96), -halfWidth, at(-73));
    g.lineTo(-halfWidth, at(52));
    g.bezierCurveTo(-halfWidth, at(96), -halfWidth * 0.41, at(121), 0, at(121));
    g.close();
    g.fill();
}

export const berthX = [-101, 101];
export const shipY = 65;
export const shipScaleX = 1.24;
export const shipScaleY = 1.14;
export const rampY = shipY - 12 * shipScaleY;
export const deckCarLength = 36;
export const deckLaneX = 22;

export function deckSlot(count: number, slot: number): number {
    return (slot - (count - 1) / 2) * 47;
}

export function ship(g: Graphics, kind: Cargo, loaded: number, count: number, rampSide: number): void {
    const { light, face, dark } = colors[kind];
    hull(g, 69, -5, 1.015, '#15598166');
    hull(g, 68, 0, 1, dark);
    hull(g, 64, 0, 0.97, face);
    hull(g, 56, 0, 0.89, '#FFF1CC');
    box(g, 0, -12, 101, 140, 14, '#C3A27D');
    box(g, 0, -11, 92, 136, 11, '#DCC4A5');
    for (const side of [-1, 1]) {
        const rail = side * 47;
        line(g, [rail, -70, rail, -33], 2, '#FFEFCE');
        line(g, [rail, 8, rail, 49], 2, '#FFEFCE');
        box(g, side * 49, -12, 14, 34, 4, '#E3EFF3');
        dot(g, side * 39, 48, 7, '#F27552');
        dot(g, side * 39, 48, 3.5, '#FFF5D8');
        box(g, side * 25, -89, 17, 19, 6, '#9F7062');
        box(g, side * 25, -87, 14, 15, 5, '#365C73');
        box(g, side * 25, -84, 12, 5, 2, light);
    }
    const parkX = -rampSide * deckLaneX;
    for (let slot = 0; slot < count; slot++) {
        const offset = deckSlot(count, slot);
        const y = -12 + offset;
        box(g, parkX, y, 33, 41, 7, '#BA9B7C');
        line(g, [parkX - 15, y + 12, parkX - 15, y - 12], 1.5, '#F9E5C3');
        line(g, [parkX + 15, y + 12, parkX + 15, y - 12], 1.5, '#F9E5C3');
        if (slot < loaded) car(g, parkX, y, deckCarLength, kind, parkingFacing(offset));
    }
    for (const y of [-61, -41, -21, -1, 19, 39]) box(g, 0, y, 2, 8, 1, '#FAEAC8');
    box(g, 0, 75, 66, 39, 13, '#1C5276');
    box(g, 0, 78, 60, 34, 11, '#FFFBE2');
    box(g, 0, 84, 48, 14, 6, '#358CB7');
    for (const x of [-14, 0, 14]) box(g, x, 86, 10, 6, 2, '#B8F2FD');
    box(g, 0, 69, 39, 6, 3, light);
    dot(g, 0, 103, 4, dark);
    dot(g, 0, 104, 2.3, '#FFF6CC');
}

export function berthTrack(g: Graphics, x: number, closed: boolean): void {
    const side = Math.sign(x);
    const outer = beltHalfWidth - 17;
    const inner = Math.abs(x) + 46 * shipScaleX;
    const center = side * (outer + inner) / 2;
    const length = outer - inner;
    box(g, center, rampY - 3, length, 38, 8, '#103C6685');
    box(g, center, rampY, length, 34, 7, '#194F6C');
    box(g, center, rampY + 1, length - 3, 29, 6, '#659BB0');
    for (const edge of [-1, 1]) {
        line(g, [side * (inner + 4), rampY + edge * 12, side * (outer - 4), rampY + edge * 12], 2.5, '#E8F4E9');
    }
    box(g, side * (inner + 4), rampY, 10, 28, 3, '#F6CC78');
    for (const stripe of [-8, 0, 8]) box(g, side * (inner + 4), rampY + stripe, 5, 3, 1, '#8E6345');
    if (closed) {
        dot(g, center, rampY, 10, '#A24B3C');
        line(g, [center - 4, rampY + 4, center + 4, rampY - 4], 2.5, '#FFE0A8');
        line(g, [center + 4, rampY + 4, center - 4, rampY - 4], 2.5, '#FFE0A8');
    }
}

export function queueRoads(g: Graphics): void {
    const bottom = queueCoverY - 34;
    const shoulder = laneY + 43;
    const half = laneSpacing * 1.5;
    for (const [edge, neck, fill] of [[half + 6, 33, '#D8BD96'], [half, 28, '#526F85']] as const) {
        g.fillColor = color(fill);
        g.moveTo(-edge, bottom);
        g.lineTo(-edge, shoulder);
        g.bezierCurveTo(-edge, -289, -neck, -302, -neck, stagingY);
        g.lineTo(neck, stagingY);
        g.bezierCurveTo(neck, -302, edge, -289, edge, shoulder);
        g.lineTo(edge, bottom);
        g.close();
        g.fill();
    }
    for (const side of [-1, 1]) {
        const x = side * laneSpacing / 2;
        for (let y = laneY + 24; y > queueCoverY; y -= 35) box(g, x, y, 3, 17, 1.5, '#D9E1DE80');
    }
}

export function queueTunnel(g: Graphics): void {
    const half = (laneSpacing * 3 + 45) / 2;
    const back = queueCoverY + 7;
    const front = queueCoverY - 31;
    const foot = front - 13;
    box(g, 0, (back + foot) / 2 - 3, half * 2 + 10, back - foot + 5, 5, '#263C4B64');

    // A narrow, foreshortened face sits beneath the near edge of the deck.
    box(g, 0, (front + 3 + foot) / 2, half * 2, front + 3 - foot, 0, '#657B80');
    line(g, [-half + 7, foot + 1, half - 7, foot + 1], 2.2, '#415969');
    for (const lane of [-1, 0, 1]) {
        const x = lane * laneSpacing;
        const mouth = laneSpacing / 2 - 13;
        g.fillColor = color('#173545');
        g.moveTo(x - mouth, foot + 1);
        g.bezierCurveTo(x - mouth, front - 2, x - mouth * 0.65, front, x, front);
        g.bezierCurveTo(x + mouth * 0.65, front, x + mouth, front - 2, x + mouth, foot + 1);
        g.close();
        g.fill();
        box(g, x, foot + 2.2, mouth * 2 - 24, 2.4, 1.2, '#2C5361');
    }

    const deckY = (back + front) / 2;
    box(g, 0, deckY, half * 2, back - front, 0, '#344D56');
    box(g, 0, deckY, half * 2 - 5, back - front - 5, 0, '#B8BEB1');
    line(g, [-half + 10, back - 6, half - 10, back - 6], 3, '#EFE0C0');
    line(g, [-half + 10, front + 5, half - 10, front + 5], 3, '#D9D9C2');
    for (const x of [-laneSpacing, -laneSpacing / 2, 0, laneSpacing / 2, laneSpacing]) {
        line(g, [x, back - 9, x, front + 8], 2, '#8B9C99');
        line(g, [x + 2, back - 9, x + 2, front + 8], 1.3, '#D8DBCA');
    }
    for (const x of [-half + 18, -laneSpacing / 2, laneSpacing / 2, half - 18]) {
        box(g, x, front + 9, 9, 4, 2, '#DFC17F');
        box(g, x, front - 5, 7, 3, 1.5, '#EAC582');
    }
}

const smokeColor = new Color();
export function smoke(g: Graphics, x: number, y: number, phase: number, scale = 1): void {
    const radius = (2.6 + 6 * phase) * scale;
    smokeColor.set(239, 246, 244, Math.round(170 * (1 - phase) * scale));
    g.fillColor = smokeColor;
    g.circle(x, y, radius);
    g.circle(x - radius * 0.65, y + radius * 0.38, radius * 0.64);
    g.fill();
}

const signals = {
    free: { hot: '#C5FF83', lit: '#7CE650', dim: '#67B968', glow: '#79EC6D48' },
    near: { hot: '#FFF09A', lit: '#FFC84F', dim: '#C99D43', glow: '#FFE47652' },
    full: { hot: '#FFD0BC', lit: '#FF5D57', dim: '#CF665B', glow: '#FF625654' },
} as const;

type Signal = typeof signals[keyof typeof signals];
const pulseColor = new Color();
const pulseGlow = new Color();

export function capacitySignal(occupied: number, limit: number): Signal {
    if (occupied >= limit) return signals.full;
    return occupied === limit - 1 ? signals.near : signals.free;
}

function chevron(g: Graphics, x: number, y: number, dx: number, dy: number, size: number,
    strength: number, signal: Signal): void {
    const backX = x - dx * size * 0.6;
    const backY = y - dy * size * 0.6;
    const points = [backX - dy * size, backY + dx * size, x + dx * size * 0.64, y + dy * size * 0.64,
        backX + dy * size, backY - dx * size];
    line(g, points, 5, '#103A637A');
    const glow = color(signal.glow);
    if (strength > 0) {
        pulseGlow.set(glow.r, glow.g, glow.b, Math.round(glow.a * strength));
        line(g, points, 7, pulseGlow);
    }
    Color.lerp(pulseColor, color(signal.dim), color(signal.hot), strength);
    line(g, points, 3.2, pulseColor);
}

export function conveyorLights(g: Graphics, phase: number, signal: Signal): void {
    const turn = Math.PI * 2;
    const count = 30;
    const head = phase * count / turn;
    for (let i = 0; i < count; i++) {
        const marker = beltPoint((i + 0.42) * beltLength / count);
        // The lead arrow brightens quickly, then leaves three fading arrows behind it.
        const gap = (head - i + count + 0.38) % count - 0.38;
        const strength = gap < 0 ? 1 + gap / 0.38 : Math.max(0, 1 - gap / 3.62);
        chevron(g, marker.x, marker.y, marker.dx, marker.dy, 6, strength, signal);
    }
}

export function berthLights(g: Graphics, x: number, active: boolean, signal: Signal): void {
    const side = Math.sign(x);
    for (const gap of [174, 203, 231]) {
        chevron(g, side * gap, rampY, -side, 0, 4.5, active ? 0.9 : 0, signal);
    }
}

const wakeInterval = 0.085;
const wakeLifetime = 0.68;
const wakeColor = new Color();

export function departureProgress(t: number): number {
    const u = Math.max(0, Math.min(1, t));
    return u * (0.32 + 0.68 * u);
}

function wakeCrest(g: Graphics, x: number, y: number, side: number, spread: number, bend: number, width: number): void {
    const start = x + side * (5 + spread * 0.13);
    const end = x + side * spread;
    const span = end - start;
    g.moveTo(start, y);
    g.bezierCurveTo(start + span * 0.32, y - bend * 0.15, end - span * 0.27, y + bend * 0.76, end, y + bend);
    g.bezierCurveTo(end - span * 0.27, y + bend * 0.76 - width, start + span * 0.32, y - bend * 0.15 - width, start, y);
    g.close();
    g.fill();
}

export function paintDepartureWake(g: Graphics, x: number, endY: number, seconds: number, duration: number): boolean {
    g.clear();
    if (seconds < 0 || seconds >= duration + wakeLifetime) return false;
    const first = Math.max(0, Math.ceil((seconds - wakeLifetime) / wakeInterval));
    const last = Math.floor(Math.min(seconds, duration * 0.87) / wakeInterval);
    for (let i = first; i <= last; i++) {
        const birth = i * wakeInterval;
        const age = Math.max(0, Math.min(1, (seconds - birth) / wakeLifetime));
        const y = shipY + (endY - shipY) * departureProgress(birth / duration) - 109 * shipScaleY - 5 - age * 23;
        const spread = 22 + 80 * (1 - (1 - age) ** 1.5);
        const bend = 7 + 25 * age;
        const fade = Math.min(1, 0.45 + age * 7) * (1 - age) ** 1.55;
        for (const side of [-1, 1]) {
            const skew = side * (i % 2 ? 4 : -3);
            const reach = spread + skew;
            g.fillColor = wakeColor.set(144, 230, 224, Math.round(108 * fade));
            wakeCrest(g, x, y, side, reach, bend, 9 + 5 * age);
            g.fillColor = wakeColor.set(232, 255, 246, Math.round(175 * fade));
            wakeCrest(g, x, y + 0.8, side, reach * 0.91, bend * 0.92, 4.2 - 1.5 * age);
        }
        if (age < 0.42) {
            g.fillColor = wakeColor.set(248, 255, 238, Math.round(120 * (1 - age / 0.42)));
            g.ellipse(x - 4 - age * 9, y - 2, 3.8 + age * 4, 1.8 + age * 3);
            g.ellipse(x + 7 + age * 8, y - 7, 2.8 + age * 3, 1.45 + age * 3);
            g.fill();
        }
    }
    return true;
}

const celebrationColors = [[255, 208, 86], [255, 119, 108], [106, 230, 178], [105, 214, 255], [204, 168, 255]] as const;
const celebrationColor = new Color();
const fireworks = [
    [-225, 350, 0.54, 49], [212, 365, 0.73, 56],
] as const;
const poppers = [{ side: -1, delay: 0.035 }, { side: 1, delay: 0.12 }];
const popperX = 356;
const popperY = -292;
const papersPerPopper = 24;
const victoryPapers = Array.from({ length: poppers.length * papersPerPopper }, (_, index) => {
    const launcher = Math.floor(index / papersPerPopper);
    const i = index % papersPerPopper;
    const { side, delay } = poppers[launcher];
    // Spread speed, angle and delay independently so the fan has no visible rows.
    const sample = (stride: number) => ((i * stride + launcher * 7) % papersPerPopper + 0.5) / papersPerPopper;
    const angle = (54 + sample(7) * 26) * Math.PI / 180;
    const speed = 1110 + sample(11) * 635;
    const vx = -side * speed * Math.cos(angle);
    const vy = speed * Math.sin(angle);
    const ribbon = i % 4 === 0;
    return {
        side, vx, vy, angle: Math.atan2(vy, vx),
        delay: delay + 0.16 * sample(17) ** 2,
        life: 1.82 + sample(5) * 0.48,
        gravity: 460 + sample(19) * 155,
        length: ribbon ? 23 + sample(13) * 13 : 8 + sample(13) * 10,
        width: ribbon ? 5.5 + sample(23) * 2 : 5 + sample(23) * 4,
        curl: ribbon ? 11 : 1.3,
        phase: sample(1) * Math.PI * 2,
        tumble: (i % 2 ? -1 : 1) * (2.2 + sample(5) * 2.8),
        tint: celebrationColors[(i + launcher * 2) % celebrationColors.length],
    };
});

function paintPaper(g: Graphics, paper: typeof victoryPapers[number], age: number): void {
    const flutter = Math.min(1, age * age * 2);
    const x = paper.side * popperX + paper.vx * (1 - Math.exp(-2.3 * age)) / 2.3
        + Math.sin(age * 6 + paper.phase) * 20 * flutter;
    const y = popperY + paper.vy * (1 - Math.exp(-1.18 * age)) / 1.18 - 0.5 * paper.gravity * age * age;
    const turn = paper.angle + age * paper.tumble + 0.42 * Math.sin(age * 8 + paper.phase) * flutter;
    const dx = Math.cos(turn);
    const dy = Math.sin(turn);
    const flip = Math.cos(age * 12 + paper.phase);
    const halfWidth = paper.width * (0.16 + 0.84 * Math.abs(flip)) / 2;
    const halfLength = paper.length / 2;
    const bend = paper.curl * Math.sin(age * 9 + paper.phase) * Math.min(1, age * 7);
    const startX = x - dx * halfLength;
    const startY = y - dy * halfLength;
    const endX = x + dx * halfLength;
    const endY = y + dy * halfLength;
    const widthX = -dy * halfWidth;
    const widthY = dx * halfWidth;
    const curveX = -dy * bend;
    const curveY = dx * bend;
    const [r, green, b] = paper.tint;
    const light = 0.87 + 0.13 * flip;
    const fade = Math.min(1, age * 48, (paper.life - age) * 3);
    g.fillColor = celebrationColor.set(Math.round(r * light), Math.round(green * light), Math.round(b * light), Math.round(248 * fade));
    g.moveTo(startX + widthX, startY + widthY);
    g.bezierCurveTo(startX + widthX + curveX, startY + widthY + curveY,
        endX + widthX - curveX, endY + widthY - curveY, endX + widthX, endY + widthY);
    g.lineTo(endX - widthX, endY - widthY);
    g.bezierCurveTo(endX - widthX - curveX, endY - widthY - curveY,
        startX - widthX + curveX, startY - widthY + curveY, startX - widthX, startY - widthY);
    g.close();
    g.fill();
}

export function paintVictory(g: Graphics, seconds: number): boolean {
    g.clear();
    if (seconds >= 2.6) return false;
    for (const { side, delay } of poppers) {
        const phase = (seconds - delay) / 0.16;
        if (phase < 0 || phase >= 1) continue;
        const reach = 19 + 71 * phase;
        for (let i = 0; i < 5; i++) {
            const angle = (51 + i * 8) * Math.PI / 180;
            const dx = -side * Math.cos(angle);
            const dy = Math.sin(angle);
            const start = reach * 0.33;
            line(g, [side * popperX + dx * start, popperY + dy * start,
                side * popperX + dx * reach, popperY + dy * reach], 3.4 * (1 - phase) + 0.5,
            celebrationColor.set(255, 243, 177, Math.round(219 * (1 - phase) ** 1.6)));
        }
    }
    for (const [x, y, delay, reach] of fireworks) {
        const phase = (seconds - delay) / 0.76;
        if (phase < 0 || phase >= 1) continue;
        const spread = 1 - (1 - phase) ** 2;
        for (let i = 0; i < 11; i++) {
            const angle = i * Math.PI * 2 / 11 + delay * 3;
            const radius = reach * (0.81 + (i % 3) * 0.095) * spread;
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);
            const tail = Math.min(radius, 5 + 14 * phase);
            const [r, green, b] = celebrationColors[i % celebrationColors.length];
            const fade = Math.round(190 * (1 - phase) ** 0.8);
            const fall = phase ** 2 * 18;
            line(g, [x + dx * (radius - tail), y + dy * (radius - tail) - fall,
                x + dx * radius, y + dy * radius - fall], 2.2 * (1 - phase * 0.6),
            celebrationColor.set(r, green, b, fade));
        }
    }
    for (const paper of victoryPapers) {
        const age = seconds - paper.delay;
        if (age >= 0 && age < paper.life) paintPaper(g, paper, age);
    }
    return true;
}

export function water(g: Graphics): void {
    for (const x of berthX) {
        for (const y of [3, 112]) {
            line(g, [x - 95, y, x - 90, y + 9, x - 89, y + 19], 2, '#A5EEF078');
            line(g, [x + 90, y + 17, x + 92, y + 8, x + 95, y], 2, '#A5EEF078');
        }
    }

    // Both ends of the loop are elevated over the two sailing lanes.
    for (const x of [-177, 0, 177]) {
        for (const y of [beltTop - 23, beltBottom + 23]) {
            box(g, x, y - 2, 25, 59, 8, '#145B7A66');
            box(g, x, y, 19, 51, 7, '#86C8CE');
        }
    }
    plate(g, 0, beltBottom - 38, 112, 69, 17, 'navy');
    for (const x of [-33, 33]) {
        line(g, [x, beltBottom - 64, x, beltBottom - 26], 3, '#FFDA83');
        dot(g, x, beltBottom - 65, 3, '#FFF5D0');
    }
}

const surfaceColor = new Color();
const school = [[12, 4, 6.2], [-4, 9, 4.6], [-9, -5, 5.4], [-26, 4, 4.1], [-33, -9, 4.8]] as const;

export function waterMotion(g: Graphics, seconds: number): void {
    g.clear();
    const travel = ((seconds + 2.6) % 21) / 8;
    if (travel >= 1) return;
    const x = -132 + 278 * travel;
    const y = -138 + Math.sin(travel * Math.PI * 2) * 8;
    surfaceColor.set(15, 82, 108, Math.round(83 * Math.sin(Math.PI * travel)));
    g.fillColor = surfaceColor;
    school.forEach(([dx, dy, size], i) => {
        const fishX = x + dx;
        const fishY = y + dy + Math.sin(seconds * 3 + i) * 2;
        const flick = Math.sin(seconds * 11 + i) * size * 0.32;
        g.ellipse(fishX, fishY, size, size * 0.45);
        g.moveTo(fishX - size * 0.6, fishY);
        g.lineTo(fishX - size * 1.6, fishY + flick + size * 0.55);
        g.lineTo(fishX - size * 1.6, fishY + flick - size * 0.55);
        g.close();
    });
    g.fill();
}

export function conveyorDeck(g: Graphics): void {
    const layers = [
        { width: 66, offset: -7, fill: '#09547682' },
        { width: 62, offset: -3, fill: '#184968' },
        { width: 58, offset: 0, fill: '#F2E5C0' },
        { width: 46, offset: 0, fill: '#348BA4' },
        { width: 36, offset: 0, fill: '#277D9B' },
    ];
    for (const layer of layers) {
        g.lineWidth = layer.width;
        g.strokeColor = color(layer.fill);
        g.roundRect(-beltHalfWidth, beltBottom + layer.offset, beltHalfWidth * 2, beltTop - beltBottom, beltCorner);
        g.stroke();
    }
}
