import { Node } from 'cc';
import { EffectMesh } from './EffectMesh';
import { SupplyItem } from './SupplyPickups';
/** Soft additive shells; the road stays visible through both the beam and its edge glow. */
export class SupplyBeams {
    private readonly mesh: EffectMesh;
    constructor(parent: Node) { this.mesh = new EffectMesh(parent, 'Transparent Supply Columns', 4096, 16384, '#ffffff', true); }
    update(items: readonly SupplyItem[], camera: Node): void {
        const m = this.mesh, view = camera.forward, length = Math.hypot(view.x, view.z) || 1, right = camera.right, up = camera.up;
        m.begin();
        for (const item of items.slice(0, 8)) {
            const color = item.kind === 'medical' ? [.40, .84, .95] : item.kind === 'nitro' ? [.28, .62, 1] : [1, .77, .43];
            const appear = Math.min(1, item.age / .42), pulse = .94 + .06 * Math.sin(item.age * 2.4);
            const profile = [[.06, .51, .14], [.25, .52, .10], [1.5, .54, .045], [2.65, .55, 0]];
            const rows: number[][] = [];
            for (const [y, r, opacity] of profile) {
                const row: number[] = [];
                for (let i = 0; i <= 32; i++) {
                    const a = i * Math.PI / 16, nx = Math.cos(a), nz = Math.sin(a);
                    const edge = .14 + .86 * Math.pow(1 - Math.abs((nx * view.x + nz * view.z) / length), 2);
                    row.push(m.vertex(item.x + nx * r * 1.3, y * 1.3, item.z + nz * r * 1.3, opacity * edge * appear * pulse, color));
                }
                rows.push(row);
            }
            for (let j = 1; j < rows.length; j++) for (let i = 0; i < 32; i++) {
                m.triangle(rows[j - 1][i], rows[j][i], rows[j][i + 1]); m.triangle(rows[j - 1][i], rows[j][i + 1], rows[j - 1][i + 1]);
            }
            const rings: number[][] = [];
            for (const [radius, opacity] of [[.40, 0], [.52, .13], [.67, 0]]) {
                const ring: number[] = [];
                for (let i = 0; i <= 32; i++) { const a = i * Math.PI / 16; ring.push(m.vertex(item.x + Math.cos(a) * radius * 1.3, .055, item.z + Math.sin(a) * radius * 1.3, opacity * appear, color)); }
                rings.push(ring);
            }
            for (let j = 1; j < rings.length; j++) for (let i = 0; i < 32; i++) {
                m.triangle(rings[j - 1][i], rings[j - 1][i + 1], rings[j][i + 1]); m.triangle(rings[j - 1][i], rings[j][i + 1], rings[j][i]);
            }
            for (let i = 0; i < 3; i++) {
                const t = (item.age * .22 + i * .31) % 1, a = i * 2.399 + item.id * 1.71, x = item.x + Math.cos(a) * .598, z = item.z + Math.sin(a) * .598, y = .18 + t * 2.86;
                const vertices: number[] = [], size = .0715;
                for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vertices.push(m.vertex(x + right.x * sx * size + up.x * sy * size, y + right.y * sx * size + up.y * sy * size, z + right.z * sx * size + up.z * sy * size, Math.sin(t * Math.PI) * .38 * appear, color));
                m.triangle(vertices[0], vertices[1], vertices[2]); m.triangle(vertices[0], vertices[2], vertices[3]);
            }
        }
        m.flush();
    }
    destroy(): void { this.mesh.destroy(); }
}
