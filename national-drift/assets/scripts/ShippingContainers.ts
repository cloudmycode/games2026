import { ModelGeometry } from './VehicleModels';
import { courseRules } from './CourseRules';

const glyphs: Record<string, string> = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
    '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
    '6': '111100111101111', '7': '111001010010010', '8': '111101111101111',
    '9': '111101111001111', N: '101111111111101', D: '110101101101110',
    L: '100100100100111', U: '101101101101111', C: '111100100100111',
    A: '010101111101101', R: '110101110101101', G: '111100101101111',
    O: '111101101101111', K: '101101110101101', M: '101111111101101', T: '111010010010010',
    S: '111100111001111', P: '110101110100100', X: '101101010101101',
    ' ': '000000000000000', '-': '000000111000000',
};

/** ISO-sized steel cargo boxes, with baked corrugation, door hardware and stencil marks. */
export function shippingContainer(g: ModelGeometry, x: number, z: number, paint: string,
    serial: number, long = false, quarterTurn = 0, floor = -.10): void {
    const length = long ? 12.19 : 6.06, width = 2.44;
    // Harbor terrain is scaled in X/Z by its course parent. Match its real-world proportions in Y.
    const height = 2.59 * courseRules.harbor.scale, half = length / 2, side = width / 2, top = floor + height;
    const a = quarterTurn * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const point = (px: number, py: number, pz: number): [number, number, number] => [x + px * c + pz * s, py, z - px * s + pz * c];
    const box = (color: string, px: number, py: number, pz: number, sx: number, sy: number, sz: number): void => {
        g.box(color, point(px, py, pz), quarterTurn % 2 ? [sz, sy, sx] : [sx, sy, sz]);
    };
    const face = (vertices: [number, number, number][], color: string): void => {
        g.polygon(vertices.map(p => point(...p)), color);
    };
    const mix = (color: string, target: number, weight: number): string => '#' + [1, 3, 5]
        .map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - weight) + target * weight).toString(16).padStart(2, '0')).join('');
    const edge = mix(paint, 30, .26), rib = mix(paint, 218, .12), roof = mix(paint, 210, .18);
    const steel = '#a2aba6', steelDark = '#5e706e', seal = '#304a4a', ivory = '#e4debb';
    box(edge, 0, floor + height / 2, 0, length, height, width);
    // Long side sheets sit inside the structural rails. Raised ribs catch the same light as the cars.
    for (const sign of [-1, 1]) {
        box(paint, 0, floor + height / 2, sign * (side + .018), length - .24, height - .30, .045);
        const count = long ? 51 : 25, step = (length - .48) / count;
        for (let i = 0; i <= count; i++) {
            const px = -half + .24 + i * step;
            box(rib, px, floor + height / 2, sign * (side + .062), .055, height - .42, .055);
        }
        box(edge, 0, floor + .10, sign * side, length, .20, .15);
        box(rib, 0, top - .08, sign * side, length, .16, .16);
        // Small paint wear follows the bottom rail, rather than bleaching the entire roof.
        for (let i = 0; i < (long ? 9 : 5); i++) {
            const px = -half + .4 + i * (length - .8) / (long ? 9 : 5);
            const h = .07 + .10 * ((i + serial) % 3);
            box('#8b6c4f', px, floor + .18 + h / 2, sign * (side + .101), .055, h, .015);
        }
    }
    // Colored sheet-metal roof, narrow transverse ribs, perimeter welds and cast corner fittings.
    box(roof, 0, top + .012, 0, length - .23, .06, width - .25);
    const roofRibs = long ? 44 : 22;
    for (let i = 0; i <= roofRibs; i++) box(rib, -half + .28 + i * (length - .56) / roofRibs,
        top + .057, 0, .065, .045, width - .38);
    for (const end of [-1, 1]) {
        box(edge, end * (half - .055), floor + height / 2, 0, .15, height, width);
        for (const sign of [-1, 1]) {
            box(rib, end * (half - .045), floor + height / 2, sign * (side - .045), .16, height, .16);
            for (const y of [floor + .09, top - .08]) {
                box(steelDark, end * (half + .012), y, sign * (side - .035), .23, .20, .20);
                box('#354f50', end * (half + .135), y, sign * (side - .035), .015, .075, .09);
            }
        }
    }
    // Closed double doors on the positive-X end, complete with seals, four locking rods and hinges.
    box(seal, half + .048, floor + height / 2, 0, .03, height - .20, width - .22);
    for (const sign of [-1, 1]) {
        const center = sign * .575;
        box(paint, half + .075, floor + height / 2, center, .045, height - .32, 1.09);
        for (let i = 0; i < 4; i++) box(rib, half + .111, floor + height / 2, center - .38 + i * .25,
            .045, height - .52, .045);
        for (const rod of [sign * .27, sign * .82]) {
            box(steelDark, half + .155, floor + height / 2, rod, .075, height - .35, .067);
            box(steel, half + .198, floor + height / 2, rod - .014, .025, height - .35, .025);
            for (const fraction of [.12, .38, .67, .88]) box(edge, half + .19, floor + height * fraction,
                rod, .07, .12, .16);
            box(steel, half + .23, floor + 1.28, rod + sign * .12, .065, .065, .30);
            box(steelDark, half + .23, floor + 1.19, rod + sign * .24, .08, .23, .08);
        }
        for (const fraction of [.16, .49, .82]) {
            box(steelDark, half + .14, floor + height * fraction, sign * 1.08, .12, .17, .21);
            box(steel, half + .22, floor + height * fraction, sign * 1.08, .07, .22, .07);
        }
    }
    function stencil(text: string, u: number, y: number, fixed: number, cell: number, plane: 'side' | 'door', color = ivory): void {
        for (let index = 0; index < text.length; index++) {
            const glyph = glyphs[text[index]] || glyphs[' '];
            for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
                if (glyph[row * 3 + col] !== '1') continue;
                const left = u + (index * 4 + col) * cell, bottom = y - (row + 1) * cell, size = cell * .83;
                if (plane === 'side') face([[left, bottom, fixed], [left + size, bottom, fixed],
                    [left + size, bottom + size, fixed], [left, bottom + size, fixed]], color);
                else face([[fixed, bottom, -left], [fixed, bottom, -left - size],
                    [fixed, bottom + size, -left - size], [fixed, bottom + size, -left]], color);
            }
        }
    }
    // The visible long side has a subdued shipping mark; the doors carry a unique equipment number.
    stencil('ND CARGO', -half + .45, top - .65, side + .102, .075, 'side');
    const number = String(106120 + serial * 137).padStart(6, '0');
    stencil('NDLU ' + number, -.92, top - .39, half + .245, .039, 'door');
    stencil(long ? '42G1' : '22G1', -.92, top - .73, half + .246, .032, 'door');
    stencil('MAX 30480 KG', -.93, top - 1.10, half + .247, .026, 'door');
    // Small safety labels and a dark center seal finish the door silhouette at gameplay scale.
    box('#c9b85f', half + .24, floor + .53, -.56, .018, .37, .29);
    box('#303f3b', half + .255, floor + .53, -.56, .018, .14, .045);
    box('#303f3b', half + .255, floor + .40, -.56, .018, .035, .045);
    box(seal, half + .13, floor + height / 2, 0, .025, height - .26, .035);
}
