import { Layers, Material, Mesh, MeshRenderer, Node, utils } from 'cc';
import { HarborTrack } from './HarborTrack';
import { VehicleModels } from './VehicleModels';
import { SimpleMesh, simpleEnvironment } from './SimpleRacerData';
import { HarborArtManifest, harborArtLayout } from './HarborArtLayout';
import { simpleHarborScenery } from './SimpleHarborScenery';

export interface HarborCircuitArt { meshes: Mesh[]; material: Material; manifest: HarborArtManifest; }

/** Bake static source props by district. Each chunk stays within mobile 16-bit index limits. */
export function simpleHarborCircuit(parent: Node, track: HarborTrack, models: VehicleModels): HarborCircuitArt {
    const root = new Node('Simple Racer Harbor Circuit'); root.layer = Layers.Enum.DEFAULT; parent.addChild(root);
    const meshes: Mesh[] = [], material = new Material(), manifest = harborArtLayout(track, simpleEnvironment);
    material.initialize({ effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true } });
    const mount = (name: string, mesh: Mesh, textured = false): void => {
        const node = new Node(name); node.layer = root.layer; root.addChild(node);
        const renderer = node.addComponent(MeshRenderer); renderer.mesh = mesh;
        renderer.setSharedMaterial(textured ? models.simple.material : material, 0); meshes.push(mesh);
    };
    for (const { name, geometry } of simpleHarborScenery(track, manifest)) mount(name, geometry.mesh());
    const empty = (): SimpleMesh => ({ positions: [], normals: [], colors: [], uvs: [], indices: [] });
    for (const district of manifest.districts) {
        let batch = empty(), chunk = 0;
        const flush = (): void => {
            if (!batch.positions.length) return;
            mount('Simple Racer ' + district.name + ' • atlas batch ' + chunk++, utils.createMesh(batch, undefined, { calculateBounds: true }), true);
            manifest.batches++; manifest.vertices += batch.positions.length / 3; batch = empty();
        };
        for (const prop of manifest.props.filter(p => p.district === district.id)) {
            const source = simpleEnvironment[prop.key];
            if ((batch.positions.length + source.positions.length) / 3 > 56000) flush();
            const start = batch.positions.length / 3, c = Math.cos(prop.yaw), s = Math.sin(prop.yaw);
            for (let i = 0; i < source.positions.length; i += 3) {
                const x = source.positions[i] * prop.scale, y = source.positions[i + 1] * prop.scale, z = source.positions[i + 2] * prop.scale;
                batch.positions.push(prop.x + c * x + s * z, -.15 + y, prop.z - s * x + c * z);
                const nx = source.normals[i], ny = source.normals[i + 1], nz = source.normals[i + 2];
                batch.normals.push(c * nx + s * nz, ny, -s * nx + c * nz);
            }
            batch.uvs.push(...source.uvs); batch.colors.push(...source.colors);
            batch.indices.push(...source.indices.map(index => index + start));
        }
        flush();
    }
    return { meshes, material, manifest };
}
