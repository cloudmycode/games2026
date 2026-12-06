import { Color, Material, Mesh, MeshRenderer, Node, resources, Texture2D, utils } from 'cc';
import { weaponFamilies, WeaponFamily } from './PartsCatalog';
import { toonWeaponAtlas, toonWeaponFinish, toonWeaponInspections, toonWeaponMounts, toonWeaponSources, ToonWeaponMesh } from './ToonWeaponData';
import { HomeMesh } from './WebHomeBridge';

/** Supplied Toon Soldiers meshes, shared unchanged by racing and every showroom. */
export class WeaponModels {
    readonly material = new Material();
    private readonly materials = new Map<WeaponFamily, Material>();
    private readonly families = new WeakMap<MeshRenderer, WeaponFamily>();
    readonly wreckMaterial = new Material();
    readonly loaded: Promise<void>;
    private readonly meshes = new Map<string, Mesh>();
    private readonly textured = new WeakSet<MeshRenderer>();
    private disposed = false;
    private atlasReady = false;
    private readonly pending: MeshRenderer[] = [];
    get ready(): boolean { return this.atlasReady; }

    constructor() {
        const settings = { effectName: 'builtin-unlit', defines: { USE_VERTEX_COLOR: true, USE_TEXTURE: true } };
        for (const family of weaponFamilies) this.materials.set(family, new Material());
        this.material.initialize(settings); this.wreckMaterial.initialize(settings);
        this.wreckMaterial.setProperty('mainColor', new Color(48, 54, 59, 255));
        const textureReady = new Promise<Texture2D>((resolve, reject) => resources.load('toon-soldiers/weapons/texture', Texture2D,
            (error, texture) => error ? reject(error) : resolve(texture)));
        const shaderReady = new Promise<Material>((resolve, reject) => resources.load('materials/weapon-studio', Material,
            (error, material) => error ? reject(error) : resolve(material)));
        const surfaceReady = new Promise<Texture2D>((resolve, reject) => resources.load('toon-soldiers/weapons-surface/texture', Texture2D, (error, texture) => error ? reject(error) : resolve(texture)));
        this.loaded = Promise.all([textureReady, shaderReady, surfaceReady]).then(([texture, studio, surface]) => {
            if (!this.disposed) {
                for (const [family, material] of this.materials) {
                    const finish = toonWeaponFinish[family];
                    material.initialize({ effectAsset: studio.effectAsset!, defines: { USE_VERTEX_COLOR: true, USE_ALBEDO_MAP: true, USE_PBR_MAP: true } });
                    material.setProperty('mainTexture', texture); material.setProperty('pbrMap', surface);
                    material.setProperty('mainColor', new Color(Math.round(finish.tint[0] * 255), Math.round(finish.tint[1] * 255), Math.round(finish.tint[2] * 255), 255));
                    material.setProperty('metallic', finish.metallic); material.setProperty('roughness', finish.roughness);
                    material.setProperty('specularIntensity', .75);
                }
                this.wreckMaterial.setProperty('mainTexture', texture);
                this.atlasReady = true;
                for (const renderer of this.pending) if (renderer.isValid) renderer.setSharedMaterial(this.materialFor(renderer), 0);
            }
            this.pending.length = 0;
        }).catch(error => { this.pending.length = 0; console.error('Toon Soldiers weapon finish could not load', error); });
    }

    private mesh(key: string, data: ToonWeaponMesh): Mesh {
        let mesh = this.meshes.get(key);
        if (!mesh) {
            mesh = utils.createMesh(data, undefined, { calculateBounds: true });
            this.meshes.set(key, mesh);
        }
        return mesh;
    }

    materialFor(renderer: MeshRenderer): Material { return this.ready ? this.materials.get(this.families.get(renderer)!) || this.material : this.material; }

    isTextured(renderer: MeshRenderer): boolean { return this.textured.has(renderer); }

    createInspection(parent: Node, family: WeaponFamily, level: number, layer: number): Node {
        const root = new Node('Toon Soldiers ' + family + ' Lv' + level);
        root.layer = layer; root.active = false; parent.addChild(root);
        const renderer = root.addComponent(MeshRenderer);
        this.families.set(renderer, family);
        renderer.mesh = this.mesh('inspection-' + family + level, toonWeaponInspections[family][Math.max(1, level)]);
        renderer.setSharedMaterial(this.materialFor(renderer), 0); this.textured.add(renderer);
        if (!this.ready) this.pending.push(renderer);
        return root;
    }

    mountedMesh(family: WeaponFamily, level: number): Mesh {
        return this.mesh('mounted-' + family + level, toonWeaponMounts[family][level]);
    }

    applyMounted(renderer: MeshRenderer, family: WeaponFamily, level: number): void {
        this.families.set(renderer, family);
        renderer.mesh = this.mountedMesh(family, level);
        renderer.setSharedMaterial(this.materialFor(renderer), 0); this.textured.add(renderer);
        if (!this.ready) this.pending.push(renderer);
    }

    exportMounted(family: WeaponFamily, level: number): HomeMesh {
        const data = toonWeaponMounts[family][level];
        return { positions: data.positions.slice(), normals: data.normals.slice(), uvs: data.uvs.slice(),
            colors: data.colors.map((v, i) => Math.round(v * (i % 4 === 3 ? 1 : toonWeaponFinish[family].tint[i % 4]) * 255)), indices: data.indices.slice(),
            texture: toonWeaponAtlas, source: toonWeaponSources[family], surface: 'weapon-metal' };
    }

    destroy(): void {
        this.disposed = true; this.pending.length = 0;
        for (const mesh of this.meshes.values()) mesh.destroy();
        this.meshes.clear(); for (const m of this.materials.values()) m.destroy(); this.materials.clear(); this.material.destroy(); this.wreckMaterial.destroy();
    }
}
