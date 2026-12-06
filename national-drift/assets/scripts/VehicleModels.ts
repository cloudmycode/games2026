import { Color, gfx, Material, Mesh, MeshRenderer, Node, primitives, utils } from 'cc';
import { Vehicle, vehicles } from './VehicleCatalog';
import { Trophy } from './RaceProgression';
import { Loadout, WeaponFamily } from './PartsCatalog';
import { WeaponModels } from './WeaponModels';
import { Gear } from './EquipmentCatalog';
import { HomeMesh, HomeModels } from './WebHomeBridge';
import { ResultModels } from './WebResultsBridge';
import { SimpleRacerModels } from './SimpleRacerModels';
import { simpleCars } from './SimpleRacerData';
import { weaponRoofOffset } from './WeaponMounts';

type Point = [number, number, number];
type Profile = [z: number, halfWidth: number, bottom: number, top: number];

const cube = primitives.box();
const cylinder = primitives.cylinder(.5, .5, 1, { radialSegments: 28 });
const handle = primitives.torus(.35, .067, { radialSegments: 12, tubularSegments: 24 });
const trophyMetal = {
    1: { bowl: '#e7a733', shadow: '#ad6929' },
    2: { bowl: '#a8c3d9', shadow: '#6d8aa5' },
    4: { bowl: '#bb724e', shadow: '#884728' },
};

export class ModelGeometry {
    private readonly positions: number[] = [];
    private readonly colors: number[] = [];
    private readonly indices: number[] = [];

    constructor(private readonly ambient = .72, private readonly direct = .28) {}

    mesh(): Mesh {
        return utils.createMesh({ positions: this.positions, colors: this.colors, indices: this.indices },
            undefined, { calculateBounds: true });
    }

    box(color: string, at: Point, size: Point, tilt = 0): void {
        this.part(cube, color, at, size, tilt);
    }

    disc(color: string, at: Point, diameter: number, thickness: number, sideways = false, depth = diameter): void {
        this.part(cylinder, color, at, [diameter, thickness, depth], 0, sideways);
    }

    cupHandle(color: string, side: number): void {
        this.part(handle, color, [side * .87, .70, 0], [1, 1, 1.12], Math.PI / 2);
    }
    polygon(points: Point[], color: string): void { this.face(points, color); }
    gradientPolygon(points: Point[], colors: string[]): void { this.face(points, '#ffffff', colors); }

    revolve(profile: [radius: number, y: number][], color: string): void {
        const segments = 32;
        const rings = profile.map(([radius, y]) => Array.from({ length: segments }, (_, index): Point => {
            const angle = index * Math.PI * 2 / segments;
            return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
        }));
        for (let ring = 1; ring < rings.length; ring++) {
            const below = rings[ring - 1];
            const above = rings[ring];
            for (let index = 0; index < segments; index++) {
                const next = (index + 1) % segments;
                this.face([below[index], above[index], above[next], below[next]], color);
            }
        }
    }

    loft(sections: Profile[], color: string, shoulders = .84): void {
        const rings = sections.map(([z, w, bottom, top]) => {
            const h = top - bottom;
            const roof = shoulders * w;
            return [
                [-w * .83, bottom, z], [w * .83, bottom, z], [w, bottom + h * .2, z],
                [w, top - h * .28, z], [roof, top, z], [-roof, top, z],
                [-w, top - h * .28, z], [-w, bottom + h * .2, z],
            ] as Point[];
        });
        this.face(rings[0].slice().reverse(), color);
        for (let ring = 1; ring < rings.length; ring++) {
            const before = rings[ring - 1];
            const after = rings[ring];
            for (let i = 0; i < before.length; i++) {
                const next = (i + 1) % before.length;
                this.face([before[i], before[next], after[next], after[i]], color);
            }
        }
        this.face(rings[rings.length - 1], color);
    }

    private face(points: Point[], color: string, colors?: string[]): void {
        const [a, b, c] = points;
        const u = b.map((value, i) => value - a[i]);
        const v = c.map((value, i) => value - a[i]);
        const x = u[1] * v[2] - u[2] * v[1];
        const y = u[2] * v[0] - u[0] * v[2];
        const z = u[0] * v[1] - u[1] * v[0];
        const length = Math.hypot(x, y, z) || 1;
        const start = this.positions.length / 3;
        const paint = new Color(color);
        for (let i=0;i<points.length;i++) this.vertex(points[i], colors ? new Color(colors[i]) : paint, x / length, y / length, z / length);
        for (let i = 1; i < points.length - 1; i++) this.indices.push(start, start + i, start + i + 1);
    }

    private part(geometry: primitives.IGeometry, color: string, at: Point, scale: Point,
        tilt: number, sideways = false): void {
        const start = this.positions.length / 3;
        const { positions, normals, indices } = geometry;
        const paint = new Color(color);
        const cos = Math.cos(tilt);
        const sin = Math.sin(tilt);
        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i] * scale[0];
            const y = positions[i + 1] * scale[1];
            const z = positions[i + 2] * scale[2];
            const nx = normals![i];
            const ny = normals![i + 1];
            const nz = normals![i + 2];
            if (sideways) this.vertex([at[0] + y, at[1] - x, at[2] + z], paint, ny, -nx, nz);
            else this.vertex([at[0] + x, at[1] + y * cos - z * sin, at[2] + y * sin + z * cos],
                paint, nx, ny * cos - nz * sin, ny * sin + nz * cos);
        }
        for (const index of indices!) this.indices.push(start + index);
    }

    private vertex(point: Point, paint: Color, nx: number, ny: number, nz: number): void {
        const shade = this.ambient + this.direct * Math.max(0, -.36 * nx + .85 * ny - .38 * nz);
        this.positions.push(...point);
        this.colors.push(paint.r * shade / 255, paint.g * shade / 255, paint.b * shade / 255, paint.a / 255);
    }
}

export class VehicleModels {
    readonly weaponModels = new WeaponModels();
    readonly simple = new SimpleRacerModels();
    private readonly material = new Material();
    private readonly impactMaterial = new Material();
    private readonly wreckMaterial = new Material();
    private readonly silhouetteMaterial = new Material();
    private readonly wireMaterial = new Material();
    private readonly meshes = new Map<string, Mesh>();

    constructor() {
        const paint = { effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true } };
        this.material.initialize(paint);
        this.wreckMaterial.initialize(paint);
        this.wreckMaterial.setProperty('mainColor', new Color(41, 48, 54));
        this.impactMaterial.initialize({ effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: false } });
        this.impactMaterial.setProperty('mainColor', new Color('#ff535a'));
        this.silhouetteMaterial.initialize({ effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: false } });
        this.silhouetteMaterial.setProperty('mainColor', new Color('#000000'));
        this.wireMaterial.initialize({ effectName: 'builtin-unlit', technique: 1, states: { primitive: gfx.PrimitiveMode.LINE_LIST } });
        this.wireMaterial.setProperty('mainColor', new Color(100, 126, 138, 36));
    }

    setImpactFlash(renderer: MeshRenderer, active: boolean): void {
        renderer.setSharedMaterial(active ? this.impactMaterial : this.weaponModels.isTextured(renderer)
            ? this.weaponModels.materialFor(renderer) : this.simple.isTextured(renderer) ? this.simple.material : this.material, 0);
    }

    setWrecked(renderer: MeshRenderer, wrecked: boolean): void {
        renderer.setSharedMaterial(this.weaponModels.isTextured(renderer)
            ? (wrecked ? this.weaponModels.wreckMaterial : this.weaponModels.materialFor(renderer))
            : this.simple.isTextured(renderer) ? (wrecked ? this.simple.wreckMaterial : this.simple.material)
                : (wrecked ? this.wreckMaterial : this.material), 0);
    }

    setPreviewLocked(renderer: MeshRenderer, locked: boolean): void {
        this.simple.eachPart(renderer, part => part.setSharedMaterial(locked ? this.silhouetteMaterial : this.simple.isTextured(part) ? this.simple.material : this.material, 0));
    }

    homeMeshes(loadout: Loadout, family: WeaponFamily, bottleVariant: number): HomeModels {
        const result: HomeModels = { cars: {}, attachments: {} };
        const temporary = new Node('Home Mesh Export'), renderer = temporary.addComponent(MeshRenderer);
        const read = (): HomeMesh => {
            const mesh = renderer.mesh!;
            return { positions: Array.from(mesh.readAttribute(0, gfx.AttributeName.ATTR_POSITION)!),
                colors: Array.from(mesh.readAttribute(0, gfx.AttributeName.ATTR_COLOR)!).map(v => Math.round(v * 255)),
                indices: Array.from(mesh.readIndices(0)!) };
        };
        try {
            const gun = loadout.weapon > 0 ? this.weaponModels.exportMounted(family, loadout.weapon) : null;
            this.bottle(renderer, bottleVariant);
            const bottle = read();
            for (let i = 0; i < bottle.positions.length; i += 3) {
                const x = bottle.positions[i], y = bottle.positions[i + 1];
                bottle.positions[i] = -y * .29; bottle.positions[i + 1] = x * .29 + .94;
                bottle.positions[i + 2] = bottle.positions[i + 2] * .29 + 1.20;
            }
            for (const vehicle of Object.values(vehicles)) {
                result.cars[vehicle.id] = this.simple.export(vehicle, loadout.tires);
                const data = simpleCars[vehicle.id], bottleY = Math.min(1.15, data.roof * .74), bottleZ = Math.min(1.20, data.bounds[1][2] - .46);
                const attachments: HomeMesh[] = [{ ...bottle, positions: bottle.positions.map((v, i) => i % 3 === 1 ? v - .94 + bottleY : i % 3 === 2 ? v - 1.20 + bottleZ : v) }]; if (gun) attachments.push(gun);
                if (gun) attachments[attachments.length - 1] = { ...gun, positions: gun.positions.map((v, i) => i % 3 === 1 ? v + weaponRoofOffset(vehicle.id) : v) };
                this.armor(renderer, vehicle, loadout.armor); if (loadout.armor > 0) attachments.push(read());
                result.attachments[vehicle.id] = attachments;
            }
        } finally { temporary.destroy(); }
        return result;
    }

    resultMeshes(): ResultModels {
        const temporary = new Node('Result Mesh Export'), renderer = temporary.addComponent(MeshRenderer);
        const read = (): HomeMesh => ({ positions: Array.from(renderer.mesh!.readAttribute(0, gfx.AttributeName.ATTR_POSITION)!),
            colors: Array.from(renderer.mesh!.readAttribute(0, gfx.AttributeName.ATTR_COLOR)!).map(v => Math.round(v * 255)),
            indices: Array.from(renderer.mesh!.readIndices(0)!) });
        try {
            this.applyTrophy(renderer, { name: '金杯', bit: 1, color: '#ffd36a' });
            const result: ResultModels = { trophy: read(), cars: {} };
            for (const vehicle of Object.values(vehicles)) result.cars[vehicle.id] = this.simple.export(vehicle);
            return result;
        } finally { temporary.destroy(); }
    }

    applyTrophy(renderer: MeshRenderer, trophy: Trophy): void {
        const key = 'trophy-' + trophy.bit;
        let mesh = this.meshes.get(key);
        if (!mesh) {
            const model = new ModelGeometry();
            const { bowl, shadow } = trophyMetal[trophy.bit];
            model.revolve([[.22, -.11], [.40, -.02], [.65, .22], [.83, .55], [.93, 1.03], [.94, 1.15],
                [.80, 1.15], [.79, 1.04], [.70, .61], [.54, .30], [.32, .12], [0, .06]], bowl);
            model.revolve([[.925, 1.025], [.966, 1.06], [.965, 1.15], [.922, 1.19], [.80, 1.19],
                [.777, 1.15], [.80, 1.11]], trophy.color);
            model.disc(trophy.color, [0, -.14, 0], .50, .13);
            model.disc(shadow, [0, -.42, 0], .26, .52);
            model.disc(trophy.color, [0, -.64, 0], .63, .14);
            model.disc('#18272a', [0, -.86, 0], 1.19, .32);
            model.disc(shadow, [0, -1.04, 0], 1.27, .09);
            model.disc(trophy.color, [0, -.70, 0], 1.11, .045);
            model.cupHandle(trophy.color, -1);
            model.cupHandle(trophy.color, 1);
            mesh = model.mesh();
            this.meshes.set(key, mesh);
        }
        renderer.mesh = mesh;
        renderer.setSharedMaterial(this.material, 0);
    }

    apply(renderer: MeshRenderer, vehicle: Vehicle, tires: boolean | number): void {
        const level = typeof tires === 'boolean' ? Number(tires) : tires;
        this.simple.apply(renderer, vehicle, level);
    }

    /** Cocos keeps an existing render model when its mesh changes under an inactive parent.
     * Rebind after activation so the GPU geometry matches the selected car and attachments. */
    refreshVisibleMeshes(root: Node): void {
        for (const renderer of root.getComponentsInChildren(MeshRenderer)) {
            if (renderer.enabledInHierarchy && renderer.mesh) renderer.mesh = renderer.mesh;
        }
    }

    mountEquipment(gun: MeshRenderer, bottle: MeshRenderer, vehicle: Vehicle): void {
        gun.node.setPosition(0, weaponRoofOffset(vehicle.id), 0);
        bottle.node.setPosition(0, Math.min(1.15, simpleCars[vehicle.id].roof * .74), Math.min(1.20, simpleCars[vehicle.id].bounds[1][2] - .46));
    }

    weapon(renderer: MeshRenderer, level: number, family: WeaponFamily = 'rifle'): void {
        renderer.enabled = level > 0;
        if (!level) return;
        this.weaponModels.applyMounted(renderer, family, level);
    }
    bottle(renderer: MeshRenderer, variant: number): void {
        const key = 'nitro-bottle-' + variant;
        let mesh = this.meshes.get(key);
        if (!mesh) {
            const m = new ModelGeometry(), r = variant === 1 ? .40 : .32, h = variant === 1 ? .85 : .73;
            const color = variant === 2 ? '#d7b256' : variant === 1 ? '#4195af' : '#78c4d2';
            m.revolve([[0, -h - .10], [r * .7, -h - .08], [r, -h], [r, h], [r * .7, h + .10], [.10, h + .12]], color);
            m.disc('#bdcbd0', [0, h + .20, 0], .20, .17); m.box('#d6e0e1', [0, h + .31, 0], [.36, .07, .07]);
            for (const y of [-h * .63, h * .63]) m.disc('#2a424d', [0, y, 0], r * 2 + .025, .09);
            m.polygon([[.11, .30, r + .004], [-.15, -.02, r + .004], [.01, -.02, r + .004]], '#f8f2d2');
            m.polygon([[-.10, -.30, r + .004], [.16, .05, r + .004], [-.01, .05, r + .004]], '#f8f2d2');
            mesh = m.mesh(); this.meshes.set(key, mesh);
        }
        renderer.mesh = mesh; renderer.setSharedMaterial(this.material, 0);
    }

    createGearPreview(parent: Node, layer: number, item: Gear, vehicle: Vehicle): Node {
        const root = new Node('Preview ' + item.id); root.layer = layer; parent.addChild(root);
        const renderer = root.addComponent(MeshRenderer);
        if (item.slot === 'nitro') { this.bottle(renderer, item.variant); root.setPosition(0, -.05, 0); return root; }
        if (item.slot === 'armor') {
            this.armor(renderer, vehicle, item.variant);
            const wire = new Node('Virtual Vehicle Wireframe'); wire.layer = layer; root.addChild(wire);
            const ghost = wire.addComponent(MeshRenderer);
            const key = 'wireframe-' + vehicle.id;
            let mesh = this.meshes.get(key);
            if (!mesh) {
                const full = this.simple.export(vehicle), positions = full.positions, triangles = full.indices;
                const edges = new Set<string>(), indices: number[] = [];
                for (let i = 0; i < triangles.length; i += 3) for (const [a, b] of [[triangles[i], triangles[i + 1]], [triangles[i + 1], triangles[i + 2]], [triangles[i + 2], triangles[i]]]) {
                    const point = (index: number): string => positions.slice(index * 3, index * 3 + 3).map(v => v.toFixed(4)).join(',');
                    const pa = point(a), pb = point(b), edge = pa < pb ? pa + '/' + pb : pb + '/' + pa;
                    if (!edges.has(edge)) { edges.add(edge); indices.push(a, b); }
                }
                mesh = utils.createMesh({ positions, indices, primitiveMode: gfx.PrimitiveMode.LINE_LIST }, undefined, { calculateBounds: true });
                this.meshes.set(key, mesh);
            }
            ghost.mesh = mesh; ghost.setSharedMaterial(this.wireMaterial, 0);
            root.setScale(.85, .85, .85); root.setPosition(0, -.96, 0); return root;
        }
        const key = 'gallery-tire-' + item.variant;
        let mesh = this.meshes.get(key);
        if (!mesh) {
            const m = new ModelGeometry(), rim = item.variant === 3 ? '#efc96f' : item.variant === 2 ? '#79d0dc' : '#d7e4b9';
            m.disc('#192129', [0, 0, 0], 1.9, item.variant === 2 ? .60 : .48, true);
            for (const side of [-1, 1]) {
                const x = side * (item.variant === 2 ? .32 : .26);
                m.disc(rim, [x, 0, 0], 1.44, .035, true); m.disc('#2d3e49', [x + side * .023, 0, 0], 1.25, .04, true);
                for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3;
                    m.box('#becbd0', [x + side * .05, Math.cos(angle) * .31, Math.sin(angle) * .31], [.045, .57, .07], angle); }
                m.disc(rim, [x + side * .07, 0, 0], .30, .06, true);
            }
            if (item.variant !== 3) for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14;
                m.box('#27333a', [0, Math.cos(a) * .95, Math.sin(a) * .95], [.48, .055, .13], a); }
            mesh = m.mesh(); this.meshes.set(key, mesh);
        }
        renderer.mesh = mesh; renderer.setSharedMaterial(this.material, 0); root.setPosition(0, -.10, 0); return root;
    }
    armor(renderer: MeshRenderer, vehicle: Vehicle, level: number): void {
        renderer.enabled = level > 0;
        if (!level) return;
        const key = vehicle.id + '-armor-' + level;
        let mesh = this.meshes.get(key);
        if (!mesh) {
            const m = new ModelGeometry(), bounds = simpleCars[vehicle.id].bounds;
            const steel = level === 3 ? '#65727c' : '#78909a';
            for (const end of [-1, 1]) {
                const z = end < 0 ? bounds[0][2] : bounds[1][2];
                m.box('#253542', [0, .43, z], [vehicle.halfTrack * 1.95, .29, .20 + level * .05]);
                m.box(steel, [0, .52, z + end * .10], [vehicle.halfTrack * 1.72, .15, .08]);
                for (const side of [-1, 1]) m.box('#becad0', [side * .62, .53, z + end * .15], [.13, .08, .04]);
            }
            if (level >= 2) for (const side of [-1, 1]) {
                m.box(steel, [side * 1.02, .50, .02], [.18, .32, 1.37]);
                m.box(level === 3 ? '#e4b66d' : '#c1d2d8', [side * 1.12, .57, .02], [.025, .08, 1.10]);
            }
            if (level === 3) for (const side of [-1, 1]) for (const z of [-1.13, 1.12]) {
                m.box(steel, [side * .85, .75, z], [.32, .12, .77]);
            }
            mesh = m.mesh(); this.meshes.set(key, mesh);
        }
        renderer.mesh = mesh; renderer.setSharedMaterial(this.material, 0);
    }

    podium(parent: Node, layer: number): void {
        const stage = new ModelGeometry();
        stage.revolve([[0, -.155], [2.85, -.155], [2.65, -.025], [0, -.025]], '#1b2c36');
        stage.disc('#577e8d', [0, -.01, 0], 5.34, .025);
        stage.disc('#223945', [0, .006, 0], 5.12, .022);
        this.addStagePart(parent, layer, 'Garage Turntable', stage);
    }

    weaponPodium(parent: Node, layer: number): void {
        const stage = new ModelGeometry();
        stage.revolve([[0, -1.245], [1.72, -1.245], [1.60, -1.115], [0, -1.115]], '#1b2c36');
        stage.disc('#577e8d', [0, -1.10, 0], 3.24, .025);
        stage.disc('#223945', [0, -1.084, 0], 3.06, .022);
        this.addStagePart(parent, layer, 'Weapon Inspection Plinth', stage);
    }

    contactShadow(parent: Node, layer: number): void {
        const shadow = new ModelGeometry();
        shadow.disc('#293f48', [0, .012, 0], 2.75, .004, false, 4.35);
        shadow.disc('#253740', [0, .015, 0], 2.45, .004, false, 4.01);
        this.addStagePart(parent, layer, 'Contact Shadow', shadow);
    }

    private addStagePart(parent: Node, layer: number, name: string, geometry: ModelGeometry): void {
        const mesh = geometry.mesh();
        this.meshes.set(name, mesh);
        const node = new Node(name);
        node.layer = layer;
        parent.addChild(node);
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = mesh;
        renderer.setMaterial(this.material, 0);
    }

    destroy(): void {
        this.simple.destroy();
        this.weaponModels.destroy();
        for (const mesh of this.meshes.values()) mesh.destroy();
        this.meshes.clear();
        this.material.destroy();
        this.impactMaterial.destroy();
        this.wreckMaterial.destroy();
        this.silhouetteMaterial.destroy();
        this.wireMaterial.destroy();
    }

    private feiyan(m: ModelGeometry, paint: string): void {
        m.loft([[-1.78, .75, .22, .55], [-1.48, .94, .19, .67], [-.55, .96, .19, .77],
            [.82, .95, .19, .75], [1.54, .95, .20, .69], [1.78, .78, .23, .57]], paint);
        m.loft([[-.78, .72, .70, .77], [-.22, .71, .70, 1.29], [.60, .69, .69, 1.26],
            [1.19, .66, .67, .73]], '#34505d', .76);
        m.loft([[-.24, .53, 1.22, 1.29], [-.06, .60, 1.24, 1.33], [.53, .57, 1.21, 1.30],
            [.66, .49, 1.17, 1.25]], '#f5efce');
        m.box('#f48c4b', [0, .702, -1.10], [.22, .023, .77], .12);
        m.box('#263439', [0, .43, -1.781], [.79, .12, .055]);
        m.box('#243c40', [0, .33, 1.78], [1.38, .15, .09]);
        m.box('#b9d373', [0, .92, 1.59], [1.72, .075, .28]);
        for (const side of [-1, 1]) {
            m.box('#fff5c9', [side * .55, .52, -1.779], [.32, .13, .076]);
            m.box('#ef4c45', [side * .56, .53, 1.783], [.32, .12, .06]);
            m.box(paint, [side * .93, .39, 0], [.095, .11, 1.33]);
            m.box(paint, [side * .78, .86, -.50], [.25, .10, .17]);
            m.box('#35434b', [side * .62, .77, 1.57], [.13, .25, .14]);
            m.box('#a6b7b6', [side * .52, .32, 1.83], [.16, .11, .13]);
        }
    }

    private jifeng(m: ModelGeometry, paint: string): void {
        m.loft([[-2.05, .77, .24, .44], [-1.81, 1.02, .17, .56], [-1.25, 1.04, .18, .66],
            [-.52, 1.02, .18, .68], [.83, 1.10, .17, .73], [1.55, 1.08, .18, .75],
            [2.02, .96, .20, .64]], paint, .76);
        m.loft([[-.74, .78, .62, .68], [-.06, .72, .65, 1.15], [.48, .68, .68, 1.13],
            [1.29, .72, .69, .75]], '#34495a', .72);
        m.loft([[-.14, .49, 1.075, 1.145], [.03, .57, 1.10, 1.19], [.49, .52, 1.08, 1.16],
            [.62, .44, 1.015, 1.095]], '#212c37');
        m.box('#23262d', [0, .27, -2.047], [1.61, .14, .23]);
        m.box('#303640', [0, .35, 2.019], [1.61, .24, .15]);
        m.box('#f75342', [0, .57, 2.035], [1.77, .075, .09]);
        m.box('#292f37', [0, 1.01, 1.73], [2.12, .10, .38], -.1);
        for (const side of [-1, 1]) {
            m.box('#fae4c1', [side * .55, .424, -2.057], [.39, .057, .075]);
            m.box('#ffcf94', [side * .84, .526, -1.88], [.22, .037, .27], .43);
            m.box('#b7352b', [side * 1.035, .29, -.06], [.09, .15, 1.47]);
            m.box('#2c343c', [side * 1.054, .42, .52], [.08, .19, .39]);
            m.box('#242e3a', [side * .82, .77, -.46], [.29, .09, .16]);
            m.box('#262b34', [side * .69, .855, 1.73], [.14, .31, .20]);
            m.box('#c7b19d', [side * .45, .32, 2.09], [.27, .105, .13]);
        }
        for (const x of [-.26, .26]) m.box('#34353a', [x, .638, -1.27], [.17, .035, .44], .11);
    }

    private leiting(m: ModelGeometry, paint: string): void {
        m.loft([[-2.23, .78, .19, .40], [-1.94, 1.04, .15, .57], [-1.10, 1.08, .15, .67],
            [-.40, 1.09, .16, .70], [.80, 1.15, .15, .73], [1.70, 1.14, .16, .68], [2.21, .97, .19, .52]], paint, .78);
        m.loft([[-.86, .77, .63, .69], [-.07, .70, .64, 1.19], [.48, .68, .67, 1.18], [1.18, .77, .67, .74]], '#213c50', .72);
        m.loft([[-.11, .53, 1.12, 1.20], [.09, .60, 1.16, 1.25], [.51, .53, 1.12, 1.21], [.63, .43, 1.04, 1.13]], paint, .85);
        for (const side of [-1, 1]) {
            m.box('#e3eaed', [side * .15, .681, -1.30], [.14, .027, .90], .12);
            m.box('#172631', [side * .72, .35, -2.16], [.48, .19, .12]);
            m.box('#d6f4ff', [side * .68, .487, -2.223], [.44, .052, .06]);
            m.box('#f2fbff', [side * .89, .543, -2.08], [.055, .13, .13], .18);
            m.box('#182b36', [side * 1.105, .33, .18], [.08, .16, 1.85]);
            m.box('#3b5669', [side * 1.12, .65, .80], [.08, .22, .46]);
            m.box('#172832', [side * .79, .85, -.47], [.12, .08, .18]);
            m.box(paint, [side * .88, .91, -.47], [.25, .11, .19]);
            m.box('#234254', [side * .75, .82, 1.82], [.12, .41, .16]);
            m.box('#15212c', [side * 1.12, 1.02, 1.82], [.10, .29, .47]);
            for (const z of [-1.48, -1.34, -1.20]) m.box('#223845', [side * .66, .686, z], [.28, .025, .06], .10);
            m.box('#aec6cf', [side * .56, .31, 2.21], [.24, .12, .16]);
        }
        m.box('#1c2b37', [0, 1.07, 1.83], [2.34, .095, .44], -.08);
        m.box('#adcee2', [0, 1.12, 1.87], [2.17, .025, .12], -.08);
        m.box('#17252f', [0, .45, 2.20], [1.94, .17, .08]);
        m.box('#ff6157', [0, .54, 2.24], [1.86, .05, .06]);
        m.box('#1a2630', [0, .24, 2.18], [1.94, .15, .25]);
    }

    private gale(m: ModelGeometry, paint: string): void {
        m.loft([[-1.96, .78, .20, .43], [-1.70, 1.02, .16, .62], [-.70, 1.04, .17, .70],
            [.72, 1.06, .17, .73], [1.57, 1.02, .18, .64], [1.96, .86, .21, .51]], paint, .80);
        m.loft([[-.75, .75, .65, .72], [-.13, .68, .69, 1.20], [.49, .65, .68, 1.18],
            [1.22, .71, .65, .71]], '#223e59', .76);
        m.loft([[-.16, .51, 1.13, 1.21], [.02, .57, 1.17, 1.25], [.51, .51, 1.13, 1.21], [.64, .42, 1.06, 1.12]], '#173b64');
        m.box('#173b64', [0, .681, -1.25], [.30, .027, .92], .08);
        m.box('#152a3d', [0, .27, -1.94], [1.78, .12, .20]);
        m.box('#214e79', [0, .70, 1.71], [1.91, .13, .25], -.15);
        m.box('#c5e5f5', [0, .77, 1.76], [1.78, .025, .10], -.15);
        for (const side of [-1, 1]) {
            m.box('#e7faff', [side * .61, .50, -1.97], [.48, .06, .075]);
            m.box('#a7e3ff', [side * .84, .56, -1.80], [.08, .08, .27], .32);
            m.box('#182b40', [side * .73, .34, -1.94], [.36, .15, .10]);
            m.box('#173b64', [side * 1.04, .31, .05], [.11, .16, 1.65]);
            m.box('#253f58', [side * .82, .85, -.43], [.27, .10, .18]);
            m.box('#deecf3', [side * .85, .91, -.43], [.21, .045, .16]);
            m.box('#ff5e54', [side * .56, .52, 1.968], [.55, .065, .07]);
            m.box('#bacbd7', [side * .49, .31, 2.015], [.21, .13, .15]);
            m.box('#183451', [side * .49, .31, 2.095], [.13, .085, .025]);
            for (const z of [-1.25, -1.10, -.95]) m.box('#25475e', [side * .67, .677, z], [.24, .025, .045], .08);
        }
    }

    private details(m: ModelGeometry, car: Vehicle): void {
        const hatch = car.id === 'feiyan', gale = car.id === 'gale', front = hatch ? -1.82 : gale ? -1.99 : car.id === 'jifeng' ? -2.10 : -2.26;
        const rear = hatch ? 1.83 : gale ? 2.00 : car.id === 'jifeng' ? 2.08 : 2.25, sideX = hatch ? .955 : gale ? 1.045 : car.id === 'jifeng' ? 1.075 : 1.12;
        m.box('#172731', [0, .365, front], [1.10, .115, .038]);
        for (let i = 0; i < 9; i++) m.box('#78929e', [-.48 + i * .12, .365, front - .012], [.017, .075, .025]);
        m.box('#c4d5da', [0, .25, front + .03], [.61, .065, .035]);
        m.box('#202e39', [0, .50, rear + .025], [.42, .14, .03]);
        m.box('#a8bdc5', [0, .50, rear + .045], [.32, .082, .014]);
        for (const x of [-.60, -.20, .20, .60]) m.box('#12232e', [x, .215, rear - .04], [.037, .14, .28]);
        const roofY = hatch ? 1.32 : car.id === 'jifeng' ? 1.18 : 1.24;
        m.box('#9ebdcb', [0, roofY - .24, -.35], [hatch ? .80 : .88, .018, .027], -.4);
        for (const side of [-1, 1]) {
            m.box('#1f333e', [side * sideX, .56, .33], [.018, .018, 1.02]);
            m.box('#344951', [side * (sideX + .008), .62, .37], [.026, .072, .19]);
            m.box('#c4d4da', [side * (sideX + .027), .635, .37], [.018, .025, .13]);
            m.box(car.color, [side * (hatch ? .68 : .72), .95, .30], [.047, .44, .055]);
            m.box('#a9ceda', [side * (hatch ? .795 : .90), .927, -.48], [.17, .017, .12]);
            m.box('#1f3039', [side * car.exhaustX, .32, rear + .025], [.11, .06, .035]);
            for (const axle of [car.frontAxle, car.rearAxle]) for (let i = 0; i < 12; i++) {
                const a = -Math.PI / 2 + i * Math.PI / 12, b = a + Math.PI / 12, y = car.id === 'feiyan' ? .365 : .41;
                const point = (angle: number, radius: number): Point => [side * (car.halfTrack + .03), y + Math.cos(angle) * radius, axle + Math.sin(angle) * radius];
                const face = [point(a, .445), point(b, .445), point(b, .420), point(a, .420)];
                m.polygon(side > 0 ? face : face.slice().reverse(), '#344b56');
            }
        }
    }

    private wheels(m: ModelGeometry, car: Vehicle, level: number): void {
        const sport = level > 0;
        const wide = car.id !== 'feiyan', flagship = car.id === 'leiting';
        const diameter = flagship ? .82 : wide ? .76 : sport ? .68 : .65;
        const tread = (flagship ? .44 : wide ? .39 : sport ? .32 : .27) + Math.max(0, level - 1) * .025;
        const rim = level === 3 ? '#f0c76c' : level === 2 ? '#83e2eb' : car.id === 'gale' ? '#d9e6f0' : flagship ? '#c9e3ef' : wide ? '#dd9e57' : sport ? '#dce6bd' : '#c5d1d5';
        const spokes = car.id === 'gale' ? 8 : flagship ? 10 : wide ? 7 : sport ? 6 : 5;
        const hub = diameter * .26;
        for (const side of [-1, 1]) {
            for (const z of [car.frontAxle, car.rearAxle]) {
                const x = car.halfTrack * side;
                const y = diameter * .5 + .025;
                const face = x + side * (tread / 2 + .012);
                m.disc('#181e26', [x, y, z], diameter, tread, true);
                m.disc(level === 3 ? '#e0b85b' : level === 2 ? '#49a8ba' : sport ? '#c6e56b' : '#414b52', [face, y, z], diameter * .91, .029, true);
                m.disc('#232c35', [face + side * .02, y, z], diameter * .84, .028, true);
                m.disc(rim, [face + side * .035, y, z], diameter * .76, .024, true);
                m.disc('#303943', [face + side * .05, y, z], diameter * .65, .019, true);
                m.box(flagship ? '#f6ab57' : wide ? '#e46d51' : '#899f9a', [face + side * .052, y + .055, z + diameter * .23], [.023, .20, .09]);
                for (let i = 0; i < spokes; i++) {
                    const angle = 2 * Math.PI * i / spokes;
                    m.box(rim, [face + side * .066, y + Math.cos(angle) * hub * .64, z + Math.sin(angle) * hub * .64],
                        [.024, hub, .047], angle);
                }
                m.disc(rim, [face + side * .076, y, z], diameter * .24, .025, true);
                m.disc('#273c48', [face + side * .092, y, z], diameter * .12, .012, true);
                for (let i = 0; i < 5; i++) {
                    const a = i * Math.PI * 2 / 5;
                    m.disc('#f1f2df', [face + side * .097, y + Math.cos(a) * diameter * .085, z + Math.sin(a) * diameter * .085], .027, .009, true);
                }
                for (let i = 0; i < 28; i++) {
                    const a = i * Math.PI * 2 / 28;
                    m.box(i % 2 ? '#26343a' : '#35444a', [x, y + Math.cos(a) * diameter * .501, z + Math.sin(a) * diameter * .501], [tread * .85, .012, .046], a);
                }
            }
        }
    }
}

