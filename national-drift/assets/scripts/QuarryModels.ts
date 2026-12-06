import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';

const yellow = '#d8a43c', light = '#e7ba57', edge = '#a47c35';
const dark = '#354449', rubber = '#303b3c', steel = '#899a98', glass = '#5e9dab';

/** A tracked hydraulic excavator. Its boom, stick, pins, rams and bucket are actual geometry. */
export function quarryExcavator(g: SceneryGeometry): void {
    for (const side of [-1, 1]) {
        const x = side * 1.38;
        g.bevelBox(rubber, [x, .57, -.1], [.78, 1.03, 4.4], .19);
        for (let i = 0; i < 16; i++) {
            const z = -2.17 + i * .275;
            for (const y of [.08, 1.07]) g.box('#69706b', [x, y, z], [.88, .09, .19]);
            g.box('#4a5553', [x + side * .42, .58, z], [.06, .64, .10]);
        }
        for (const z of [-1.70, 1.50]) {
            g.cylinder('#596660', [x + side * .45, .56, z], .47, .13, 'x');
            g.cylinder('#b5b49b', [x + side * .53, .56, z], .18, .035, 'x');
        }
        for (let i = 0; i < 4; i++) g.cylinder('#747c72', [x + side * .46, .40, -1.02 + i * .63], .24, .12, 'x', 10);
    }
    g.box(dark, [0, .90, -.1], [2.6, .46, 3.1]);
    g.cylinder('#5c6b65', [0, 1.22, -.05], 1.14, .27);
    g.bevelBox(yellow, [.12, 1.80, -.95], [2.55, 1.04, 2.3], .17);
    g.bevelBox(light, [.10, 2.35, -1.13], [2.54, .17, 1.94], .055);
    g.bevelBox(edge, [0, 1.68, -2.14], [2.65, .83, .27], .10);
    for (let i = 0; i < 11; i++) g.box('#6b694c', [.35 + i * .075, 2.46, -1.31], [.035, .018, 1.12]);
    g.box(dark, [.88, 2.59, -1.66], [.18, .65, .18]);
    g.box('#b8bba4', [.88, 2.94, -1.66], [.21, .08, .21]);
    // Glazing is inset behind contrasting pillars, with an overhanging roof and work lamps.
    g.bevelBox(dark, [-.82, 2.14, .65], [1.46, 1.86, 2.0], .10);
    g.box(glass, [-.83, 2.47, 1.68], [1.14, 1.12, .035]);
    g.box('#416b75', [-1.57, 2.45, .72], [.035, 1.12, 1.60]);
    g.box(glass, [-.06, 2.45, .78], [.035, 1.12, 1.44]);
    for (const x of [-1.52, -.12]) for (const z of [-.26, 1.65]) g.box(yellow, [x, 2.16, z], [.12, 1.92, .12]);
    g.bevelBox(light, [-.82, 3.12, .72], [1.66, .18, 2.25], .065);
    g.box(yellow, [-.83, 1.43, 1.72], [1.43, .32, .10]);
    g.box('#263a40', [-.83, 2.44, 1.71], [.06, 1.13, .04]);
    for (const x of [-1.33, -.33]) g.box('#f0e1ac', [x, 3.03, 1.88], [.22, .14, .09]);
    g.cylinder('#d18730', [-.93, 3.39, -.03], .12, .28, 'y', 8);
    g.box('#42514c', [-1.65, 1.04, .85], [.52, .12, .8]);
    // Small angled glass reflections, wipers, access rails and panel hardware.
    g.face(([[-1.37,2.96,1.709],[-.33,2.96,1.709],[-.33,2.76,1.709],[-1.37,2.46,1.709]] as SceneryPoint[]).reverse(), '#8db9bd');
    g.face(([[-1.597,2.96,-.01],[-1.597,2.96,.38],[-1.597,2.06,1.28],[-1.597,2.06,.88]] as SceneryPoint[]).reverse(), '#79a4ac');
    g.beam([-.90,2.02,1.72],[-.52,2.55,1.72],.026,.026,'#334a4f');
    g.bevelBox('#d7c082',[-1.63,1.58,.99],[.10,.09,.33],.025);
    g.beam([-1.66,1.3,1.45],[-1.66,2.05,1.45],.05,.05,steel);
    g.beam([-1.66,2.05,1.45],[-1.66,2.05,1.12],.05,.05,steel);
    g.box(dark,[-1.69,2.62,1.13],[.14,.30,.25]);
    g.bevelBox('#f5df9a',[-.9,3.02,1.83],[.48,.13,.1],.025);
    g.stencil('EX-02',[1.414,2.09,-.35],.060,'side');
    g.stencil('Q-02',[-1.22,2.02,-2.287],.065,'back');
    g.stencil('Q-02',[-1.164,2.12,-1.90],.068,'left');
    for (const x of [-1.02,1.02]) {
        g.cylinder('#dac78d',[x,1.50,-2.29],.042,.02,'z',6);
        g.cylinder('#dac78d',[x,2.02,-2.29],.042,.02,'z',6);
    }
    // The arm points toward the dig; broad yellow cheeks frame the hydraulic linkage.
    const shoulder: SceneryPoint = [.42, 1.88, 1.1], elbow: SceneryPoint = [.42, 4.72, 3.15];
    const wrist: SceneryPoint = [.42, 2.75, 5.44], bucket: SceneryPoint = [.42, .49, 6.10];
    g.beam(shoulder, elbow, .48, .62, yellow);
    g.beam(elbow, wrist, .40, .48, light);
    g.beam(wrist, bucket, .30, .36, yellow);
    for (const p of [shoulder, elbow, wrist]) {
        g.cylinder(edge, p, .29, .70, 'x');
        g.cylinder(steel, [p[0] + .37, p[1], p[2]], .13, .05, 'x');
    }
    g.beam([.62, 2.03, 1.58], [.62, 3.71, 2.65], .17, .17, dark);
    g.beam([.62, 3.71, 2.65], [.62, 4.47, 3.05], .09, .09, '#c5c8b7');
    g.beam([.43, 4.83, 3.48], [.43, 3.82, 4.65], .14, .14, dark);
    g.beam([.43, 3.82, 4.65], [.43, 3.16, 5.17], .07, .07, '#c5c8b7');
    for (const x of [.08,.19]) {
        g.beam([x,2.15,1.2],[x,4.45,2.97],.035,.035,'#384847');
        g.beam([x,4.45,2.97],[x,4.69,3.31],.035,.035,'#384847');
        g.beam([x,4.69,3.31],[x,2.95,5.29],.035,.035,'#384847');
    }
    const profile: [number, number][] = [[.13, 5.84], [.22, 6.67], [.72, 6.78], [1.16, 6.14], [.85, 5.72]];
    for (const x of [-.38, 1.22]) {
        const face = profile.map(([y, z]): SceneryPoint => [x, y, z]);
        g.face(x < 0 ? face : [...face].reverse(), '#9b7f46');
    }
    for (let i = 0; i < profile.length; i++) {
        if (i === 2) continue;
        const [y, z] = profile[i], [yy, zz] = profile[(i + 1) % profile.length];
        g.face([[-.38, y, z], [1.22, y, z], [1.22, yy, zz], [-.38, yy, zz]], '#b5914c');
    }
    g.face([[-.34, .18, 5.84], [-.34, .27, 6.67], [1.18, .27, 6.67], [1.18, .18, 5.84]], '#796c4e');
    for (let i = 0; i < 5; i++) g.box('#bbc0aa', [-.25 + i * .33, .22, 6.80], [.15, .13, .38]);
}

export function quarryTruck(g: SceneryGeometry): void {
    g.box(dark, [0, .90, -.05], [2.8, .50, 6.8]);
    for (const x of [-1.54, 1.54]) for (const z of [-2.45, -.68, 2.28]) {
        g.cylinder(rubber, [x, .81, z], .77, .55, 'x', 14);
        g.cylinder(steel, [x + Math.sign(x) * .29, .81, z], .39, .045, 'x');
        g.cylinder('#505f5b', [x + Math.sign(x) * .32, .81, z], .15, .05, 'x', 8);
        for (let i = 0; i < 10; i++) {
            const a = i * Math.PI / 5;
            g.box('#626e67', [x + Math.sign(x) * .325, .81 + Math.cos(a) * .56, z + Math.sin(a) * .56], [.025, .09, .08]);
        }
    }
    g.bevelBox(yellow, [0, 1.99, 2.23], [2.70, 2.12, 2.0], .16);
    g.box(dark, [0, 2.42, 3.25], [2.36, .91, .045]);
    g.box(glass, [0, 2.44, 3.28], [2.15, .74, .025]);
    g.box('#354c4f', [0, 2.43, 3.30], [.07, .82, .025]);
    for (const x of [-1.37, 1.37]) {
        g.box('#588692', [x, 2.42, 2.33], [.025, .74, 1.52]);
        g.box(dark, [x * 1.21, 2.5, 3.02], [.22, .43, .14]);
        g.beam([x, 2.47, 2.91], [x * 1.21, 2.50, 3.02], .055, .055, steel);
        g.box('#66756b', [x * 1.05, 1.18, 2.72], [.39, .12, .68]);
    }
    g.bevelBox(light, [0, 3.13, 2.21], [2.9, .17, 2.2], .06);
    g.box('#b18d42', [0, 1.54, 3.34], [2.76, .64, .17]);
    for (let i = 0; i < 6; i++) g.box(dark, [-.53 + i * .21, 1.54, 3.44], [.09, .38, .025]);
    for (const x of [-1.03, 1.03]) g.box('#f1dfad', [x, 1.65, 3.45], [.43, .27, .05]);
    g.box(dark, [0, 1.05, 3.48], [3.0, .23, .25]);
    g.cylinder('#d28d35', [.70, 3.35, 2.0], .10, .25, 'y', 8);
    g.face(([[-1.02,2.77,3.298],[.95,2.77,3.298],[.36,2.47,3.298],[-1.02,2.58,3.298]] as SceneryPoint[]).reverse(),'#9ec3c1');
    for (const x of [-.72,.72])g.beam([x,2.10,3.32],[x+.20,2.43,3.32],.025,.025,dark);
    g.stencil('02',[-.27,1.23,3.618],.061,'front');
    for (const side of [-1,1]) {
        g.bevelBox(edge,[side*1.48,1.62,2.25],[.28,.27,1.72],.08);
        g.beam([side*1.62,1.3,1.7],[side*1.62,2.12,1.7],.05,.05,steel);
    }
    // Open bed, ribbed sidewalls, protective headboard and a visible load of crushed stone.
    g.box('#696e5c', [0, 1.56, -1.28], [2.85, .21, 4.60]);
    for (const side of [-1, 1]) {
        g.box(yellow, [side * 1.43, 2.18, -1.32], [.17, 1.22, 4.7]);
        for (let i = 0; i < 7; i++) g.box(light, [side * 1.54, 2.19, -3.38 + i * .68], [.10, 1.26, .09]);
        g.box(light, [side * 1.43, 2.84, -1.32], [.22, .15, 4.83]);
    }
    for (const z of [-3.65, 1.03]) g.box(yellow, [0, 2.15, z], [2.95, 1.22, .18]);
    g.box(light, [0, 3.03, .92], [3.08, .15, .64]);
    g.stencil('Q-17',[1.603,2.43,-.36],.071,'side');
    g.stencil('Q-17',[-1.603,2.43,-2.65],.071,'left');
    for (let i = 0; i < 12; i++) {
        const x = Math.sin(i * 7.2) * .92, z = -2.9 + (i % 4) * 1.05;
        g.boulder(x, 2.14 + .18 * (i % 3), z, .58, .46, .61, ['#a7a28b', '#8a9185', '#b7ae92'][i % 3], i);
    }
}

export function quarryCrusher(g: SceneryGeometry): void {
    // Raised feed hopper and service deck.
    for (const x of [-1.35, 1.35]) for (const z of [-1.3, 1.3]) g.box('#6d7c73', [x, 1.55, z], [.23, 3.2, .23]);
    g.box('#7b8b7b', [0, 2.55, 0], [4.0, .23, 3.9]);
    const upper: SceneryPoint[] = [[-1.6, 4.2, -1.45], [-1.6, 4.2, 1.45], [1.6, 4.2, 1.45], [1.6, 4.2, -1.45]];
    const lower: SceneryPoint[] = [[-.60, 2.65, -.50], [-.60, 2.65, .50], [.60, 2.65, .50], [.60, 2.65, -.50]];
    for (let i = 0; i < 4; i++) g.face([lower[i], lower[(i + 1) % 4], upper[(i + 1) % 4], upper[i]], yellow);
    const rim = upper.map(([x, y, z]): SceneryPoint => [x * .92, y - .04, z * .92]);
    const floor = upper.map(([x, , z]): SceneryPoint => [x * .46, 3.03, z * .46]);
    for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        g.face([upper[i], upper[j], rim[j], rim[i]], light);
        g.face([floor[i], rim[i], rim[j], floor[j]], '#a58c4c');
    }
    g.face(floor, '#5e6857');
    for (let i = 0; i < 6; i++) g.boulder(Math.sin(i * 4) * .73, 3.38, Math.cos(i * 4) * .57, .53, .36, .47, '#b8b197', i);
    // Catwalk railing is low enough to read without hiding the hopper.
    for (const x of [-1.9, 1.9]) for (const z of [-1.8, 0, 1.8]) g.box(light, [x, 3.0, z], [.075, 1.0, .075]);
    for (const x of [-1.9, 1.9]) g.beam([x, 3.49, -1.8], [x, 3.49, 1.8], .075, .075, light);
    for (let i = 0; i < 9; i++) g.box('#a4aa91', [4.7 - i * .30, .23 + i * .28, 1.0], [.37, .11, 1.06]);
    for (const z of [.44,1.56]) {
        g.beam([4.9,.1,z],[2.18,2.42,z],.10,.10,'#65766c');
        g.beam([4.8,1.18,z],[2.1,3.58,z],.06,.06,light);
        for (const i of [0,3,6,8]) g.box(light,[4.7-i*.30,.73+i*.28,z],[.06,.94,.06]);
    }
    for (const z of [-1.3,1.3]) {
        g.beam([-1.34,.25,z],[1.34,2.43,z],.085,.085,'#66796d');
        g.beam([1.34,.25,z],[-1.34,2.43,z],.085,.085,'#66796d');
    }
    for(let i=0;i<17;i++)g.box('#a1ab91',[-1.8+i*.225,2.679,1.61],[.055,.017,.38]);
    g.bevelBox('#567c79',[1.8,1.53,-.22],[.65,.85,.75],.08);
    g.cylinder('#687d71',[1.73,1.55,-.72],.30,.38,'z',12);
    g.bevelBox('#8b9b89',[1.85,3.04,-1.62],[.13,.62,.41],.035);
    g.stencil('P-02',[-1.16,3.55,1.452],.064,'front');
    // Conveyor belt, rollers, side channels and support trestles.
    const start: SceneryPoint = [-.45, 1.30, 0], end: SceneryPoint = [-11.6, 2.05, 0];
    g.beam(start, end, 1.25, .18, dark);
    for (const z of [-.76, .76]) g.beam([start[0], start[1], z], [end[0], end[1], z], .12, .18, yellow);
    for (let i = 0; i < 12; i++) {
        const x = -1.1 - i * .88, y = 1.34 + (-x - .45) * .067;
        g.cylinder('#708379', [x, y - .12, 0], .13, 1.66, 'z', 8);
        if (i % 3 === 0) {
            for (const z of [-.65, .65]) g.beam([x - .28, 0, z * 1.4], [x, y - .20, z], .14, .14, '#708379');
            g.beam([x - .28, .25, -.9], [x - .28, y - .27, .65], .075, .075, '#65786f');
        }
    }
    for (let i = 0; i < 7; i++) {
        const x = -1.5 - i * 1.35;
        g.boulder(x, 1.5 + (-x - .45) * .067, Math.sin(i * 4) * .26, .24, .16, .21, '#aba995', i);
    }
    // Dust collector / silo with a ladder, top collar and four feet.
    g.cylinder('#c4ba94', [4.0, 2.80, -2.8], 1.12, 4.3, 'y', 16);
    for (const y of [1.30, 3.15, 4.86]) g.cylinder('#86958a', [4, y, -2.8], 1.18, .13, 'y', 16);
    g.cylinder('#9eaa96', [4, 5.07, -2.8], .68, .3, 'y', 12);
    for (const x of [3.23, 4.77]) for (const z of [-3.57, -2.03]) g.box('#7a897b', [x, .40, z], [.18, .9, .18]);
    for (const x of [3.74, 4.26]) g.box('#6b7a70', [x, 2.8, -1.62], [.055, 4.3, .055]);
    for (let i = 0; i < 14; i++) g.box('#a7b09b', [4, .85 + i * .30, -1.60], [.56, .055, .055]);
    for (let i=0;i<12;i++) {
        const a=i*Math.PI/6;
        g.box('#c7c8ae',[4+Math.cos(a)*1.04,4.94,-2.8+Math.sin(a)*1.04],[.06,.55,.06]);
    }
    g.cylinder('#a6b09c',[4,5.20,-2.8],1.08,.045,'y',24);
}

export function quarryCabin(g: SceneryGeometry): void {
    for (const x of [-2.4, 2.4]) for (const z of [-1.25, 1.25]) g.box('#677469', [x, .18, z], [.45, .36, .45]);
    g.bevelBox('#bcbba2', [0, 1.55, 0], [5.5, 2.7, 3.0], .11);
    for (const y of [.42, 2.62]) g.box('#90745a', [0, y, 1.52], [5.6, .15, .07]);
    g.bevelBox('#e0cf9e', [0, 2.97, 0], [5.9, .24, 3.4], .065);
    for (let i = 0; i < 19; i++) g.box('#c9bd97', [-2.65 + i * .29, 3.11, 0], [.07, .045, 3.18]);
    for (const x of [-1.63, 1.44]) {
        g.box('#5a756f', [x, 1.80, 1.55], [1.45, 1.27, .08]);
        g.box(glass, [x, 1.82, 1.60], [1.23, 1.07, .035]);
        g.box('#c3c3a5', [x, 1.82, 1.63], [.06, 1.1, .03]);
    }
    g.box('#6f7e70', [-.08, 1.42, 1.59], [1.04, 2.0, .1]);
    g.box('#a1b0a0', [.27, 1.48, 1.66], [.09, .08, .06]);
    g.box('#a99570', [-.08, .30, 1.92], [1.44, .22, .80]);
    g.cylinder('#a8a99a', [-1.75, 3.47, -.8], .18, .90, 'y', 8);
    for(const x of [-1.63,1.44]) {
        g.face(([[x-.58,2.32,1.625],[x+.56,2.32,1.625],[x+.56,2.06,1.625],[x-.58,1.77,1.625]] as SceneryPoint[]).reverse(),'#9fc5bf');
        g.box('#827c61',[x,1.18,1.66],[1.52,.09,.24]);
    }
    g.bevelBox('#6b7b6c',[0,2.63,1.62],[2.13,.32,.09],.025);
    g.stencil('QUARRY 02',[-.92,2.73,1.677],.050,'front');
    for(let i=0;i<14;i++)g.box('#a7ab91',[-2.49+i*.38,1.55,1.532],[.022,2.03,.012]);
    g.bevelBox('#7f8c79',[2.79,1.1,-.45],[.44,.83,1.00],.065);
    for(let i=0;i<7;i++)g.box('#647469',[3.02,.85+i*.09,-.45],[.015,.028,.79]);
}

export function quarryPump(g: SceneryGeometry): void {
    for(const z of [-.64,.64])g.bevelBox('#65776c',[0,.1,z],[3.1,.17,.18],.035);
    g.bevelBox('#627e78',[-.42,.62,0],[1.55,1.02,1.15],.15);
    g.cylinder('#9baf9c',[.72,.60,0],.46,.72,'x',14);
    g.cylinder('#788c80',[1.13,.60,0],.26,.18,'x',12);
    g.bevelBox('#c7c3a1',[-.70,1.21,0],[.91,.20,.84],.06);
    for(let i=0;i<9;i++)g.box('#344f4b',[-.99+i*.15,.79,.589],[.065,.41,.018]);
    g.stencil('P-02',[-1.0,1.08,.608],.047,'front');
    g.cylinder('#617a71',[-.79,1.55,-.30],.09,.48,'y',10);
    const pipe:SceneryPoint[]=[[1.2,.6,0],[1.8,.6,0],[2.0,.12,.4],[2.9,-.65,.9],[4.7,-1.5,1.5],[6.9,-2.5,2.0]];
    for(let i=1;i<pipe.length;i++)g.beam(pipe[i-1],pipe[i],.16,.16,'#718f85');
    g.cylinder('#b2bda4',[1.48,.6,0],.16,.17,'x',12);
    g.cylinder('#344f4b',[7.0,-2.48,2.0],.28,.46,'y',12);
}
