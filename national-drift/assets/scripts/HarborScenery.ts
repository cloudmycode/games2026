import { ModelGeometry } from './VehicleModels';
import { HarborTrack } from './HarborTrack';
import { courseRules } from './CourseRules';
import { shippingContainer } from './ShippingContainers';

type Point = [number, number, number];
type Layer = { name: string; geometry: ModelGeometry };

/** Baked, deterministic scenery in the harbor's unscaled course coordinates. */
export function harborScenery(track: HarborTrack): Layer[] {
    const layers: Layer[] = [];
    const layer = (name: string): ModelGeometry => {
        const geometry = new ModelGeometry(); layers.push({ name, geometry }); return geometry;
    };
    const terrain = layer('Harbor island • grass, sand and rock shelves');
    const water = layer('Harbor turquoise sea and woodland pond');
    const shore = layer('Harbor shoreline foam and water glints');
    const ground = layer('Harbor meadow patches and contact shadows');
    const rocks = layer('Harbor sculpted granite clusters');
    // Separate groves keep each mesh below the mobile 16-bit vertex limit.
    const groves = Array.from({ length: 6 }, (_, i) => layer('Harbor pine and broadleaf grove ' + (i + 1)));
    const small = layer('Harbor shrubs, ferns and meadow flowers');
    const harbor = layer('Harbor cargo yard, timber pier and crane');
    const scale = courseRules.harbor.scale;
    let seed = 61873, grove = 0, shadowIndex = 0;
    const random = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const paint = (colors: readonly string[]): string => colors[Math.floor(random() * colors.length)];

    function ellipse(x: number, z: number, rx: number, rz: number, y: number, phase = 0, n = 18): Point[] {
        return Array.from({ length: n }, (_, i): Point => {
            const a = i * Math.PI * 2 / n;
            const r = 1 + .065 * Math.sin(a * 3 + phase) + .035 * Math.cos(a * 5 - phase);
            return [x + Math.cos(a) * rx * r, y, z + Math.sin(a) * rz * r];
        });
    }
    function top(g: ModelGeometry, points: Point[], color: string): void { g.polygon([...points].reverse(), color); }
    function patch(g: ModelGeometry, x: number, z: number, rx: number, rz: number, y: number, color: string, phase = 0): void {
        const ring = ellipse(x, z, rx, rz, y, phase);
        // A center fan also fills the shallow concave scallops without overlapping triangles.
        for (let i = 0; i < ring.length; i++) top(g, [[x, y, z], ring[i], ring[(i + 1) % ring.length]], color);
    }
    function band(g: ModelGeometry, a: Point[], b: Point[], colors: readonly string[]): void {
        for (let i = 0; i < a.length; i++) {
            const j = (i + 1) % a.length;
            g.polygon([a[i], b[i], b[j], a[j]], colors[i % colors.length]);
        }
    }
    function oval(g: ModelGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number,
        color: string, phase = 0, n = 9): void {
        const rings = [-.87, -.44, .18, .70, .96].map((v, ring) => {
            const radius = Math.sqrt(1 - v * v);
            return Array.from({ length: n }, (_, i): Point => {
                const a = i * Math.PI * 2 / n + phase;
                const r = radius * (1 + .09 * Math.sin(i * 4.1 + ring + phase));
                return [x + Math.cos(a) * rx * r, y + v * ry, z + Math.sin(a) * rz * r];
            });
        });
        for (let i = 1; i < rings.length; i++) band(g, rings[i - 1], rings[i], [color]);
        top(g, rings[rings.length - 1], color);
    }
    function arc(g: ModelGeometry, x: number, z: number, rx: number, rz: number, y: number,
        start: number, end: number, width: number, color: string): void {
        const a: Point[] = [], b: Point[] = [], count = Math.ceil((end - start) * 8);
        for (let i = 0; i <= count; i++) {
            const angle = start + (end - start) * i / count;
            a.push([x + Math.cos(angle) * rx, y, z + Math.sin(angle) * rz]);
            b.push([x + Math.cos(angle) * (rx + width), y, z + Math.sin(angle) * (rz + width)]);
        }
        for (let i = 0; i < count; i++) top(g, [a[i], b[i], b[i + 1], a[i + 1]], color);
    }
    function clearance(x: number, z: number): number {
        const p = track.project(x * scale, z * scale);
        return (Math.hypot(x * scale - p.x, z * scale - p.z) - track.halfWidth) / scale;
    }
    const pond = (x: number, z: number, margin = 0): boolean =>
        ((x + 14) / (12.4 + margin)) ** 2 + ((z + 4) / (8.2 + margin)) ** 2 < 1;
    const yard = (x: number, z: number, margin = 0): boolean =>
        x > -20 - margin && x < 36 + margin && z > 5 - margin && z < 16 + margin;
    const free = (x: number, z: number, r: number): boolean =>
        clearance(x, z) > r + 2.0 && !pond(x, z, r) && !yard(x, z, r) && x < 57 - r && x > -72 + r
        && Math.abs(z) < 46 - r && onLand(x, z, r * 1.25, r * 1.25);

    // A thick island silhouette replaces the former rectangular, featureless plane.
    const contour = (factor: number, y: number): Point[] => Array.from({ length: 64 }, (_, i): Point => {
        const a = i * Math.PI * 2 / 64, c = Math.cos(a), s = Math.sin(a);
        const r = 1 + .025 * Math.sin(a * 5 + .7) + .018 * Math.cos(a * 9);
        return [-9 + Math.sign(c) * Math.abs(c) ** .78 * (c > 0 ? 70 : 76) * factor * r, y,
            Math.sign(s) * Math.abs(s) ** .78 * 55 * factor * r];
    });
    const grassEdge = contour(1, -.21), beach = contour(1.035, -.59), wet = contour(1.055, -1.03), base = contour(1.025, -2.7);
    function insideIsland(x: number, z: number): boolean {
        let inside = false;
        for (let i = 0, j = grassEdge.length - 1; i < grassEdge.length; j = i++) {
            const a = grassEdge[i], b = grassEdge[j];
            if ((a[2] > z) !== (b[2] > z) && x < (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]) + a[0]) inside = !inside;
        }
        return inside;
    }
    function onLand(x: number, z: number, rx: number, rz: number): boolean {
        return ellipse(x, z, rx, rz, 0).every(p => insideIsland(p[0], p[2]));
    }
    terrain.box('#247e91', [-4, -1.14, 0], [430, .2, 320]);
    top(terrain, grassEdge, '#91bd59');
    band(terrain, beach, grassEdge, ['#e6cc89', '#e9d497', '#dcc185']);
    band(terrain, wet, beach, ['#bdb49a', '#b4ad91', '#c9bc98']);
    band(terrain, base, wet, ['#627f86', '#7c9294', '#8a9e9d', '#6a848d']);
    for (let i = 0; i < wet.length; i++) {
        if (i % 5 === 1) continue;
        const a = wet[i], b = wet[(i + 1) % wet.length];
        const outward = (p: Point, f: number, y: number): Point => [-9 + (p[0] + 9) * f, y, p[2] * f];
        top(shore, [outward(a, 1.004, -1.00), outward(a, 1.011, -1.00),
            outward(b, 1.011, -1.00), outward(b, 1.004, -1.00)], '#b2e3d3');
    }
    // Color pools along the coast keep the water calm at racing speed.
    for (let i = 0; i < 110; i++) {
        const a = random() * Math.PI * 2, radius = 1.12 + random() * .40;
        const x = -9 + Math.cos(a) * 89 * radius, z = Math.sin(a) * 63 * radius;
        patch(water, x, z, 1.2 + random() * 4, .12 + random() * .27, -1.025,
            paint(['#3a96a1', '#328d9b', '#489eaa']), i);
    }
    for (let i = 0; i < 100; i++) {
        const x = -69 + random() * 123, z = -44 + random() * 88;
        if (clearance(x, z) < 1.5 || pond(x, z) || yard(x, z)) continue;
        const rx = 1.5 + random() * 4, rz = 1 + random() * 2.4;
        if (!onLand(x, z, rx * 1.1, rz * 1.1)) continue;
        patch(ground, x, z, rx, rz, -.195 + i * .00005,
            paint(['#99c460', '#89b451', '#a0c967', '#87b656']), random() * 6);
    }

    function shadow(x: number, z: number, r: number): void {
        const lift = shadowIndex++ * .000025;
        patch(ground, x + .55, z + .62, r * 1.18, r * .86, -.175 + lift, '#79a24a', x);
        patch(ground, x + .37, z + .44, r * .91, r * .70, -.150 + lift, '#658d43', z);
    }
    function rock(x: number, z: number, r: number, h: number): void {
        shadow(x, z, r);
        oval(rocks, x, h * .37 - .12, z, r, h * .66, r * .79,
            paint(['#a5b6b0', '#94a9a7', '#b7c1b4', '#8ea4a4']), random() * 3, 7);
        if (r > 1.0) patch(rocks, x - r * .22, z - r * .08, r * .40, r * .32,
            h * .99 - .12, '#b5c892', random() * 3);
    }
    function bush(x: number, z: number, r: number): void {
        shadow(x, z, r);
        const color = paint(['#74ab40', '#84b94b', '#659e3d', '#95be4c']);
        for (let i = 0; i < 3; i++) {
            const a = i * Math.PI * 2 / 3;
            oval(small, x + Math.cos(a) * r * .39, r * .50, z + Math.sin(a) * r * .31,
                r * .68, r * .66, r * .64, color, i, 7);
        }
    }
    function pine(x: number, z: number, h: number): void {
        const g = groves[grove++ % groves.length], r = h * .32;
        h *= 1.28;
        shadow(x, z, r);
        g.box('#806044', [x, h * .19, z], [.23, h * .50, .23]);
        const colors = ['#398455', '#46975b', '#5aa665', '#74b96c'];
        for (let tier = 0; tier < 4; tier++) {
            const y = .46 + h * tier * .18, radius = r * (1 - tier * .20);
            const ring = Array.from({ length: 12 }, (_, i): Point => {
                const a = i * Math.PI / 6 + tier * .24, rr = radius * (i % 2 ? .76 : 1);
                return [x + Math.cos(a) * rr, y + (i % 2 ? .18 : 0), z + Math.sin(a) * rr];
            });
            for (let i = 0; i < ring.length; i++) {
                g.polygon([ring[(i + 1) % ring.length], ring[i], [x, y + h * .43, z]], colors[tier]);
            }
        }
    }
    function tree(x: number, z: number, h: number): void {
        const g = groves[grove++ % groves.length], r = h * .38;
        h *= 1.15;
        shadow(x, z, r * 1.2);
        g.box('#92704b', [x, h * .26, z], [.38, h * .65, .37]);
        const color = paint(['#7fb747', '#90c155', '#72ae45', '#a0c65b']);
        for (let i = 0; i < 5; i++) {
            const a = i * Math.PI * 2 / 5;
            oval(g, x + Math.cos(a) * r * .53, h * (.61 + .055 * (i % 2)), z + Math.sin(a) * r * .44,
                r * .71, h * .28, r * .69, color, i * .7);
        }
        oval(g, x - r * .13, h * .80, z - r * .10, r * .70, h * .26, r * .66, color, .5);
    }

    // Near-road planting follows the entire course; every footprint is checked against every segment.
    for (let d = 2; d < track.length / scale; d += 7.0) {
        const p = track.at(d * scale);
        for (const side of [-1, 1]) {
            const lateral = side * (track.halfWidth / scale + 4.5 + random() * 2.7);
            const x = p.x / scale - p.tz * lateral, z = p.z / scale + p.tx * lateral;
            const h = 3.5 + random() * 1.8;
            if (free(x, z, 1.9)) {
                if (random() < .65) pine(x, z, h); else tree(x, z, h * .85);
                const bx = x + (random() - .5) * 4, bz = z + (random() - .5) * 4;
                if (free(bx, bz, .9)) bush(bx, bz, .65 + random() * .45);
            }
        }
    }
    // Larger, irregular groves make clear landmarks between bends instead of a uniform tree grid.
    const clusters = [[-49, 33], [-31, 35], [-8, 37], [15, 36], [43, 30], [53, 13],
        [43, -29], [22, -33], [-7, -36], [-35, -36], [-63, -22], [-65, 8], [-64, 28],
        [-37, 5], [-37, -7], [6, -3], [21, 1], [-4, -15]];
    for (const [cx, cz] of clusters) {
        for (let i = 0; i < 7; i++) {
            const a = random() * Math.PI * 2, r = Math.sqrt(random()) * 5.3;
            const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
            if (!free(x, z, 2)) continue;
            const h = 3.2 + random() * 2.7;
            if (random() < .68) pine(x, z, h); else tree(x, z, h * .80);
        }
        for (let i = 0; i < 4; i++) {
            const x = cx + (random() - .5) * 12, z = cz + (random() - .5) * 10;
            if (free(x, z, 1.1)) bush(x, z, .75 + random() * .50);
        }
    }
    for (const [cx, cz] of [[-51, 31], [-60, -18], [-35, -35], [12, 35], [51, 23],
        [53, -10], [39, -31], [-36, 3], [9, -2], [-5, -16]]) {
        for (let i = 0; i < 4; i++) {
            const x = cx + (random() - .5) * 5, z = cz + (random() - .5) * 4;
            const r = .65 + random() * 1.5;
            if (free(x, z, r)) rock(x, z, r, r * (.8 + random() * .5));
        }
    }

    // Woodland pond: sandy lip, jade shallows, blue center, short ripples, reeds and a timber landing.
    patch(terrain, -14, -4, 12.5, 8.2, -.14, '#6b9b51', .4);
    patch(terrain, -14, -4, 11.9, 7.7, -.12, '#c6cc8a', .4);
    patch(water, -14, -4, 11.25, 7.13, -.10, '#62c7b4', .4);
    patch(water, -14.7, -4.5, 9.7, 5.9, -.08, '#3bb1b4', .4);
    patch(water, -15.6, -4.9, 7.4, 4.5, -.06, '#329da9', .4);
    for (let i = 0; i < 9; i++) {
        const x = -21 + random() * 13, z = -8 + random() * 8;
        arc(shore, x, z, .7 + random(), .28, -.035, .25, 1.6, .045, '#9cddd0');
    }
    for (let i = 0; i < 18; i++) {
        const a = i * Math.PI * 2 / 18, x = -14 + Math.cos(a) * 12.2, z = -4 + Math.sin(a) * 8.0;
        if (clearance(x, z) < 2.8) continue;
        if (i % 3 === 0) rock(x, z, .65 + random() * .5, .75 + random() * .6);
        else bush(x, z, .5 + random() * .4);
        for (let j = 0; j < 3; j++) {
            const px = x + random() * .6, pz = z + random() * .6;
            small.box('#668743', [px, .37, pz], [.045, .9, .045]);
            small.box('#a58a4e', [px, .78, pz], [.10, .25, .10]);
        }
    }
    for (let i = 0; i < 9; i++) {
        harbor.box(i % 2 ? '#c49b61' : '#d5af74', [-3.4 - i * .35, .16, -3], [.31, .18, 1.65]);
    }
    for (const x of [-3.4, -6.1]) for (const z of [-3.7, -2.3]) {
        harbor.box('#80664a', [x, .18, z], [.16, .85, .16]);
        harbor.box('#ddc28b', [x, .64, z], [.21, .12, .21]);
    }

    // Sparse fine details are confined to the verges and groves, leaving the driving silhouette clear.
    for (let i = 0; i < 220; i++) {
        const x = -68 + random() * 124, z = -44 + random() * 88;
        if (!free(x, z, .35)) continue;
        if (i % 3 === 0) {
            for (let j = 0; j < 3; j++) {
                const px = x + random() * .8, pz = z + random() * .8;
                patch(small, px, pz, .11, .105, -.10, paint(['#f3d784', '#e7e8b3', '#d4df96']), i);
            }
        } else {
            for (let j = 0; j < 3; j++) {
                const a = j * Math.PI * 2 / 3;
                small.polygon([[x - .08, -.15, z], [x + .08, -.15, z],
                    [x + Math.cos(a) * .34, .32 + random() * .18, z + Math.sin(a) * .34]], '#76a64d');
            }
        }
    }

    // Keep a compact working port among the planting, with ribbed containers and a small quay crane.
    harbor.box('#b5b39a', [7, -.145, 11], [57, .10, 9.7]);
    for (let i = 0; i < 9; i++) harbor.box('#e3d5a4', [-17 + i * 6.2, -.08, 15.2], [3.4, .025, .08]);
    const containers: Array<[number, number, string, boolean, number]> = [[-14, 10, '#aa6843', false, -1], [-4, 11, '#367f87', false, 0],
        [7, 11, '#aa5747', true, 0], [22, 8, '#547f88', true, 0], [32, 8, '#a88942', false, -1], [-32, -11, '#557d69', false, -1],
        [-24, -13, '#ac7948', false, 0], [29, -21, '#3e7697', true, 0], [40, -21, '#a56550', false, -1]];
    for (let id = 0; id < containers.length; id++) {
        const [x, z, color, long, turn] = containers[id];
        if (clearance(x, z) < 4.0) continue;
        shadow(x, z, long ? 4.8 : 3.1);
        shippingContainer(harbor, x, z, color, id, long, turn);
        if (id === 3) shippingContainer(harbor, x + 2.6, z, '#b38b48', 12, false, 0, -.10 + 2.59 * scale + .08);
    }
    for (let i = 0; i < 15; i++) {
        const z = -26 + i * 3.6;
        harbor.box('#b7b7a1', [61, -.24, z], [2.4, .40, 3.46]);
        if (i % 3 === 0) {
            harbor.box('#627d7d', [61.6, .16, z], [.30, .7, .30]);
            harbor.box('#edd39a', [61.6, .55, z], [.40, .12, .40]);
        }
    }
    for (const x of [58, 61]) for (const z of [-9, -5]) harbor.box('#d4ae63', [x, 2.4, z], [.33, 5.2, .33]);
    harbor.box('#e2c17a', [59.5, 5.1, -7], [4, .44, 5]);
    harbor.box('#e2c17a', [63.5, 5.4, -7], [12, .34, .40]);
    harbor.box('#748d8b', [67.8, 3.5, -7], [.065, 3.8, .065]);
    harbor.box('#596e70', [67.8, 1.55, -7], [.5, .3, .5]);
    return layers;
}
