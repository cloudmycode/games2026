import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';

const wood = '#a58154', pale = '#c3a16b', steel = '#607e7a', glass = '#659aa8';

export function mountainTimingHut(g: SceneryGeometry): void {
    g.bevelBox('#93a397',[0,.20,0],[6.4,.50,3.9],.14);
    g.bevelBox('#b4aa89',[0,1.60,0],[5.7,2.48,3.30],.10);
    for(let i=0;i<17;i++) g.box('#aa976e',[-2.64+i*.33,1.65,1.67],[.035,2.10,.025]);
    for(const x of [-2.62,2.62])for(const z of [-1.51,1.51])g.bevelBox('#806d4f',[x,1.64,z],[.18,2.62,.18],.035);
    for(const x of [-1.72,1.43]) {
        g.bevelBox('#587674',[x,1.72,1.71],[1.38,1.28,.10],.055);
        g.box(glass,[x,1.73,1.775],[1.13,1.04,.025]);
        g.face(([[x-.52,2.21,1.796],[x+.52,2.21,1.796],[x+.52,1.96,1.796],[x-.52,1.66,1.796]] as SceneryPoint[]).reverse(),'#a5ccc9');
        g.box('#c4ba92',[x,1.72,1.81],[.055,1.1,.03]);
        g.bevelBox('#a19b7d',[x,1.08,1.82],[1.51,.10,.24],.025);
    }
    g.bevelBox('#6d7d68',[-.10,1.45,1.75],[1.06,2.03,.12],.055);
    g.box('#b6c1a5',[.26,1.42,1.84],[.07,.08,.06]);
    g.bevelBox('#b4a17c',[-.10,.40,2.02],[1.55,.22,.74],.065);
    // A pitched standing-seam roof with overhangs, ridge flashing and a stone chimney.
    for(const side of [-1,1]) {
        const a:SceneryPoint=[-3.2,3.70,0],b:SceneryPoint=[3.2,3.70,0];
        const c:SceneryPoint=[3.2,2.81,side*2.05],d:SceneryPoint=[-3.2,2.81,side*2.05];
        g.face(side>0?[a,d,c,b]:[a,b,c,d],side>0?'#54766d':'#66867a');
        for(let i=0;i<21;i++)g.beam([-3.12+i*.31,3.72,0],[-3.12+i*.31,2.84,side*2.06],.035,.035,'#8ca294');
        g.beam([-3.24,2.78,side*2.08],[3.24,2.78,side*2.08],.13,.13,'#6a8073');
    }
    for(const x of [-2.85,2.85]) {
        const pts:SceneryPoint[]=[[x,2.80,-1.65],[x,3.67,0],[x,2.80,1.65]];
        g.face(x<0?[...pts].reverse():pts,'#b29d73');
    }
    g.beam([-3.3,3.72,0],[3.3,3.72,0],.14,.14,'#8eaa99');
    g.bevelBox('#8e9d8d',[-1.9,3.49,-.65],[.67,1.36,.70],.08);
    g.bevelBox('#b3b8a0',[-1.9,4.2,-.65],[.85,.16,.86],.045);
    g.bevelBox('#506c65',[0,2.59,1.76],[2.62,.34,.10],.035);
    g.stencil('MT-03',[-.92,2.71,1.819],.075,'front');
    g.bevelBox('#6d8c80',[3.0,1.20,-.32],[.31,.78,1.0],.05);
    for(let i=0;i<6;i++)g.box('#4e6d64',[3.17,.95+i*.09,-.32],[.02,.025,.8]);
    g.beam([2.4,2.92,-1.4],[2.4,5.0,-1.4],.045,.045,'#98afa1');
    g.beam([1.85,4.71,-1.4],[2.95,4.71,-1.4],.035,.035,'#98afa1');
}

export function mountainLookout(g: SceneryGeometry): void {
    for(let i=0;i<35;i++)g.bevelBox(i%3?'#ad8a57':'#be9b65',[-4.25+i*.25,.08,0],[.23,.18,5.8],.025);
    for(const x of [-4.35,4.35])for(const z of [-2.8,2.8]) {
        g.bevelBox('#7a755a',[x,-.80,z],[.24,1.9,.24],.035);
        g.bevelBox('#b39b6b',[x,.62,z],[.18,1.2,.18],.025);
        g.bevelBox('#d0b581',[x,1.25,z],[.27,.12,.27],.025);
    }
    for(const z of [-2.78,2.78]) {
        for(const x of [-2.2,0,2.2])g.bevelBox('#a28a60',[x,.65,z],[.15,1.18,.15],.025);
        for(const y of [.53,1.07])g.beam([-4.35,y,z],[4.35,y,z],.10,.10,pale);
    }
    for(const x of [-4.35,4.35])for(const y of [.53,1.07])g.beam([x,y,-2.8],[x,y,2.8],.10,.10,pale);
    // Two slatted benches, a trail map and a viewing telescope.
    for(const x of [-2.35,2.1]) {
        for(const dx of [-.74,.74])for(const z of [-.80,-.2])g.box(steel,[x+dx,.34,z],[.09,.60,.09]);
        for(let i=0;i<4;i++)g.bevelBox(wood,[x,.66,-.78+i*.18],[1.95,.10,.15],.025);
        for(let i=0;i<3;i++)g.bevelBox(pale,[x,1.0+i*.14,-.95],[1.98,.10,.08],.022);
    }
    g.cylinder('#788d82',[0,.75,1.62],.12,1.3,'y',10);
    g.bevelBox('#97a89a',[0,1.44,1.62],[.55,.33,.90],.09);
    g.cylinder('#385856',[0,1.44,2.12],.16,.13,'z',12);
    g.bevelBox('#bfbc97',[-2.6,.95,2.45],[1.6,.65,.12],.055);
    g.bevelBox('#62847b',[-2.6,.98,2.53],[1.41,.47,.025],.02);
    g.stencil('03',[-3.12,1.13,2.55],.073,'front');
}

export function mountainBridge(g: SceneryGeometry, length: number, floor: number): void {
    // The local X axis follows the bridge; the driving surface is supplied by the road renderer.
    for(const side of [-1,1]) {
        const z=side*2.16;
        g.bevelBox('#62817c',[0,-.32,z],[length+.7,.40,.24],.06);
        g.bevelBox('#4a6a68',[0,-4.2,z],[length-.4,.25,.26],.055);
        const panels=Math.ceil(length/4.8),step=length/panels;
        for(let i=0;i<=panels;i++) {
            const x=-length/2+i*step;
            g.beam([x,-.38,z],[x,-4.12,z],.17,.17,steel);
            g.bevelBox('#819d91',[x,-.55,z+side*.025],[.42,.40,.07],.04);
            g.cylinder('#c0c8ae',[x,-.54,z+side*.08],.06,.045,'z',6);
            if(i<panels)g.beam([x,-(i%2?4.04:.48),z],[x+step,-(i%2?.48:4.04),z],.16,.16,'#78958b');
        }
    }
    for(let x=-length/2+1;x<length/2;x+=2.3) {
        g.beam([x,-.43,-2.3],[x,-.43,2.3],.15,.17,'#7e998d');
        if(Math.floor(x)%2)g.beam([x,-4.06,-2.1],[Math.min(length/2,x+2.3),-4.06,2.1],.09,.09,'#52736c');
    }
    for(const x of [-length*.32,length*.32]) {
        const h=-4.13-floor;
        g.bevelBox('#748b80',[x,floor+h/2,0],[.95,h,3.75],.15);
        g.bevelBox('#91a28d',[x,floor+.18,0],[2.15,.42,5.0],.12);
        g.beam([x-.45,-4.5,-1.7],[x-2.5,-1,-1.7],.22,.22,'#6d857a');
        g.beam([x+.45,-4.5,1.7],[x+2.5,-1,1.7],.22,.22,'#6d857a');
    }
    for(const side of [-1,1]) {
        // Keep the abutment below both the asphalt (y=0) and its shoulder (y=-.23).
        // Its former y=0 cap overlapped the road and fought for depth at both bridge ends.
        g.bevelBox('#9daa94',[side*(length/2+.25),-1.60,0],[2.05,2.40,5.4],.16);
        for(let j=0;j<3;j++)g.box('#7c8c7c',[side*(length/2+.25),-.7-j*.65,2.72],[1.8,.035,.02]);
    }
}

export function mountainChevron(g: SceneryGeometry, direction: number): void {
    for(const x of [-1.03,1.03])g.bevelBox('#7f9489',[x,1.04,0],[.11,2.08,.11],.02);
    g.bevelBox('#344e50',[0,2.16,0],[2.78,1.13,.15],.065);
    for(const side of [-1,1]) {
        g.box('#e8cb7a',[0,2.16,side*.083],[2.56,.92,.018]);
        for(const offset of [-.78,.05]) {
            const pts:SceneryPoint[]=[[offset,2.48,side*.098],[offset+.35*direction,2.16,side*.098],
                [offset,1.84,side*.098],[offset+.23*direction,1.84,side*.098],
                [offset+.58*direction,2.16,side*.098],[offset+.23*direction,2.48,side*.098]];
            g.face(pts,'#344e46');g.face([...pts].reverse(),'#344e46');
        }
    }
}
