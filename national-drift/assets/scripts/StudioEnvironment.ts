import { ImageAsset, Texture2D, TextureCube } from 'cc';

// A small original softbox environment supplies readable metal reflections without a sky background.
export function studioEnvironment(): { texture: TextureCube; images: ImageAsset[] } {
    const images: ImageAsset[] = [], texture = new TextureCube('Weapon softbox environment');
    const levels: Array<{ front: ImageAsset; back: ImageAsset; left: ImageAsset; right: ImageAsset; top: ImageAsset; bottom: ImageAsset }> = [];
    for (let level = 0, size = 32; size >= 1; level++, size = Math.floor(size / 2)) {
        const face = (side: number): ImageAsset => {
            const data = new Uint8Array(size * size * 4);
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
                const u = (x + .5) / size, v = (y + .5) / size;
                const blur = .065 + level * .04;
                const strip = Math.exp(-Math.pow((u - (side % 2 ? .32 : .63)) / blur, 2))
                    * Math.exp(-Math.pow((v - .40) / (.42 + level * .06), 4));
                const overhead = side === 2 ? 120 : side === 3 ? 13 : 38;
                const brightness = overhead + 120 * (1 - v) + strip * 120;
                const offset = (y * size + x) * 4;
                data[offset] = Math.min(255, brightness * (side === 0 ? 1.08 : .94));
                data[offset + 1] = Math.min(255, brightness);
                data[offset + 2] = Math.min(255, brightness * (side === 1 ? 1.16 : 1.02));
                data[offset + 3] = 255;
            }
            const image = new ImageAsset({ _data: data, width: size, height: size,
                format: Texture2D.PixelFormat.RGBA8888, _compressed: false });
            images.push(image); return image;
        };
        levels.push({ right: face(0), left: face(1), top: face(2), bottom: face(3), front: face(4), back: face(5) });
    }
    texture.setFilters(TextureCube.Filter.LINEAR, TextureCube.Filter.LINEAR);
    texture.setMipFilter(TextureCube.Filter.LINEAR);
    texture.mipmaps = levels;
    return { texture, images };
}
