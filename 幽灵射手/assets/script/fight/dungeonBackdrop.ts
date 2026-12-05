import { Camera, Color, EffectAsset, Layers, Material, Mesh, MeshRenderer, Node, Texture2D, clamp, primitives, resources, utils } from 'cc';

const CHAPTERS = [
    { name: 'castle-keep', mist: new Color(119, 122, 126, 112), brownStone: false },
    { name: 'sunken-cistern', mist: new Color(92, 126, 120, 122), brownStone: false },
    { name: 'copper-mines', mist: new Color(131, 113, 97, 104), brownStone: true },
    { name: 'crystal-rift', mist: new Color(112, 108, 140, 107), brownStone: false },
    { name: 'magma-forge', mist: new Color(143, 110, 91, 100), brownStone: true },
    { name: 'obsidian-crypt', mist: new Color(106, 117, 137, 110), brownStone: false },
    { name: 'dragon-core', mist: new Color(130, 102, 99, 104), brownStone: true },
];
const FLOORS_PER_CHAPTER = 10;
const BACKDROP_DISTANCE = 90;

export function getDungeonChapter (floor: number) {
    const chapterIndex = clamp(Math.floor((floor - 1) / FLOORS_PER_CHAPTER), 0, CHAPTERS.length - 1);
    return CHAPTERS[chapterIndex];
}

export class DungeonBackdrop {
    private readonly _node: Node;
    private readonly _mesh: Mesh;
    private readonly _material = new Material();
    private readonly _mist: Node;
    private readonly _mistMesh: Mesh;
    private readonly _mistMaterial = new Material();
    private _texture: Texture2D | null = null;
    private _path = '';
    private _request = 0;

    constructor (private readonly _camera: Camera, mistEffect: EffectAsset) {
        this._node = new Node('Dungeon backdrop');
        this._node.layer = Layers.Enum.DEFAULT;
        this._node.parent = _camera.node;
        this._node.active = false;

        const quad = primitives.quad();
        quad.uvs = [0, 1, 0, 0, 1, 0, 1, 1];
        this._mesh = utils.createMesh(quad);
        this._material.initialize({ effectName: 'builtin-unlit', defines: { USE_TEXTURE: true } });
        const renderer = this._node.addComponent(MeshRenderer);
        renderer.mesh = this._mesh;
        renderer.setMaterial(this._material, 0);

        // Two translucent slices soften the edge where the mist crosses the rock.
        // The opaque walkable floor sits above both slices and occludes them.
        const radius = 100;
        const lower = -2.5;
        const upper = 0.65;
        this._mistMesh = utils.createMesh({
            positions: [
                -radius, lower, -radius, radius, lower, -radius,
                -radius, lower, radius, radius, lower, radius,
                -radius, upper, -radius, radius, upper, -radius,
                -radius, upper, radius, radius, upper, radius,
            ],
            indices: [0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7],
            uvs: [0.58, 0, 0.58, 0, 0.58, 0, 0.58, 0, 0.42, 0, 0.42, 0, 0.42, 0, 0.42, 0],
            minPos: { x: -radius, y: lower, z: -radius },
            maxPos: { x: radius, y: upper, z: radius },
        });
        this._mistMaterial.initialize({ effectAsset: mistEffect });
        this._mist = new Node('Dungeon mist');
        this._mist.layer = Layers.Enum.DEFAULT;
        this._mist.parent = _camera.node.parent;
        this._mist.active = false;
        const mistRenderer = this._mist.addComponent(MeshRenderer);
        mistRenderer.mesh = this._mistMesh;
        mistRenderer.setMaterial(this._mistMaterial, 0);
    }

    public async load (floor: number) {
        const chapter = getDungeonChapter(floor);
        const room = floor % FLOORS_PER_CHAPTER === 0 ? '-boss' : '';
        const path = `dungeon-backgrounds/${chapter.name}${room}/texture`;
        const request = ++this._request;
        if (path === this._path) return;

        const texture = await new Promise<Texture2D | null>(resolve => {
            resources.load(path, Texture2D, (error, asset) => {
                if (error) console.warn('Dungeon backdrop failed to load:', path, error.message);
                resolve(error ? null : asset);
            });
        });
        if (request !== this._request) return;

        this._path = texture ? path : '';
        this._texture = texture;
        this._node.active = Boolean(texture);
        this._mist.active = Boolean(texture);
        if (texture) {
            this._material.setProperty('mainTexture', texture);
            this._mistMaterial.setProperty('mistTint', chapter.mist);
            this.update();
        }
    }

    public update () {
        const texture = this._texture;
        if (!texture) return;

        const camera = this._camera;
        const aspect = camera.camera.width / camera.camera.height;
        if (!Number.isFinite(aspect) || aspect <= 0) return;

        const fovSize = 2 * BACKDROP_DISTANCE * Math.tan(camera.fov * Math.PI / 360);
        const height = camera.fovAxis === Camera.FOVAxis.VERTICAL ? fovSize : fovSize / aspect;
        const width = height * aspect;
        const imageAspect = texture.width / texture.height;
        const coverHeight = Math.max(height, width / imageAspect) * 1.18;
        const position = camera.node.position;
        const mistPosition = this._mist.position;
        if (mistPosition.x !== position.x || mistPosition.z !== position.z) {
            this._mist.setPosition(position.x, 0, position.z);
        }
        const driftX = clamp((position.x + position.z) * -0.003, -0.07, 0.07) * width;
        const driftY = clamp((position.x - position.z) * 0.0018, -0.07, 0.07) * height;

        const coverWidth = coverHeight * imageAspect;
        if (this._node.scale.x !== coverWidth || this._node.scale.y !== coverHeight) {
            this._node.setScale(coverWidth, coverHeight, 1);
        }
        const offset = this._node.position;
        if (offset.x !== driftX || offset.y !== driftY || offset.z !== -BACKDROP_DISTANCE) {
            this._node.setPosition(driftX, driftY, -BACKDROP_DISTANCE);
        }
    }

    public destroy () {
        this._request++;
        this._node.destroy();
        this._material.destroy();
        this._mesh.destroy();
        this._mist.destroy();
        this._mistMaterial.destroy();
        this._mistMesh.destroy();
    }
}
