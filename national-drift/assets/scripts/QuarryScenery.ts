import { ModelGeometry } from './VehicleModels';
import { HarborTrack } from './HarborTrack';
import { courseRules } from './CourseRules';
import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';
import { quarryCabin, quarryCrusher, quarryExcavator, quarryPump, quarryTruck } from './QuarryModels';

type Layer = { name: string; geometry: ModelGeometry };

/** A red sandstone quarry diorama; all scenery is baked once in unscaled course coordinates. */
export function quarryScenery(track: HarborTrack): Layer[] {
    const layers: Layer[] = [];
    const layer = (name: string): SceneryGeometry => {
        const geometry = new ModelGeometry(.60, .40); layers.push({ name, geometry }); return new SceneryGeometry(geometry);
    };
    const terrain = layer('Quarry terraced sandstone ground and excavation pit');
    const earth = layer('Quarry dust, wheel ruts and contact shadows');
    const contact = layer('Quarry soft contact shading');
    const grain = layer('Quarry fine sand, stone chips and erosion cracks');
    const sunShadows = Array.from({ length: 4 }, (_, i) => layer('Quarry equipment sun shadow ' + (i + 1)));
    const water = layer('Quarry turquoise groundwater and reflections');
    const cliffs = Array.from({ length: 4 }, (_, i) => layer('Quarry eroded red-rock terraces ' + (i + 1)));
    const rubble = layer('Quarry broken stone and graded aggregate');
    const shrubs = layer('Quarry sage scrub, dry grasses and junipers');
    const plants = layer('Quarry sparse pines and weathered timber');
    const excavator = layer('Quarry hydraulic excavator with crawler tracks');
    const truck = layer('Quarry loaded six-wheel haul truck');
    const crusher = layer('Quarry crusher, conveyor and dust silo');
    const camp = layer('Quarry site office and equipment yard');
    const details = layer('Quarry safety barriers, signs and mine-pit railing');
    const scale = courseRules.quarry.scale;
    const pitX = -12, pitZ = -2, pitRX = 16.6, pitRZ = 10.5;
    let seed = 290219, shadowId = 0, cliffId = 0;
    const random = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const pick = (colors: readonly string[]): string => colors[Math.floor(random() * colors.length)];
    const clearance = (x: number, z: number): number => {
        const p = track.project(x * scale, z * scale);
        return (Math.hypot(x * scale - p.x, z * scale - p.z) - track.halfWidth) / scale;
    };
    const inPit = (x: number, z: number, r = 0): boolean => ((x - pitX) / (pitRX + 1.2 + r)) ** 2 + ((z - pitZ) / (pitRZ + .7 + r)) ** 2 < 1;
    const reserved = (x: number, z: number, r = 0): boolean =>
        ((x + 29) / (9 + r)) ** 2 + ((z - 13) / (6.7 + r)) ** 2 < 1
        || ((x - 28) / (6 + r)) ** 2 + ((z - 15) / (5 + r)) ** 2 < 1
        || ((x - 31) / (15 + r)) ** 2 + ((z + 5) / (8 + r)) ** 2 < 1
        || ((x + 40) / (6 + r)) ** 2 + ((z - 12) / (4 + r)) ** 2 < 1;
    const free = (x: number, z: number, r: number, margin = 1.9): boolean =>
        clearance(x, z) > r + margin && !inPit(x, z, r) && !reserved(x, z, r)
        && x > -81 + r && x < 72 - r && Math.abs(z) < 52 - r && onLand(x, z, r * 1.2, r * 1.2);

    const outer = terrain.ellipse(-7, 0, 88, 64, -.22, .2, 64);
    const pitContour = (rx: number, rz: number, y: number, inset = 0): SceneryPoint[] =>
        terrain.ellipse(pitX + inset * .40, pitZ - inset * .30, rx, rz, y, .65, 64).map((p, i) => {
            const a = i * Math.PI / 32, wobble = 1 + .045 * Math.sin(a * 2 + .3) + .035 * Math.cos(a * 4 + 1.3);
            return [pitX + (p[0] - pitX) * wobble, p[1], pitZ + (p[2] - pitZ) * wobble];
        });
    const pit = pitContour(pitRX, pitRZ, -.22);
    function insideLand(x: number, z: number): boolean {
        let inside = false;
        for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
            const a = outer[i], b = outer[j];
            if ((a[2] > z) !== (b[2] > z) && x < (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]) + a[0]) inside = !inside;
        }
        return inside;
    }
    function onLand(x: number, z: number, rx: number, rz: number): boolean {
        return terrain.ellipse(x, z, rx, rz, 0, 0, 12).every(p => insideLand(p[0], p[2]));
    }
    terrain.box('#795a48', [-7, -7, 0], [400, 1, 300]);
    // An actual hole in the ground reveals the terraced pit instead of painting water onto a plane.
    terrain.band(outer, pit, ['#bf9565']);
    const lowerEdge = terrain.ellipse(-7, 0, 88.5, 64.4, -2.1, .2, 64);
    const base = terrain.ellipse(-7, 0, 86.7, 63.5, -5.8, .2, 64);
    terrain.band(lowerEdge, outer, ['#a37050', '#ac7956', '#9d6a4e']);
    terrain.band(base, lowerEdge, ['#805b48', '#8d624c', '#996c50']);
    const shelf1 = pitContour(15.0, 9.45, -1.24, .20), bench1 = pitContour(13.5, 8.45, -1.24, .25);
    const shelf2 = pitContour(12.9, 7.95, -2.72, .40), bench2 = pitContour(11.4, 6.96, -2.72, .45);
    const basin = pitContour(10.6, 6.18, -4.25, .55);
    terrain.band(pit, shelf1, ['#aa7857', '#b58059', '#b8835d', '#a97754']);
    terrain.band(shelf1, bench1, ['#c5a578']);
    terrain.band(bench1, shelf2, ['#ae8059', '#a67756', '#b4845e']);
    terrain.band(shelf2, bench2, ['#bc9c70']);
    terrain.band(bench2, basin, ['#98a28e']);
    // Narrow wet shelves and irregular shallows replace the conspicuous concentric color discs.
    const shallows = pitContour(10.3, 5.96, -4.17, .58), deep = pitContour(8.6, 4.88, -4.17, .65);
    water.band(basin.map(p => [p[0], -4.17, p[2]]), shallows, ['#8ebda3']);
    water.band(shallows, deep, ['#68b4ad']);
    const poolCenter: SceneryPoint = [pitX + .4, -4.17, pitZ - .5];
    for (let i = 0; i < deep.length; i++) water.face([poolCenter, deep[(i + 1) % deep.length], deep[i]], '#489fa5');
    for (let i = 0; i < 20; i++) {
        const x = pitX - 7 + random() * 14, z = pitZ - 3 + random() * 6;
        const points = Array.from({length:7}, (_, j): SceneryPoint => [x + j * .13, -4.13 + i * .0001,
            z + Math.sin(j * .36) * .10]);
        water.ribbon(points, .025 + random() * .025, i % 3 ? '#80c2b7' : '#a3d3c4');
    }
    // Ground marks remain outside the pit and below the road surface.
    for (let i = 0; i < 120; i++) {
        const x = -76 + random() * 140, z = -50 + random() * 100;
        const rx = 1 + random() * 3.3, rz = .7 + random() * 2;
        if (inPit(x, z, Math.max(rx, rz) + .4) || !onLand(x, z, rx * 1.1, rz * 1.1)) continue;
        earth.patch(x, z, rx, rz, -.207 + i * .000055,
            pick(['#c29a6b', '#bd9567', '#c39c6e', '#ba9365']), random() * 5, 18);
    }
    function shadow(x: number, z: number, rx: number, rz = rx * .72): void {
        const y = -.164 + shadowId++ * .000018;
        contact.softPatch(x+.38,z+.40,rx*1.3,rz*1.22,y,'#97794e','#bf9565');
    }
    function stone(x: number, z: number, r: number, h = r * .8): void {
        shadow(x, z, r);
        rubble.boulder(x, h * .38 - .10, z, r, h * .76, r * .82,
            pick(['#aaa38b', '#b6ab8d', '#9b9d8b', '#b9ac8e', '#a48c72']), random() * 6);
    }
    function scrub(x: number, z: number, r: number): void {
        shadow(x, z, r);
        const color = pick(['#7d8e60', '#8c9c65', '#9ca46a', '#718363']);
        for (let i = 0; i < 3; i++) shrubs.boulder(x + Math.sin(i * 2.1) * r * .35, r * .42, z + Math.cos(i * 2.1) * r * .26,
            r * .65, r * .57, r * .63, color, i, 9);
    }
    function pine(x: number, z: number, h: number): void {
        shadow(x, z, h * .31);
        plants.box('#886c4f', [x, .9, z], [.23, 2.1, .23]);
        for (let tier = 0; tier < 5; tier++) {
            const y = .7 + tier * h * .235, r = h * (.30 - tier * .052);
            for (let i = 0; i < 14; i++) {
                const a = i * Math.PI / 7 + tier*.15, b = (i + 1) * Math.PI / 7 + tier*.15;
                const ra=r*(i%2?.77:1),rb=r*(i%2?1:.77);
                plants.face([[x + Math.cos(b) * rb, y+(i%2?.06:.18), z + Math.sin(b) * rb],
                    [x + Math.cos(a) * ra, y+(i%2?.18:.06), z + Math.sin(a) * ra], [x+.07, y + h * .43, z-.06]],
                    ['#4d7253', '#5d7e57', '#6f8b5f', '#7f9766','#9aaa72'][tier]);
            }
        }
    }
    function mesa(x: number, z: number, rx: number, rz: number, h: number): void {
        const g = cliffs[cliffId++ % cliffs.length];
        shadow(x, z, rx * 1.08, rz);
        function crag(cx: number, cz: number, ax: number, az: number, hh: number, phase: number): void {
            const n = 11, tiltX = Math.sin(phase) * ax * .15, tiltZ = Math.cos(phase) * az * .12;
            const profile = [[-.12, 1.0], [.08, 1.03], [.30, .96], [.32, .95], [.57, .88],
                [.59, .88], [.80, .81], [.93, .69], [1, .60]];
            const rings = profile.map(([y, f]) => Array.from({length:n}, (_, i): SceneryPoint => {
                const a = i * Math.PI * 2 / n, cut = 1 + .12 * Math.sin(i * 2.7 + phase) + .06 * Math.cos(i * 4.8 - phase);
                const chip = y > .6 ? 1 + .065 * Math.sin(i * 5 + phase * 2) : 1;
                return [cx + Math.cos(a) * ax * f * cut * chip + tiltX * Math.max(0,y),
                    y < 0 ? -.12 : y * hh + (y > .8 && y<1 ? Math.sin(i * 2.8 + phase) * hh * .018 : 0),
                    cz + Math.sin(a) * az * f * cut * chip + tiltZ * Math.max(0,y)];
            }));
            const colors = ['#956b53', '#b07f5c', '#c69c70', '#af805e', '#bb946d', '#c5a37b', '#caa67d', '#d0b28a'];
            for (let row = 1; row < rings.length; row++) for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                g.face([rings[row-1][i], rings[row][i], rings[row][j], rings[row-1][j]], colors[row-1]);
            }
            const cap: SceneryPoint = [cx + tiltX, hh, cz + tiltZ];
            for (let i = 0; i < n; i++) g.face([cap, rings[8][(i+1)%n], rings[8][i]], '#cfb38c');
            for(let i=0;i<22;i++) {
                const a=i*2.4+phase,r=.09+(i%7)*.045;
                g.patch(cx+tiltX+Math.cos(a)*ax*r,cz+tiltZ+Math.sin(a)*az*r,
                    ax*.015,az*.013,hh+.006,['#d3ba94','#c3a982','#d6bd96'][i%3],i,5);
            }
            const joint:SceneryPoint[]=Array.from({length:5},(_,i)=>[cx+tiltX+(i-2)*ax*.14,hh+.009,
                cz+tiltZ+Math.sin(i*1.2+phase)*az*.12]);
            g.ribbon(joint,.022,'#bca47f');
            // Hairline joints follow the actual sloping rock face, with chipped lips and darker seams.
            for (let i = 0; i < n; i += 2) {
                const a = rings[1][i], b = rings[6][i];
                const lift = (p: SceneryPoint): SceneryPoint => [cx + (p[0]-cx)*1.003, p[1], cz+(p[2]-cz)*1.003];
                const p = lift(a), q = lift(b), next = rings[5][(i+1)%n];
                const r: SceneryPoint = [q[0]+(next[0]-q[0])*.025, q[1], q[2]+(next[2]-q[2])*.025];
                g.face([p,q,r], '#8d7058');
            }
        }
        crag(x-rx*.15,z-rz*.10,rx*.76,rz*.77,h*1.10,random()*6);
        crag(x+rx*.48,z+rz*.20,rx*.43,rz*.57,h*.62,random()*6);
        crag(x-rx*.53,z+rz*.30,rx*.36,rz*.43,h*.49,random()*6);
        if (rx > 7) crag(x+rx*.17,z-rz*.50,rx*.42,rz*.39,h*.81,random()*6);
        for (let i=0;i<7;i++) {
            const a=random()*6.28, r=.65+random()*.25, px=x+Math.cos(a)*rx*r, pz=z+Math.sin(a)*rz*r;
            if(free(px,pz,.9))stone(px,pz,.4+random()*.8);
        }
    }
    // High rocks frame the outside bends; smaller shelves sit between the interior work areas.
    const walls: Array<[number, number, number, number, number]> = [
        [-47, 36, 8.2, 6.2, 6.8], [-24, 43, 9.0, 5.5, 7.4], [1, 47, 9.5, 6.0, 8.0],
        [30, 44, 8.0, 5.5, 7.0], [57, 33, 7.4, 6.2, 7.6], [69, 8, 6.0, 8.6, 7.2],
        [68, -18, 6.6, 8.0, 8.1], [52, -37, 7.2, 6.3, 7.5], [24, -43, 9.2, 5.7, 7.0],
        [-1, -40, 8.1, 5.3, 6.8], [-31, -33, 6.2, 5.0, 5.2], [-55, -40, 7.5, 5.8, 6.5],
        [-76, -22, 5.3, 7.0, 7.0], [-76, 3, 5.2, 7.8, 7.7], [-65, 27, 7.0, 5.3, 6.9],
        [-45, -5, 6.0, 5.0, 4.9], [9, -12, 5.8, 4.1, 4.1], [3, 12, 4.6, 3.7, 3.5],
    ];
    for (const [x, z, rx, rz, h] of walls) {
        // Check all perimeter points, including road segments on the opposite side of a bend.
        const safe = terrain.ellipse(x, z, rx * 1.19, rz * 1.19, 0, 0, 12)
            .every(p => clearance(p[0], p[2]) > 2.8 && !inPit(p[0], p[2], .6)
                && !reserved(p[0], p[2], .5) && insideLand(p[0], p[2]));
        if (safe) mesa(x, z, rx, rz, h);
    }
    // Paired verges along the entire loop prevent long empty stretches at driving zoom.
    for (let d = 0; d < track.length / scale; d += 6.4) {
        const p = track.at(d * scale);
        for (const side of [-1, 1]) {
            const lateral = side * (track.halfWidth / scale + 3.2 + random() * 3.5);
            const x = p.x / scale - p.tz * lateral, z = p.z / scale + p.tx * lateral;
            const r = .55 + random() * .75;
            if (!free(x, z, r, 1.2)) continue;
            if (random() < .57) stone(x, z, r); else scrub(x, z, r * .85);
            if (random() < .30 && free(x + 1.1, z - .8, .6)) stone(x + 1.1, z - .8, .5);
        }
    }
    for (let i = 0; i < 160; i++) {
        const x = -76 + random() * 144, z = -48 + random() * 96;
        if (!free(x, z, 1.1)) continue;
        if (i % 5 === 0) pine(x, z, 3.2 + random() * 1.3);
        else if (i % 2 === 0) scrub(x, z, .65 + random() * .55);
        else stone(x, z, .35 + random() * .70);
    }
    // Fine gravel and dry grass are restrained so the driving surface remains legible.
    for (let i = 0; i < 450; i++) {
        const x = -74 + random() * 141, z = -47 + random() * 94;
        if (!free(x, z, .2, .8)) continue;
        if (i % 3) {
            shrubs.patch(x, z, .10 + random() * .16, .08 + random() * .10, -.10 + i * .00002,
                pick(['#d9bc85', '#ac9b79', '#a49174']), i, 6);
        } else {
            for (const dx of [-.22, 0, .22]) shrubs.face([[x + dx - .03, -.12, z], [x + dx + .03, -.12, z],
                [x + dx * 1.8, .38 + random() * .3, z + .13]], '#b4a36b');
        }
    }
    // Low contrast mineral grains and branched erosion lines resolve in close views, without noisy road pixels.
    for(let i=0;i<2300;i++) {
        const x=-77+random()*147,z=-50+random()*100;
        if(clearance(x,z)<.7||inPit(x,z,.25)||!onLand(x,z,.3,.3))continue;
        const r=.025+random()*.095;
        grain.patch(x,z,r*1.4,r,-.126+i*.000002,pick(['#d2b284','#c9a77b','#b69b74','#c5a77f']),i,5);
    }
    for(let i=0;i<95;i++) {
        const x=-74+random()*140,z=-48+random()*96;
        const points=Array.from({length:5},(_,j):SceneryPoint=>[x+j*.45+Math.sin(j*2+i)*.15,-.123+i*.000002,z+j*.13+Math.cos(j*2+i)*.23]);
        if(!points.every(p=>clearance(p[0],p[2])>2&&!inPit(p[0],p[2],1)&&insideLand(p[0],p[2])))continue;
        grain.ribbon(points,.022,'#ac906b');
        grain.ribbon([points[2],[points[2][0]+.3,points[2][1],points[2][2]-.4],
            [points[2][0]+.6,points[2][1],points[2][2]-.55]],.018,'#ac906b');
    }
    for(let cluster=0;cluster<12;cluster++) {
        const origin=Math.floor(random()*64);
        for(let i=0;i<3;i++) {
            const index=(origin+i)%64,a=shelf1[index],b=bench1[index],t=.2+random()*.63;
            const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;
            rubble.boulder(x,-1.18,z,.13+random()*.22,.13+random()*.18,.15+random()*.25,
                pick(['#c3b18c','#aea587','#d0bd92']),i,7);
        }
    }
    for(let cluster=0;cluster<7;cluster++) {
        const p=basin[(cluster*9+3)%64];
        rubble.boulder(p[0],-4.18,p[2],.18+random()*.24,.25,.23,'#8eaa97',cluster,7);
        if(cluster%2===0)for(let j=0;j<4;j++) {
            const x=p[0]+(random()-.5)*.3,z=p[2]+(random()-.5)*.3;
            shrubs.face([[x-.035,-4.12,z],[x+.035,-4.12,z],[x+.12,-3.6-random()*.23,z-.08]],'#859d6e');
        }
    }
    // A few stone piles show the graded output around the crusher without filling the lane.
    for (const [x, z, r] of [[19, -5, 2.9], [24, -10, 2.3], [36, -12, 2.2], [-29, 4, 1.6]]) {
        shadow(x, z, r);
        for (let i = 0; i < 10; i++) {
            const a = i * 2.4, radius = r * (i < 7 ? .65 : .22);
            rubble.boulder(x + Math.cos(a) * radius, .6 + (i < 7 ? 0 : .8), z + Math.sin(a) * radius * .75,
                r * .46, r * .40, r * .39, ['#aba48b', '#bdb296', '#999b89'][i % 3], i);
        }
    }

    // Recognizable equipment at each landmark. Props use the same baked lighting as the vehicles.
    earth.patch(-29, 13, 8.0, 5.8, -.14, '#b28a5e', 1);
    earth.patch(31, -5, 13.5, 7.5, -.135, '#b38d64', 2);
    const access: SceneryPoint[] = Array.from({length:18},(_,i)=>{
        const t=i/17;return [-40+11*t,-.132,15.5+Math.sin(t*Math.PI)*1.15];
    });
    earth.ribbon(access,2.2,'#c3a071');
    for(const offset of [-.65,.65]) earth.ribbon(access.map(p=>[p[0],-.119,p[2]+offset]),.14,'#ad8d64');
    for (const z of [10.8, 13.5]) {
        earth.box('#9f805b', [-29, -.105, z], [10.7, .02, .35]);
        for (let i = 0; i < 30; i++) earth.box('#b5966a', [-34.2 + i * .36, -.087, z], [.13, .014, .42]);
    }
    shadow(-29, 13, 4.0, 3.2); shadow(28, 15, 3.8, 3.0); shadow(32, -5, 6.0, 3.5);
    const cast = (index:number)=>(points:SceneryPoint[]):void=>{
        if(points.every(p=>p[1]<.2))return;
        const projected=points.map((p):SceneryPoint=>[p[0]+Math.max(0,p[1])*.25,-.102,p[2]+Math.max(0,p[1])*.18]);
        let area=0;for(let i=0;i<projected.length;i++){const a=projected[i],b=projected[(i+1)%projected.length];area+=a[0]*b[2]-b[0]*a[2];}
        if(Math.abs(area)<.00001)return;
        sunShadows[index].face(area>0?[...projected].reverse():projected,'#9d8059');
    };
    quarryExcavator(new SceneryGeometry(excavator.geometry, [-29, 0, 13], 2.05, scale,cast(0)));
    quarryTruck(new SceneryGeometry(truck.geometry, [28, 0, 15], -.5, scale,cast(1)));
    quarryCrusher(new SceneryGeometry(crusher.geometry, [32, 0, -5], -.10, scale,cast(2)));
    quarryCabin(new SceneryGeometry(camp.geometry, [-40, 0, 12], -.1, scale,cast(3)));
    quarryPump(new SceneryGeometry(camp.geometry,[-29.4,0,-8.4],.13,scale,cast(3)));
    // A work light, control post and stacked cut blocks ground the small industrial yard.
    const pole=new SceneryGeometry(details.geometry,[39,0,-11],.18,scale,cast(2));
    pole.bevelBox('#b9ac86',[0,.12,0],[.85,.24,.85],.10);
    pole.cylinder('#819485',[0,2.90,0],.11,5.6,'y',10);
    pole.beam([-1.3,5.6,0],[1.3,5.6,0],.11,.11,'#7e9183');
    for(const x of [-1.03,1.03]) {
        pole.bevelBox('#647e76',[x,5.44,.13],[.75,.47,.24],.055);
        pole.box('#ead9a5',[x,5.43,.265],[.60,.29,.025]);
    }
    for(let row=0;row<2;row++)for(let col=0;col<3;col++) {
        const block=new SceneryGeometry(rubble.geometry,[8+col*1.4,-.08+row*.65,12.5],.12);
        block.bevelBox(row?'#bcaa86':'#ad9e7e',[0,.32,0],[1.27,.62,1.0],.09);
    }
    // Mine-pit railing has intentional gaps for access; an exposed staircase reaches the first bench.
    for (let i = 0; i < 32; i++) {
        if (i >= 13 && i <= 16 || i >= 27 && i <= 29) continue;
        const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16;
        const p: SceneryPoint = [pitX + Math.cos(a) * (pitRX + .42), -.12, pitZ + Math.sin(a) * (pitRZ + .42)];
        const q: SceneryPoint = [pitX + Math.cos(b) * (pitRX + .42), -.12, pitZ + Math.sin(b) * (pitRZ + .42)];
        details.box('#807253', [p[0], .44, p[2]], [.10, 1.12, .10]);
        details.box('#e7c979', [p[0], 1.04, p[2]], [.15, .14, .15]);
        for (const y of [.49, .88]) details.beam([p[0], y, p[2]], [q[0], y, q[2]], .065, .065, '#aaa583');
    }
    for (let i = 0; i < 7; i++) details.box('#b6b391', [-26.4 + i * .23, -.26 - i * .16, -1.4], [.38, .11, 1.02]);
    // Low safety blocks, barrel ribs, spare tyres and timber pallets around the office.
    for (const [x, z] of [[-44, 15], [-40, 16.0], [-35, 18], [23, 20], [33, 19], [43, 2]]) {
        if (clearance(x, z) < 1.8 || inPit(x, z, 1)) continue;
        details.box('#a89c79', [x, .34, z], [2.1, 1.0, .58]);
        for (let j = 0; j < 5; j++) details.box(j % 2 ? '#586057' : '#e2ba5f', [x - .86 + j * .43, .69, z + .303], [.40, .28, .025]);
    }
    for (let i = 0; i < 5; i++) {
        const x = -44 + (i % 3) * 1.0, z = 8 + Math.floor(i / 3) * 1.1;
        camp.cylinder(i % 2 ? '#8d6b4b' : '#648279', [x, .48, z], .39, 1.15, 'y', 12);
        for (const y of [.08, .51, .95]) camp.cylinder('#a6a48a', [x, y, z], .405, .065, 'y', 12);
    }
    for (let i = 0; i < 4; i++) {
        camp.box('#ad8e5e', [-36 + i * .36, .09, 10], [.26, .16, 1.5]);
        camp.box('#846e51', [-35.5, -.03, 9.4 + i * .37], [1.5, .13, .21]);
    }
    return layers;
}
