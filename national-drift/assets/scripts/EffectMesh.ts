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
    private readonly min = new Vec3();
    private readonly max = new Vec3();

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
        // Native invokes onLoad as soon as an active component is attached.
        // Bind a complete mesh/material before allowing that first model creation.
        node.active = false;
        node.layer = layer;
        parent.addChild(node);
        this.renderer = node.addComponent(MeshRenderer);
        this.renderer.mesh = this.mesh;
        this.renderer.setMaterial(this.material, 0);
        node.active = true;
        this.renderer.enabled = false;
    }

    begin(): void {
        this.vertices = this.indexCount = 0;
        this.min.set(Infinity, Infinity, Infinity);
        this.max.set(-Infinity, -Infinity, -Infinity);
    }

    vertex(x: number, y: number, z: number, alpha: number, color?: readonly number[]): number {
        const index = this.vertices++;
        const offset = index * 3;
        this.positions[offset] = x;
        this.positions[offset + 1] = y;
        this.positions[offset + 2] = z;
        this.min.x = Math.min(this.min.x, x); this.min.y = Math.min(this.min.y, y); this.min.z = Math.min(this.min.z, z);
        this.max.x = Math.max(this.max.x, x); this.max.y = Math.max(this.max.y, y); this.max.z = Math.max(this.max.z, z);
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
        if (this.indexCount === 0) { this.renderer.enabled = false; return; }
        this.mesh.updateSubMesh(0, {
            positions: this.positions.subarray(0, this.vertices * 3),
            colors: this.colors.subarray(0, this.vertices * 4),
            indices16: this.indices.subarray(0, this.indexCount),
            minPos: this.min,
            maxPos: this.max,
        });
        this.renderer.enabled = true;
        this.renderer.onGeometryChanged();
    }

    destroy(): void {
        this.mesh.destroy();
        this.material.destroy();
    }
}
