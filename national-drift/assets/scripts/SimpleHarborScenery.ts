import { HarborTrack } from './HarborTrack';
import { ModelGeometry } from './VehicleModels';
import { HarborArtManifest, harborAnchor, harborFootprintClearance, HarborPoint } from './HarborArtLayout';

export interface HarborArtLayer { name: string; geometry: ModelGeometry; }

/** Flat shaded port architecture uses the same proportions and palette as the source racing pack. */
export function simpleHarborScenery(track: HarborTrack, manifest: HarborArtManifest): HarborArtLayer[] {
    const layers: HarborArtLayer[] = [];
    const layer = (name: string): ModelGeometry => { const geometry = new ModelGeometry(.84, .16); layers.push({ name, geometry }); return geometry; };
    const sea = layer('Harbor turquoise sea and enclosed marina');
    const land = layer('Harbor beveled concrete island');
    const docks = layer('Harbor quay walls, paving and moorings');
    const cargo = layer('Harbor colored cargo stacks and loading bays');
    const buildings = layer('Harbor warehouses and service architecture');
    const cranes = layer('Harbor yellow dock cranes and cargo ship');
    const marina = layer('Harbor marina pontoons, boats and lighthouse');
    const park = layer('Harbor angular palms, planters and spectator park');
    const marks = layer('Harbor navigation arrows and dock markings');
    let seed = 34186;
    const random = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const top = (g: ModelGeometry, p: HarborPoint[], color: string): void => {
        const area = p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[2] - b[0] * a[2]; }, 0);
        g.polygon(area > 0 ? p.slice().reverse() : p, color);
    };
    const rect = (g: ModelGeometry, x: number, z: number, width: number, depth: number, y: number, color: string): void => {
        g.box(color, [x, y - .018, z], [width, .036, depth]);
    };
    const footprint = (name: string, x: number, z: number, width: number, depth: number, height: number, build: () => void): void => {
        const clearance = harborFootprintClearance(track, x, z, width, depth);
        if (clearance < .85) return;
        manifest.landmarks.push({ name, x, z, width, depth, height, clearance }); build();
    };
    const outline: HarborPoint[] = [[-112, -.18, -51], [-86, -.18, -68], [30, -.18, -68], [92, -.18, -45],
        [110, -.18, -18], [110, -.18, 38], [74, -.18, 64], [-72, -.18, 64], [-112, -.18, 30]];
    sea.box('#278b9c', [0, -1.20, 0], [650, .20, 450]);
    top(land, outline, '#8b9e9e');
    // Separate working surfaces give each district a distinct, restrained color block.
    rect(land, 96, 0, 26, 70, -.145, '#a3ab9b');
    rect(land, 31, 7, 29, 22, -.143, '#90a8a3');
    rect(land, -9, -56, 81, 16, -.145, '#a9ad9b');
    rect(land, -97, 1, 16, 52, -.145, '#91a99d');
    for (const side of [-1, 1]) for (let d = 0; d < track.length; d += 1.5) {
        const a = harborAnchor(track, d, side * (track.halfWidth + .68)), b = harborAnchor(track, d, side * (track.halfWidth + 3.9));
        const c = harborAnchor(track, Math.min(track.length, d + 1.5), side * (track.halfWidth + 3.9));
        const e = harborAnchor(track, Math.min(track.length, d + 1.5), side * (track.halfWidth + .68));
        top(land, [[a.x, -.12, a.z], [b.x, -.12, b.z], [c.x, -.12, c.z], [e.x, -.12, e.z]], '#7f9698');
    }
    for (let d = -8; d < 73; d += 1.5) {
        const points = [[d, 8.5], [d, 25], [d + 1.5, 25], [d + 1.5, 8.5]].map(([along, lateral]) => {
            const p = harborAnchor(track, along, lateral); return [p.x, -.105, p.z] as HarborPoint;
        });
        top(land, points, '#a5afa3');
    }
    for (let i = 0; i < outline.length; i++) {
        const a = outline[i], b = outline[(i + 1) % outline.length];
        land.polygon([a, b, [b[0], -3.2, b[2]], [a[0], -3.2, a[2]]], i % 2 ? '#506c79' : '#607c84');
        const count = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3.2);
        for (let j = 0; j < count; j++) {
            const t = (j + .5) / count, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
            // Small coping blocks make the full island shoreline readable from the racing camera.
            docks.box(j % 4 ? '#c4d0c6' : '#dfb752', [x, -.03, z], [1.3, .30, 1.3]);
            if (j % 4 === 0) { docks.box('#334f5b', [x, .32, z], [.32, .65, .32]); docks.box('#e0b55b', [x, .66, z], [.55, .12, .48]); }
        }
    }
    // Quiet, angular ripples stay outside the island and away from the driving surface.
    for (let i = 0; i < 145; i++) {
        const x = -152 + random() * 305, z = -100 + random() * 200;
        if (x > -116 && x < 115 && z > -72 && z < 68) continue;
        rect(sea, x, z, 1.5 + random() * 4.5, .08 + random() * .11, -1.078, i % 3 ? '#419eab' : '#79c6c7');
    }
    // Sparse expansion joints and loading hatch marks replace the old meadow texture.
    for (let x = -100; x < 103; x += 12) for (let z = -54; z < 55; z += 12) {
        if (harborFootprintClearance(track, x, z, 8, 8) < 1.6) continue;
        rect(docks, x, z, 8.2, .045, -.145, '#7e9397'); rect(docks, x - 4.1, z, .045, 7.6, -.145, '#7e9397');
    }
    // The interior woodland pond becomes a working marina basin with cream concrete quays.
    rect(sea, -28, -2, 36, 24, -.105, '#329da9');
    rect(sea, -28, -2, 33.5, 21.5, -.087, '#3bafbb');
    for (const side of [-1, 1]) {
        docks.box('#d0d6c6', [-28 + side * 18.4, .02, -2], [.8, .42, 25.2]);
        docks.box('#c0cebf', [-28, .02, -2 + side * 12.4], [37.6, .42, .8]);
        for (let z = -11; z < 10; z += 5) {
            docks.box('#284b59', [-28 + side * 18.4, .35, z], [.35, .62, .35]);
            docks.box('#dbb652', [-28 + side * 18.4, .67, z], [.55, .14, .46]);
        }
    }
    for (const z of [-8, 3]) {
        marina.box('#bb9d66', [-21, -.005, z], [12.4, .22, 1.25]);
        for (let x = -27; x < -14; x += 1) marina.box('#dec28b', [x, .13, z], [.055, .055, 1.2]);
        for (const x of [-26, -16]) marina.box('#5a7f83', [x, -.32, z], [.28, 1.3, .28]);
    }
    // Floor markings are deliberately broad enough to survive the racing camera's distance.
    for (let d = 5; d < 66; d += 8) {
        for (const offset of [0, .14]) {
            const a = harborAnchor(track, d + offset, 10), b = harborAnchor(track, d + offset, 21.8);
            const c = harborAnchor(track, d + offset + .07, 21.8), e = harborAnchor(track, d + offset + .07, 10);
            top(marks, [[a.x, -.07, a.z], [b.x, -.07, b.z], [c.x, -.07, c.z], [e.x, -.07, e.z]], '#e0cc91');
        }
    }
    for (const x of [85, 91.2, 97.4, 103.6]) for (const z of [-29, -18, -7]) {
        for (const side of [-1, 1]) rect(marks, x + side * 1.75, z, .12, 7.7, -.08, '#dfc777');
        rect(marks, x, z + 4, 3.6, .12, -.08, '#dfc777');
    }
    for (const prop of manifest.props) {
        const c = Math.cos(prop.yaw), s = Math.sin(prop.yaw);
        const local = (x: number, y: number, z: number): HarborPoint => [prop.x + c * x + s * z, y, prop.z - s * x + c * z];
        const w = prop.width * .51, d = prop.depth * .52;
        top(docks, [local(-w + .20, -.09, -d + .25), local(w + .20, -.09, -d + .25),
            local(w + .20, -.09, d + .25), local(-w + .20, -.09, d + .25)], '#778e90');
        if (prop.key === 'arrow' || prop.key === 'danger') {
            const danger = prop.key === 'danger', hw = danger ? 1.10 : 1.08, bottom = danger ? .55 : .57, upper = danger ? 1.05 : 1.25;
            for (const face of [-1, 1]) {
                const z = face * .16;
                const panel = [local(-hw, bottom, z), local(hw, bottom, z), local(hw, upper, z), local(-hw, upper, z)];
                marks.polygon(face > 0 ? panel : panel.reverse(), danger ? '#ce9445' : '#244e67');
                if (!danger) for (const x of [-.54, .24]) {
                    const middle = (bottom + upper) / 2;
                    const bars = [
                        [local(x - .28, middle, z * 1.03), local(x + .04, middle, z * 1.03), local(x + .40, upper - .08, z * 1.03), local(x + .08, upper - .08, z * 1.03)],
                        [local(x + .08, bottom + .08, z * 1.03), local(x + .40, bottom + .08, z * 1.03), local(x + .04, middle, z * 1.03), local(x - .28, middle, z * 1.03)],
                    ];
                    for (const bar of bars) marks.polygon(face > 0 ? bar : bar.reverse(), '#e9dfad');
                }
                else for (let i = -2; i <= 2; i++) {
                    const stripe = [local(i * .38 - .12, bottom + .08, z * 1.03), local(i * .38 + .05, bottom + .08, z * 1.03),
                        local(i * .38 + .30, upper - .08, z * 1.03), local(i * .38 + .13, upper - .08, z * 1.03)];
                    marks.polygon(face > 0 ? stripe : stripe.reverse(), '#3f4c4b');
                }
            }
        }
        // The source fence's alpha sheet is replaced by open, solid steel rails.
        if (prop.key === 'fence') for (const h of [.55, 1.2]) {
            const span = prop.depth;
            const a = local(-.055, h - .04, -span / 2), b = local(-.055, h + .04, span / 2);
            docks.polygon([a, local(.055, h - .04, -span / 2), local(.055, h + .04, span / 2), b], '#68848c');
            docks.polygon([b, local(.055, h + .04, span / 2), local(.055, h - .04, -span / 2), a], '#68848c');
        }
    }

    function container(x: number, z: number, paint: string, stacked = false, alongZ = false): void {
        const w = alongZ ? 2.8 : 6.6, d = alongZ ? 6.6 : 2.8;
        footprint('货柜堆场', x, z, w + .15, d + .15, stacked ? 5.4 : 2.7, () => {
            for (let tier = 0; tier < (stacked ? 2 : 1); tier++) {
                const y = .0 + tier * 2.72;
                cargo.box('#304d5a', [x, y + .10, z], [w + .12, .20, d + .12]);
                cargo.box(paint, [x, y + 1.4, z], [w, 2.6, d]);
                cargo.box(paint, [x, y + 2.73, z], [w - .2, .10, d - .15]);
                for (let rib = -5; rib <= 5; rib++) {
                    if (alongZ) cargo.box('#ffffff', [x, y + 2.78, z + rib * .54], [w - .22, .018, .04]);
                    else cargo.box(paint, [x + rib * .54, y + 1.45, z + d / 2 + .04], [.075, 2.35, .08]);
                }
                for (const sx of [-1, 1]) for (const sz of [-1, 1]) cargo.box('#b9ccca',
                    [x + sx * (w / 2 - .05), y + 1.4, z + sz * (d / 2 - .05)], [.11, 2.6, .11]);
                // Broad roof code bars read clearly at the normal gameplay zoom.
                cargo.box('#d8dfcb', [x - w * .22, y + 2.80, z], [alongZ ? .15 : .9, .025, alongZ ? 1.2 : .19]);
            }
        });
    }
    const colors = ['#347d9a', '#d0a74b', '#bb6650', '#438e95'];
    for (let i = 0; i < 5; i++) {
        const p = harborAnchor(track, 6 + i * 14.5, -16);
        container(p.x, p.z, colors[i % 4], i === 1 || i === 3);
    }
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
        container(85 + col * 6.2, -29 + row * 11, colors[(col + row) % 4], (col + row) % 3 === 0, true);
    }
    for (let col = 0; col < 5; col++) container(12 + col * 10, -51, colors[(col + 1) % 4], col % 2 === 0);
    for (let col = 0; col < 3; col++) container(-52 - col * 9, 50, colors[(col + 2) % 4]);
    for (let col = 0; col < 3; col++) container(-7 + col * 10, 15, colors[col], col === 2);

    function warehouse(x: number, z: number, width: number, depth: number, paint: string, name: string): void {
        footprint(name, x, z, width + 1, depth + 1, 5.2, () => {
            buildings.box('#4e6873', [x, .06, z], [width + .8, .4, depth + .8]);
            buildings.box('#d3d7c5', [x, 2.2, z], [width, 4.3, depth]);
            buildings.box(paint, [x, 4.43, z], [width + .65, .28, depth + .65]);
            buildings.box('#496b7a', [x, 4.65, z], [width * .70, .20, depth * .26]);
            for (let dx = -width / 2 + 2; dx < width / 2; dx += 4.6) {
                buildings.box('#28444e', [x + dx, 1.65, z + depth / 2 + .025], [2.8, 2.9, .08]);
                buildings.box('#5695aa', [x + dx, 2.9, z + depth / 2 + .09], [2.4, .32, .025]);
                buildings.box(paint, [x + dx, 3.4, z + depth / 2 + .35], [3.4, .18, .85]);
                rect(marks, x + dx, z + depth / 2 + 2, 2.6, .09, -.10, '#dfc47b');
            }
            for (const side of [-1, 1]) buildings.box(paint, [x + side * (width / 2 - .3), 2.2, z + depth / 2 + .08], [.2, 4.3, .2]);
        });
    }
    warehouse(34, 7, 19, 8, '#447f94', '港口物流仓库');
    warehouse(8, -55, 21, 8, '#c08c4d', '北岸货运仓库');
    warehouse(-57, -7, 10, 15, '#3f8b96', '西码头服务仓库');

    function boat(x: number, z: number, length: number, paint: string): void {
        const w = length * .27;
        footprint('游艇及作业船', x, z, w + .6, length, 2.3, () => {
            const hull: HarborPoint[] = [[x - w / 2, .24, z + length / 2], [x + w / 2, .24, z + length / 2],
                [x + w / 2, .24, z - length * .26], [x, .24, z - length / 2], [x - w / 2, .24, z - length * .26]];
            top(marina, hull, '#e4e4d1');
            for (let i = 0; i < hull.length; i++) {
                const a = hull[i], b = hull[(i + 1) % hull.length];
                marina.polygon([b, a, [x + (a[0] - x) * .77, -.20, z + (a[2] - z) * .91],
                    [x + (b[0] - x) * .77, -.20, z + (b[2] - z) * .91]], paint);
            }
            marina.box(paint, [x, .32, z + length * .05], [w * .84, .20, length * .59]);
            marina.box('#e6e4ce', [x, .93, z + length * .03], [w * .62, 1.1, length * .35]);
            marina.box('#37667c', [x, 1.52, z + length * .03], [w * .70, .12, length * .36]);
            marina.box('#5797a5', [x, 1.13, z - length * .15], [w * .55, .36, .025]);
        });
    }
    boat(-30, -3.0, 6.5, '#d1a04c'); boat(-39, 3, 7.5, '#b76651'); boat(-33, 6, 5.5, '#459cb6');

    // The working quay extends into the sea, with cranes lifting away from the circuit.
    docks.box('#6f9096', [115, -.38, 3], [25, .85, 54]);
    docks.box('#a4b7b1', [115, .07, 3], [25.5, .14, 54.4]);
    for (const z of [-18, 22]) footprint('黄色港口吊机', 106, z, 7.5, 6.5, 13, () => {
        for (const dx of [-2.5, 2.5]) for (const dz of [-2.2, 2.2]) {
            cranes.box('#415966', [106 + dx, .5, z + dz], [1.1, 1.1, 1.1]);
            cranes.box('#d8ae48', [106 + dx, 5.4, z + dz], [.55, 10, .55]);
        }
        cranes.box('#e8be58', [106, 10.6, z], [7.3, .65, 6.3]);
        cranes.box('#ecc961', [115, 11.35, z], [24, .75, .70]);
        cranes.box('#315567', [105, 9.8, z - 1.8], [3.4, 2.2, 2.7]);
        cranes.box('#6bc4cd', [105, 10.1, z - 3.17], [2.5, .85, .04]);
        cranes.box('#3a5862', [121, 7.5, z], [.08, 7.5, .08]);
        cranes.box('#ddb24c', [121, 3.7, z], [3.5, .48, 1.8]);
        for (let i = 0; i < 7; i++) cranes.box(i % 2 ? '#344f58' : '#e9c263', [103 + i, 10.98, z + 3.15], [.65, .20, .06]);
    });
    footprint('货柜运输船', 138, 2, 15, 49, 6.0, () => {
        const hull: HarborPoint[] = [[130.5, -.05, 25], [145.5, -.05, 25], [145.5, -.05, -18], [138, -.05, -24], [130.5, -.05, -18]];
        top(cranes, hull, '#244c62'); cranes.box('#c2cfc7', [138, .18, 2], [13, .5, 38]);
        for (let i = 0; i < hull.length; i++) {
            const a = hull[i], b = hull[(i + 1) % hull.length];
            cranes.polygon([b, a, [a[0], -.85, a[2]], [b[0], -.85, b[2]]], '#315a6f');
        }
        for (let i = 0; i < 5; i++) for (const x of [134.7, 141.3]) cranes.box(colors[i % 4], [x, 1.7, -13 + i * 6], [5.3, 2.7, 4.6]);
        cranes.box('#dcdcc8', [138, 2.1, 19], [9, 4.2, 7]); cranes.box('#41788e', [138, 4.35, 19], [10, .3, 7.5]);
        cranes.box('#d4a04d', [138, 5.2, 19], [1.8, 1.7, 1.8]);
    });

    footprint('临海灯塔', -92, -48, 6.5, 6.5, 10, () => {
        marina.disc('#587785', [-92, .15, -48], 6.2, .5);
        for (let tier = 0; tier < 5; tier++) marina.disc(tier % 2 ? '#bd6750' : '#e0dfc6', [-92, .75 + tier * 1.5, -48], 3.8 - tier * .25, 1.5);
        marina.disc('#344e63', [-92, 8.12, -48], 4.5, .20); marina.disc('#76c5cd', [-92, 8.73, -48], 2.65, 1.02);
        marina.disc('#d9ac50', [-92, 9.43, -48], 3.8, .35);
    });
    // Individual support feet stay outside the racing surface; the banner has six metres of clearance.
    for (const side of [-1, 1]) {
        const p = harborAnchor(track, -2.8, side * (track.halfWidth + 2.1));
        footprint('起终点门架立柱', p.x, p.z, 1.05, 1.05, 6.8, () => {
            buildings.box('#3c6578', [p.x, 3.25, p.z], [.82, 6.5, .82]);
            buildings.box('#d5b35a', [p.x, .4, p.z], [1.1, .8, 1.1]);
        });
    }
    const finish = track.at(-2.8), normal = { x: -finish.tz, z: finish.tx }, span = track.halfWidth + 2.7;
    const a = [finish.x - normal.x * span, 6.1, finish.z - normal.z * span] as HarborPoint;
    const b = [finish.x + normal.x * span, 6.1, finish.z + normal.z * span] as HarborPoint;
    buildings.polygon([a, b, [b[0], 6.52, b[2]], [a[0], 6.52, a[2]]], '#23647e');
    buildings.polygon([b, a, [a[0], 6.52, a[2]], [b[0], 6.52, b[2]]], '#348eab');
    const roof = [[-3.03, -span], [-3.03, span], [-2.63, span], [-2.63, -span]].map(([d, l]) => {
        const p = harborAnchor(track, d, l); return [p.x, 6.53, p.z] as HarborPoint;
    });
    top(buildings, roof, '#3189a4');
    for (let i = 0; i < 20; i++) {
        const p = harborAnchor(track, -2.75, (i + .5) / 20 * span * 2 - span);
        buildings.box(i % 2 ? '#e7ead9' : '#274655', [p.x, 6.32, p.z], [.30, .24, .30]);
    }

    function palm(x: number, z: number, height: number): void {
        footprint('港口棕榈花池', x, z, 4.2, 4.2, height, () => {
            park.box('#c2ccba', [x, .10, z], [3.6, .5, 3.6]); park.box('#77a769', [x, .38, z], [3.3, .08, 3.3]);
            park.box('#aa8456', [x, height / 2, z], [.38, height, .38]);
            for (let leaf = 0; leaf < 7; leaf++) {
                const a = leaf * Math.PI * 2 / 7, dx = Math.cos(a), dz = Math.sin(a), px = -dz * .44, pz = dx * .44;
                park.polygon([[x, height, z], [x + dx * 1.4 + px, height + .2, z + dz * 1.4 + pz],
                    [x + dx * 2.6, height - .7, z + dz * 2.6], [x + dx * 1.4 - px, height + .2, z + dz * 1.4 - pz]], leaf % 2 ? '#5d9f61' : '#76b168');
            }
        });
    }
    for (const [x, z, h] of [[-87, 39, 5.4], [-64, 57, 5], [-42, 57, 5.8], [49, 55, 5.2], [68, 49, 5.4],
        [-99, -19, 5.6], [-61, -53, 5], [-29, -60, 5.3], [-50, 17, 5.1], [10, -1, 5.0]]) palm(x, z, h);
    // White directional arrows are painted on all approaches, never over a hazard surface.
    for (const d of [18, 60, 108, 149, 183, 211, 256, 283, 321, 348]) {
        const point = (along: number, lateral: number): HarborPoint => { const p = harborAnchor(track, along, lateral); return [p.x, .035, p.z]; };
        marks.polygon([point(d - 1.5, -.12), point(d - 1.5, .12), point(d + .5, .12), point(d + .5, -.12)], '#c6dad6');
        marks.polygon([point(d, -.8), point(d, .8), point(d + 1.35, 0)], '#d5e1d6');
    }
    return layers;
}
