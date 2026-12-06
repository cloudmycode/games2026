import { Material, Mesh, MeshRenderer, Node } from 'cc';
import { ModelGeometry } from './VehicleModels';
import { SupplyKind } from './SupplyPickups';
type P = [number, number, number];

/** Shared, shaded solid meshes; each pickup is one model draw instead of flat icon planes. */
export class SupplyModels {
    private readonly material = new Material();
    private readonly meshes = new Map<SupplyKind, Mesh>();
    constructor() { this.material.initialize({ effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true } }); }
    apply(node: Node, kind: SupplyKind): void {
        let mesh = this.meshes.get(kind);
        if (!mesh) { mesh = kind === 'medical' ? this.medical() : kind === 'nitro' ? this.nitro() : this.magazine(); this.meshes.set(kind, mesh); }
        const renderer = node.addComponent(MeshRenderer); renderer.mesh = mesh; renderer.setSharedMaterial(this.material, 0);
    }
    destroy(): void { for (const mesh of this.meshes.values()) mesh.destroy(); this.material.destroy(); }

    private nitro(): Mesh {
        const m = new ModelGeometry();
        m.revolve([[0, .05], [.20, .05], [.30, .16], [.33, .30], [.33, 1.34], [.27, 1.46], [.12, 1.51]], '#398fd1');
        for (const y of [.30, 1.28]) m.disc('#bedbe6', [0, y, 0], .69, .07);
        m.disc('#d8e7eb', [0, 1.58, 0], .27, .17);
        m.box('#1e4e78', [0, 1.70, 0], [.40, .09, .09]);
        for (const side of [-1, 1]) {
            const z = side * .336;
            const face: P[] = [[.09, 1.18, z], [-.19, .79, z], [-.02, .79, z], [-.10, .45, z], [.20, .91, z], [.02, .91, z]];
            m.polygon(side > 0 ? face : face.slice().reverse(), '#fff0ac');
        }
        return m.mesh();
    }

    private medical(): Mesh {
        const m = new ModelGeometry();
        const extrude = (points: [number, number][], color: string): void => {
            let area = 0; points.forEach((p,i)=>{const q=points[(i+1)%points.length];area+=p[0]*q[1]-q[0]*p[1];});
            const p = area < 0 ? points.slice().reverse() : points;
            const front = p.map(([x,y]): P => [x,y,.09]), back = p.map(([x,y]): P => [x,y,-.09]);
            m.polygon(front,color);m.polygon(back.slice().reverse(),'#a7b7c0');
            for(let i=0;i<p.length;i++){const j=(i+1)%p.length;m.polygon([front[i],back[i],back[j],front[j]],'#8c9fae');}
        };
        m.loft([[-.075,.105,.45,1.75],[-.045,.145,.43,1.77],[.045,.145,.43,1.77],[.075,.105,.45,1.75]],'#cbd8df',.9);
        for(const z of [-.078,.078])m.box('#91a5b2',[0,1.10,z],[.10,.88,.014]);
        extrude([[-.17,1.55],[-.30,1.79],[-.20,1.97],[.20,1.97],[.30,1.79],[.17,1.55]],'#d5e1e7');
        for(const side of [-1,1])extrude([[-.16,1.70],[-.35,1.85],[-.41,2.03],[-.34,2.21],[-.20,2.28],[-.14,2.04],[-.14,1.96]].map(([x,y])=>[x*side,y] as [number,number]),'#d9e5eb');
        const ring=(i:number,r:number,z:number):P=>{const a=i*Math.PI*2/12;return [Math.cos(a)*r,.31+Math.sin(a)*r,z];};
        for(let i=0;i<12;i++){
            const j=(i+1)%12;
            for(const z of [-.10,.10]){const face=[ring(i,.32,z),ring(j,.32,z),ring(j,.18,z),ring(i,.18,z)];m.polygon(z>0?face:face.slice().reverse(),'#d5e0e5');}
            m.polygon([ring(i,.32,-.10),ring(j,.32,-.10),ring(j,.32,.10),ring(i,.32,.10)],'#91a5b0');
            m.polygon([ring(i,.18,-.10),ring(i,.18,.10),ring(j,.18,.10),ring(j,.18,-.10)],'#6d8593');
        }
        return m.mesh();
    }

    private magazine(): Mesh {
        const m = new ModelGeometry();
        const center = (t: number): number => -.36 * (1 - t) * (1 - t);
        const rings: P[][] = [];
        for (let i = 0; i <= 9; i++) {
            const t = i / 9, y = .08 + t * 1.37, x = center(t), w = .34 - .045 * t, d = .205;
            rings.push([[-w * .78, y, -d], [w * .78, y, -d], [w, y, -d * .72], [w, y, d * .72],
                [w * .78, y, d], [-w * .78, y, d], [-w, y, d * .72], [-w, y, -d * .72]].map(p => [p[0] + x, p[1], p[2]] as P));
        }
        m.polygon(rings[0], '#151e28');
        for (let i = 1; i < rings.length; i++) for (let j = 0; j < 8; j++) {
            const next = (j + 1) % 8;
            m.polygon([rings[i - 1][j], rings[i][j], rings[i][next], rings[i - 1][next]], j === 1 || j === 5 ? '#71808d' : '#3f4e5b');
        }
        m.polygon(rings[rings.length - 1].slice().reverse(), '#a9b4b8');
        m.box('#1b2936', [center(0), .065, 0], [.79, .13, .49]);
        m.box('#7e909a', [center(0), .132, -.25], [.66, .033, .015]);
        // Pressed-steel channels follow the curved body on both sides.
        for (let i = 1; i < 9; i++) {
            const t = i / 9;
            for (const side of [-1, 1]) for (const offset of [-.17, 0, .17]) {
                m.box('#202d39', [center(t) + offset, .08 + t * 1.37, side * .210], [.055, .13, .013]);
                m.box('#87949d', [center(t) + offset + .025, .08 + t * 1.37, side * .220], [.013, .13, .012]);
            }
        }
        m.box('#182532', [0, 1.425, 0], [.67, .10, .47]);
        for (const x of [-.125, .125]) {
            m.disc('#d8a74f', [x, 1.52, 0], .17, .25);
            m.disc('#edcf7f', [x, 1.65, 0], .15, .035);
            m.disc('#b88343', [x, 1.70, 0], .105, .075);
        }
        return m.mesh();
    }
}
