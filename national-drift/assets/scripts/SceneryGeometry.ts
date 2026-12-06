import { ModelGeometry } from './VehicleModels';

export type SceneryPoint = [number, number, number];

/** Small baked primitives; transformed before shading so props share the world light direction. */
export class SceneryGeometry {
    constructor(readonly geometry: ModelGeometry, private readonly origin: SceneryPoint = [0, 0, 0],
        private readonly yaw = 0, private readonly verticalScale = 1,
        private readonly shadow?: (points: SceneryPoint[]) => void) {}

    private point([x, y, z]: SceneryPoint): SceneryPoint {
        const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
        return [this.origin[0] + x * c + z * s, this.origin[1] + y * this.verticalScale,
            this.origin[2] - x * s + z * c];
    }

    face(points: SceneryPoint[], color: string): void {
        const transformed = points.map(p => this.point(p));
        this.geometry.polygon(transformed, color); this.shadow?.(transformed);
    }

    bevelBox(color: string, [x, y, z]: SceneryPoint, [w, h, d]: SceneryPoint, bevel = .10): void {
        const b = Math.min(bevel, w * .22, h * .22, d * .22);
        const ring = (yy: number, inset: number): SceneryPoint[] => {
            const hx = w / 2 - inset, hz = d / 2 - inset, c = b * (inset ? .3 : 1);
            return [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c],
                [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]]
                .map(([xx, zz]): SceneryPoint => [x + xx, y + yy, z + zz]);
        };
        const rings = [ring(-h / 2, b), ring(-h / 2 + b, 0), ring(h / 2 - b, 0), ring(h / 2, b)];
        this.face(rings[0], color); this.face([...rings[3]].reverse(), color);
        for (let row = 1; row < 4; row++) for (let i = 0; i < 8; i++) {
            const j = (i + 1) % 8;
            this.face([rings[row - 1][i], rings[row][i], rings[row][j], rings[row - 1][j]], color);
        }
    }

    ribbon(points: SceneryPoint[], width: number, color: string): void {
        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[2] - a[2];
            const length = Math.hypot(dx, dz) || 1, nx = -dz / length * width / 2, nz = dx / length * width / 2;
            this.face([[a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz],
                [b[0] - nx, b[1], b[2] - nz], [a[0] - nx, a[1], a[2] - nz]], color);
        }
    }

    stencil(text: string, at: SceneryPoint, cell: number, plane: 'front' | 'side' | 'back' | 'left', color = '#e8ddb7'): void {
        const font: Record<string, string> = {
            '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111',
            '4':'101101111001001','5':'111100111001111','6':'111100111101111','7':'111001010010010',
            '8':'111101111101111','9':'111101111001111', A:'010101111101101', C:'111100100100111',
            E:'111100110100111', M:'101111111101101', N:'101111111111101', P:'110101110100100',
            Q:'111101101111001', R:'110101110101101', S:'111100111001111', T:'111010010010010',
            U:'101101101101111', Y:'101101010010010', X:'101101010101101', '-':'000000111000000', ' ':'000000000000000',
        };
        for (let k = 0; k < text.length; k++) for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
            if ((font[text[k]] || font[' '])[row * 3 + col] !== '1') continue;
            const u = (k * 4 + col) * cell, v = row * cell, size = cell * .84;
            const p = (du: number, dv: number): SceneryPoint => plane === 'front' || plane === 'back'
                ? [at[0] + (plane === 'front' ? 1 : -1) * (u + du), at[1] - v + dv, at[2]]
                : [at[0], at[1] - v + dv, at[2] + (plane === 'left' ? 1 : -1) * (u + du)];
            this.face([p(0, -size), p(size, -size), p(size, 0), p(0, 0)], color);
        }
    }

    box(color: string, [x, y, z]: SceneryPoint, [w, h, d]: SceneryPoint): void {
        const p: SceneryPoint[] = [
            [x - w / 2, y - h / 2, z - d / 2], [x + w / 2, y - h / 2, z - d / 2],
            [x + w / 2, y + h / 2, z - d / 2], [x - w / 2, y + h / 2, z - d / 2],
            [x - w / 2, y - h / 2, z + d / 2], [x + w / 2, y - h / 2, z + d / 2],
            [x + w / 2, y + h / 2, z + d / 2], [x - w / 2, y + h / 2, z + d / 2],
        ];
        for (const ids of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) {
            this.face(ids.map(i => p[i]), color);
        }
    }

    beam(a: SceneryPoint, b: SceneryPoint, width: number, depth: number, color: string): void {
        const delta = b.map((v, i) => v - a[i]), length = Math.hypot(...delta);
        const v = delta.map(n => n / length);
        let u = [-v[2], 0, v[0]];
        const ul = Math.hypot(...u);
        u = ul < .001 ? [1, 0, 0] : u.map(n => n / ul);
        const w = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]];
        const ring = (p: SceneryPoint): SceneryPoint[] => [[-1, -1], [-1, 1], [1, 1], [1, -1]]
            .map(([s, t]): SceneryPoint => p.map((n, i) => n + u[i] * s * width / 2 + w[i] * t * depth / 2) as SceneryPoint);
        const before = ring(a), after = ring(b);
        this.face(before, color); this.face([...after].reverse(), color);
        for (let i = 0; i < 4; i++) this.face([before[i], after[i], after[(i + 1) % 4], before[(i + 1) % 4]], color);
    }

    cylinder(color: string, center: SceneryPoint, radius: number, height: number,
        axis: 'x' | 'y' | 'z' = 'y', segments = 12): void {
        const ring = (t: number): SceneryPoint[] => Array.from({ length: segments }, (_, i): SceneryPoint => {
            const a = i * Math.PI * 2 / segments, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
            const p: SceneryPoint = axis === 'x' ? [t, c, s] : axis === 'z' ? [s, c, t] : [c, t, s];
            return p.map((n, j) => n + center[j]) as SceneryPoint;
        });
        const lower = ring(-height / 2), upper = ring(height / 2);
        // Ring winding is chosen so cylinders on all three axes have outward faces.
        const reverse = axis !== 'x';
        this.face(reverse ? lower : [...lower].reverse(), color);
        this.face(reverse ? [...upper].reverse() : upper, color);
        for (let i = 0; i < segments; i++) {
            const j = (i + 1) % segments, face = [lower[i], lower[j], upper[j], upper[i]];
            this.face(reverse ? [...face].reverse() : face, color);
        }
    }

    ellipse(x: number, z: number, rx: number, rz: number, y: number, phase = 0, n = 16): SceneryPoint[] {
        return Array.from({ length: n }, (_, i): SceneryPoint => {
            const a = i * Math.PI * 2 / n, r = 1 + .045 * Math.sin(a * 3 + phase) + .025 * Math.cos(a * 5 - phase);
            return [x + Math.cos(a) * rx * r, y, z + Math.sin(a) * rz * r];
        });
    }

    patch(x: number, z: number, rx: number, rz: number, y: number, color: string, phase = 0, n = 16): void {
        const ring = this.ellipse(x, z, rx, rz, y, phase, n);
        for (let i = 0; i < n; i++) this.face([[x, y, z], ring[(i + 1) % n], ring[i]], color);
    }

    softPatch(x:number,z:number,rx:number,rz:number,y:number,inner:string,outer:string):void {
        const ring=this.ellipse(x,z,rx,rz,y,0,20),center=this.point([x,y,z]);
        for(let i=0;i<ring.length;i++)this.geometry.gradientPolygon(
            [center,this.point(ring[(i+1)%ring.length]),this.point(ring[i])],[inner,outer,outer]);
    }

    band(outer: SceneryPoint[], inner: SceneryPoint[], colors: readonly string[]): void {
        for (let i = 0; i < outer.length; i++) {
            const j = (i + 1) % outer.length;
            this.face([outer[i], inner[i], inner[j], outer[j]], colors[i % colors.length]);
        }
    }

    boulder(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string, phase = 0, n = 7): void {
        const rings = [-.70, -.28, .45, .88].map((v, row) => {
            const r = Math.sqrt(1 - v * v);
            return Array.from({ length: n }, (_, i): SceneryPoint => {
                const a = i * Math.PI * 2 / n + phase, jitter = 1 + .12 * Math.sin(i * 5.3 + phase + row * .2);
                return [x + Math.cos(a) * rx * r * jitter, y + v * ry, z + Math.sin(a) * rz * r * jitter];
            });
        });
        for (let row = 1; row < rings.length; row++) {
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                this.face([rings[row - 1][i], rings[row][i], rings[row][j], rings[row - 1][j]], color);
            }
        }
        this.face([...rings[rings.length - 1]].reverse(), color);
    }
}
