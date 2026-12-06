import { Color, Layers, Material, Mesh, MeshRenderer, Node, utils, Vec3 } from 'cc';

export class EffectMesh {
    private readonly positions: Float32Array;
    private readonly colors: Float32Array;
    private readonly indices: Uint16Array;
    private readonly mesh: Mesh;
    private readonly material: Material;
    private readonly renderer: MeshRenderer;
    private vertices = 0;
    private indexCount = 0;

    constructor(parent: Node, name: string, vertexLimit: number, indexLimit: number, color: string,
        additive = false, layer = Layers.Enum.DEFAULT) {
        // Cocos cannot initialize an InputAssembler with no vertex buffers.
        vertexLimit = Math.max(3, vertexLimit);
        indexLimit = Math.max(3, indexLimit);
        this.positions = new Float32Array(vertexLimit * 3);
        this.colors = new Float32Array(vertexLimit * 4).fill(1);
        this.indices = new Uint16Array(indexLimit);
        this.mesh = utils.MeshUtils.createDynamicMesh(0, {
            positions: this.positions.subarray(0, 3),
            colors: this.colors.subarray(0, 4),
            indices16: this.indices.subarray(0, 3),
            minPos: new Vec3(-80, 0, -55),
            maxPos: new Vec3(80, 3, 55),
        }, undefined, { maxSubMeshes: 1, maxSubMeshVertices: vertexLimit, maxSubMeshIndices: indexLimit });

        this.material = new Material();
        this.material.initialize({ effectName: 'builtin-unlit', technique: additive ? 2 : 3, defines: { USE_VERTEX_COLOR: true } });
        this.material.setProperty('mainColor', new Color(color));

        const node = new Node(name);
        node.layer = layer;
        parent.addChild(node);
        this.renderer = node.addComponent(MeshRenderer);
        this.renderer.enabled = false;
        this.renderer.mesh = this.mesh;
        this.renderer.setMaterial(this.material, 0);
        this.renderer.enabled = false;
    }

    begin(): void {
        this.vertices = this.indexCount = 0;
    }

    vertex(x: number, y: number, z: number, alpha: number, color?: readonly number[]): number {
        const index = this.vertices++;
        const offset = index * 3;
        this.positions[offset] = x;
        this.positions[offset + 1] = y;
        this.positions[offset + 2] = z;
        const channel = index * 4;
        if (color) {
            this.colors[channel] = color[0];
            this.colors[channel + 1] = color[1];
            this.colors[channel + 2] = color[2];
        }
        this.colors[channel + 3] = alpha;
        return index;
    }

    triangle(a: number, b: number, c: number): void {
        this.indices[this.indexCount++] = a;
        this.indices[this.indexCount++] = b;
        this.indices[this.indexCount++] = c;
    }

    flush(): void {
        this.renderer.enabled = this.indexCount > 0;
        if (this.indexCount === 0) return;
        this.mesh.updateSubMesh(0, {
            positions: this.positions.subarray(0, this.vertices * 3),
            colors: this.colors.subarray(0, this.vertices * 4),
            indices16: this.indices.subarray(0, this.indexCount),
        });
        this.renderer.onGeometryChanged();
    }

    destroy(): void {
        this.mesh.destroy();
        this.material.destroy();
    }
}
