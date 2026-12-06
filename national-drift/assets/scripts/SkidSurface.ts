import { Color, Layers, Material, Mesh, MeshRenderer, Node, Texture2D, utils } from 'cc';
import { clamp } from './HarborTrack';

interface SkidTile {
    node: Node;
    texture: Texture2D;
    material: Material;
    pixels: Uint8Array;
}

const tileSize = 16;
const textureSize = 256;
const gutter = 1;
const texelSize = tileSize / (textureSize - 2 * gutter);
const tireRadius = .15;
const stampReach = tireRadius + texelSize / 2;
const skidY = .087;
const skidAlpha = 184;

export class SkidSurface {
    private readonly tiles = new Map<string, SkidTile>();
    private readonly dirty = new Set<SkidTile>();
    private readonly mesh: Mesh;

    constructor(private readonly parent: Node) {
        const lo = gutter / textureSize;
        const hi = 1 - lo;
        this.mesh = utils.createMesh({
            positions: [0, skidY, 0, 0, skidY, tileSize, tileSize, skidY, tileSize, tileSize, skidY, 0],
            uvs: [lo, lo, lo, hi, hi, hi, hi, lo],
            indices: [0, 1, 2, 0, 2, 3],
        }, undefined, { calculateBounds: true });
    }

    addStroke(ax: number, az: number, bx: number, bz: number): void {
        const left = Math.min(ax, bx) - stampReach;
        const right = Math.max(ax, bx) + stampReach;
        const top = Math.min(az, bz) - stampReach;
        const bottom = Math.max(az, bz) + stampReach;
        const dx = bx - ax;
        const dz = bz - az;
        const lengthSquared = dx * dx + dz * dz;
        if (lengthSquared === 0) return;

        for (let tz = Math.floor((top - texelSize) / tileSize); tz <= Math.floor((bottom + texelSize) / tileSize); tz++) {
            const originZ = tz * tileSize - texelSize;
            const firstRow = Math.max(0, Math.ceil((top - originZ) / texelSize - .5));
            const lastRow = Math.min(textureSize - 1, Math.floor((bottom - originZ) / texelSize - .5));
            for (let tx = Math.floor((left - texelSize) / tileSize); tx <= Math.floor((right + texelSize) / tileSize); tx++) {
                const originX = tx * tileSize - texelSize;
                const firstColumn = Math.max(0, Math.ceil((left - originX) / texelSize - .5));
                const lastColumn = Math.min(textureSize - 1, Math.floor((right - originX) / texelSize - .5));
                let tile = this.tiles.get(tx + ':' + tz);
                for (let row = firstRow; row <= lastRow; row++) {
                    const z = originZ + (row + .5) * texelSize;
                    for (let column = firstColumn; column <= lastColumn; column++) {
                        const x = originX + (column + .5) * texelSize;
                        const t = clamp(((x - ax) * dx + (z - az) * dz) / lengthSquared, 0, 1);
                        const distance = Math.hypot(x - ax - t * dx, z - az - t * dz);
                        const alpha = Math.round(skidAlpha * clamp((stampReach - distance) / texelSize, 0, 1));
                        if (alpha === 0) continue;

                        if (!tile) tile = this.createTile(tx, tz);
                        const index = (row * textureSize + column) * 4 + 3;
                        // The road only accumulates rubber. Another pass cannot lighten the existing mark.
                        if (alpha > tile.pixels[index]) {
                            tile.pixels[index] = alpha;
                            this.dirty.add(tile);
                        }
                    }
                }
            }
        }
    }

    flush(): void {
        for (const tile of this.dirty) {
            tile.texture.uploadData(tile.pixels);
            tile.node.active = true;
        }
        this.dirty.clear();
    }

    clear(): void {
        for (const tile of this.tiles.values()) {
            tile.node.destroy();
            tile.material.destroy();
            tile.texture.destroy();
        }
        this.tiles.clear();
        this.dirty.clear();
    }

    destroy(): void {
        this.clear();
        this.mesh.destroy();
    }

    private createTile(x: number, z: number): SkidTile {
        const pixels = new Uint8Array(textureSize * textureSize * 4);
        for (let i = 0; i < pixels.length; i += 4) {
            pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
        }

        const texture = new Texture2D();
        texture.reset({ width: textureSize, height: textureSize, format: Texture2D.PixelFormat.RGBA8888 });
        texture.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE, Texture2D.WrapMode.CLAMP_TO_EDGE);
        texture.setFilters(Texture2D.Filter.LINEAR, Texture2D.Filter.LINEAR);

        const material = new Material();
        material.initialize({ effectName: 'builtin-unlit', technique: 3, defines: { USE_TEXTURE: true } });
        material.setProperty('mainColor', new Color('#29342f'));
        material.setProperty('mainTexture', texture);

        const node = new Node('Road tire marks');
        node.active = false;
        node.layer = Layers.Enum.DEFAULT;
        node.setPosition(x * tileSize, 0, z * tileSize);
        this.parent.addChild(node);
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = this.mesh;
        renderer.setMaterial(material, 0);

        const tile = { node, texture, material, pixels };
        this.tiles.set(x + ':' + z, tile);
        return tile;
    }
}
