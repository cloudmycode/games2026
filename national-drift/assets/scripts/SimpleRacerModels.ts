import { Color, Material, Mesh, MeshRenderer, Node, resources, Texture2D, utils } from 'cc';
import { simpleAtlas, simpleCars, simpleEnvironment, SimpleMesh, SimpleWheel } from './SimpleRacerData';
import { Vehicle } from './VehicleCatalog';
import { HomeMesh } from './WebHomeBridge';
import { paintedCarBody } from './SimpleRacerPaint';

interface MountedCar { id: string; tier: number; wheels: { node: Node; renderer: MeshRenderer; front: boolean; radius: number }[]; roll: number; }

/** The race, native showroom and browser presentations share these normalized source meshes. */
export class SimpleRacerModels {
    readonly material = new Material();
    readonly wreckMaterial = new Material();
    readonly ready: Promise<void>;
    private readonly meshes = new Map<string, Mesh>();
    private readonly wheelData = new Map<string, SimpleMesh>();
    private readonly mounted = new WeakMap<MeshRenderer, MountedCar>();
    private readonly textured = new WeakSet<MeshRenderer>();
    private disposed = false;

    constructor() {
        const settings = { effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true, USE_TEXTURE: true } };
        this.material.initialize(settings); this.wreckMaterial.initialize(settings);
        this.wreckMaterial.setProperty('mainColor', new Color(48, 54, 59, 255));
        this.ready = new Promise(resolve => resources.load('simple-racer/atlas/texture', Texture2D, (error, texture) => {
            if (!this.disposed && !error) {
                this.material.setProperty('mainTexture', texture); this.wreckMaterial.setProperty('mainTexture', texture);
            }
            if (error) console.error('Simple Racer atlas could not load', error);
            resolve();
        }));
    }

    isTextured(renderer: MeshRenderer): boolean { return this.textured.has(renderer); }

    mesh(key: string, data: SimpleMesh): Mesh {
        let mesh = this.meshes.get(key);
        if (!mesh) {
            mesh = utils.createMesh({ positions: data.positions, normals: data.normals, uvs: data.uvs,
                colors: data.colors, indices: data.indices }, undefined, { calculateBounds: true });
            this.meshes.set(key, mesh);
        }
        return mesh;
    }

    private tire(id: string, wheel: SimpleWheel, tier: number, index: number): SimpleMesh {
        const key = id + ':' + index + ':' + tier;
        let result = this.wheelData.get(key);
        if (result) return result;
        result = { ...wheel.mesh, positions: wheel.mesh.positions.slice(), colors: wheel.mesh.colors.slice() };
        const tint = tier >= 3 ? [1, .79, .32] : tier === 2 ? [.38, .89, 1] : [.72, .94, .45];
        const rimRadius = .29 * Math.max(...wheel.mesh.positions.filter((_, i) => i % 3 === 1).map(Math.abs)) / .37;
        for (let i = 0; i < result.positions.length; i += 3) {
            const x = result.positions[i], y = result.positions[i + 1], z = result.positions[i + 2];
            if (tier >= 2) result.positions[i] *= 1.12;
            if (tier > 0 && Math.abs(x) > wheel.width * .23 && Math.hypot(y, z) < rimRadius) {
                const vertex = i / 3 * 4;
                for (let c = 0; c < 3; c++) result.colors[vertex + c] *= tint[c];
            }
        }
        this.wheelData.set(key, result); return result;
    }

    apply(renderer: MeshRenderer, vehicle: Vehicle, tier: number): void {
        const asset = simpleCars[vehicle.id];
        let mounted = this.mounted.get(renderer);
        if (!mounted || mounted.id !== vehicle.id || mounted.tier !== tier) {
            for (const wheel of mounted?.wheels ?? []) { wheel.node.removeFromParent(); wheel.node.destroy(); }
            mounted = { id: vehicle.id, tier, roll: 0, wheels: [] };
            asset.wheels.forEach((wheel, index) => {
                const node = new Node('Simple Racer ' + wheel.name); node.layer = renderer.node.layer;
                renderer.node.addChild(node); node.setPosition(wheel.center[0], wheel.center[1], wheel.center[2]);
                const part = node.addComponent(MeshRenderer);
                part.mesh = this.mesh(vehicle.id + '-wheel-' + index + '-' + tier, this.tire(vehicle.id, wheel, tier, index));
                part.setSharedMaterial(this.material, 0); this.textured.add(part);
                mounted!.wheels.push({ node, renderer: part, front: wheel.front, radius: wheel.radius });
            });
            this.mounted.set(renderer, mounted);
        }
        const bodyKey = vehicle.id + '-body-' + (vehicle.paint ?? 'original');
        renderer.mesh = this.meshes.get(bodyKey) ?? this.mesh(bodyKey, paintedCarBody(vehicle, asset.body));
        renderer.setSharedMaterial(this.material, 0); this.textured.add(renderer);
    }

    eachPart(renderer: MeshRenderer, apply: (part: MeshRenderer) => void): void {
        apply(renderer); for (const wheel of this.mounted.get(renderer)?.wheels ?? []) apply(wheel.renderer);
    }

    animate(renderer: MeshRenderer, speed: number, steering: number, dt: number): void {
        const mounted = this.mounted.get(renderer); if (!mounted) return;
        mounted.roll = (mounted.roll + speed * Math.min(dt, .08)) % 10000;
        for (const wheel of mounted.wheels) wheel.node.setRotationFromEuler(-mounted.roll / wheel.radius * 180 / Math.PI % 360, wheel.front ? steering * 22 : 0, 0);
    }

    export(vehicle: Vehicle, tier = 0): HomeMesh {
        const asset = simpleCars[vehicle.id], body = paintedCarBody(vehicle, asset.body);
        const positions = body.positions.slice(), normals = body.normals.slice(), uvs = body.uvs.slice();
        const colors = body.colors.map(v => Math.round(v * 255)), indices = body.indices.slice();
        asset.wheels.forEach((wheel, index) => {
            const data = this.tire(vehicle.id, wheel, tier, index), start = positions.length / 3;
            for (let i = 0; i < data.positions.length; i += 3) positions.push(data.positions[i] + wheel.center[0],
                data.positions[i + 1] + wheel.center[1], data.positions[i + 2] + wheel.center[2]);
            normals.push(...data.normals); uvs.push(...data.uvs); colors.push(...data.colors.map(v => Math.round(v * 255)));
            indices.push(...data.indices.map(i => i + start));
        });
        return { positions, normals, uvs, colors, indices, texture: simpleAtlas, source: asset.source };
    }

    environment(key: string): Mesh { return this.mesh('environment-' + key, simpleEnvironment[key]); }

    destroy(): void {
        this.disposed = true; for (const mesh of this.meshes.values()) mesh.destroy();
        this.meshes.clear(); this.wheelData.clear(); this.material.destroy(); this.wreckMaterial.destroy();
    }
}
