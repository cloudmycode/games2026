import { AssetManager, EffectAsset, isValid, Texture2D } from 'cc';
import LevelBase from '../../core/levels/LevelBase';
import { PROP_SIZE } from './PropArtwork';
import { TRACK_ART } from './TrackArtwork';

interface LayerSpec {
    name: string;
    path: string;
    width: number;
    height: number;
    fit?: 'height' | 'contain';
    x?: number;
    y?: number;
    castShadow?: true;
}

export interface ArtworkLayer extends Omit<LayerSpec, 'path' | 'fit'> {
    texture: Texture2D;
}

export interface BoardCover extends ArtworkLayer {
    kind: 'bridge' | 'entrance';
    x: number;
    y: number;
    angle: number;
}

export interface TerrainOpening {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

export interface MapArtwork {
    terrain: Texture2D;
    opening: TerrainOpening;
    coast?: { effect: EffectAsset; mask: Texture2D };
    behindBalls: ArtworkLayer[];
    inFrontOfBalls: ArtworkLayer[];
    covers: BoardCover[];
}

interface MapArtworkLoad {
    retain(texture: Texture2D): boolean;
    retry(path: string, error: unknown): boolean;
}

type SharedArtwork = 'terrain' | 'launcher';
const sharedTextures = new Map<SharedArtwork, { path: string; texture: Texture2D }>();

export const JUNGLE_ART = 'portrait-level-01';

// Clear ground measured from the top-left corner of each uncropped painting.
const terrainOpenings: Readonly<Record<string, TerrainOpening>> = {
    jungle:   { left: 0.11, top: 0.145, right: 0.89, bottom: 0.87 },
    fossils:  { left: 0.12, top: 0.21, right: 0.88, bottom: 0.89 },
    temple:   { left: 0.06, top: 0.12, right: 0.94, bottom: 0.91 },
    coast:    { left: 0.11, top: 0.16, right: 0.90, bottom: 0.86 },
    frost:    { left: 0.10, top: 0.16, right: 0.90, bottom: 0.86 },
    volcano:  { left: 0.11, top: 0.16, right: 0.89, bottom: 0.86 },
    woodland: { left: 0.14, top: 0.16, right: 0.88, bottom: 0.85 },
    midnight: { left: 0.10, top: 0.17, right: 0.89, bottom: 0.88 },
};

const tunnelBed: LayerSpec = {
    name: 'Open log bed', path: JUNGLE_ART + '/tunnel-bed', width: 352 / 1.6875, height: 230 / 1.6875,
    x: (796 - 486) / 1.6875, y: (999 - 480) / 1.6875,
};
const tunnelRim: LayerSpec = {
    name: 'Tree tunnel rim', path: JUNGLE_ART + '/entrance', width: 264 / 2.25, height: 160 / 2.25,
    x: (1164 - 648) / 2.25, y: (1332 - 680) / 2.25,
};

export function loadTexture(bundle: AssetManager.Bundle, path: string): Promise<Texture2D> {
    return new Promise((resolve, reject) => {
        bundle.load(path + '/texture', Texture2D, (error, texture) => {
            if (error) reject(new Error(`${bundle.name}/${path}: ${error.message}`));
            else if (!isValid(texture, true) || !texture.width || !texture.height) {
                reject(new Error(`${bundle.name}/${path}: invalid texture`));
            }
            else resolve(texture);
        });
    });
}

async function loadCoastArtwork(bundle: AssetManager.Bundle, load: (path: string) => Promise<Texture2D>,
    read: <T>(path: string, request: () => Promise<T>) => Promise<T>): Promise<MapArtwork['coast']> {
    const path = 'theme-paintings/coast-track';
    const [mask, effect] = await Promise.all([
        load('theme-paintings/coast-mask'),
        read(path, () => new Promise<EffectAsset>((resolve, reject) => {
            bundle.load(path, EffectAsset, (error, asset) => {
                if (error) reject(new Error(`${bundle.name}/${path}: ${error.message}`));
                else resolve(asset);
            });
        })),
    ]);
    return { mask, effect };
}

function launcherLayers(level: number, theme: string, data: LevelBase): LayerSpec[] {
    const positions = data.shooterPos as [number, number][];
    const path = ['temple', 'volcano', 'woodland', 'midnight'].includes(theme)
        ? 'launcher-bases/' + theme
        : 'polished-props/pad-' + theme;
    const foundation = (name: string, [x, y]: [number, number], size: number): LayerSpec => ({
        name, path, width: size, height: size, x: 240 - y, y: 400 - x, fit: 'contain', castShadow: true,
    });
    if (data.shooterPosType === 2) {
        const [[start, y], [end]] = positions;
        return [
            {
                name: 'Launcher rail', path: `polished-props/rail${level}`,
                width: 56, fit: 'height', height: Math.abs(end - start) + 20, x: 240 - y, y: 400 - (start + end) / 2,
            },
            foundation('Launcher carriage', positions[0], 106),
        ];
    }
    const size = positions.length === 1 ? 136 : 126;
    return positions.map((position, index) => foundation(`Launcher pad ${index + 1}`, position, size));
}

export async function loadMapArtwork(bundle: AssetManager.Bundle, level: number, data: LevelBase,
    options: MapArtworkLoad): Promise<MapArtwork> {
    const read = async <T>(path: string, request: () => Promise<T>): Promise<T> => {
        try {
            return await request();
        } catch (error) {
            if (!options.retry(path, error)) throw error;
            await new Promise<void>(resolve => setTimeout(resolve, 300));
            return request();
        }
    };
    const load = async (path: string, slot?: SharedArtwork): Promise<Texture2D> => {
        const cached = slot && sharedTextures.get(slot);
        const texture = cached?.path === path && isValid(cached.texture, true)
            ? cached.texture : await read(path, () => loadTexture(bundle, path));
        if (options.retain(texture) && slot) {
            // Keep only the current terrain and launcher foundation across round transitions.
            const previous = sharedTextures.get(slot);
            if (previous?.texture !== texture) {
                texture.addRef();
                sharedTextures.set(slot, { path, texture });
                if (isValid(previous?.texture, true)) previous.texture.decRef();
            }
        }
        return texture;
    };
    const { theme, x, y, width, height } = TRACK_ART[level - 1];
    const behind: LayerSpec[] = [
        ...launcherLayers(level, theme, data),
        ...(level === 1 ? [tunnelBed] : []),
        { name: 'Portrait track', path: `theme-tracks/track${level}`, x, y, width, height },
    ];
    const foreground = level === 1 ? [tunnelRim] : [];
    const layer = async ({ path, fit, ...placement }: LayerSpec): Promise<ArtworkLayer> => {
        const texture = await load(path, fit === 'contain' && placement.castShadow ? 'launcher' : undefined);
        if (fit === 'height') {
            return { ...placement, width: placement.height * texture.width / texture.height, texture };
        }
        if (fit === 'contain') {
            const scale = Math.min(placement.width / texture.width, placement.height / texture.height);
            return { ...placement, width: texture.width * scale, height: texture.height * scale, texture };
        }
        return { ...placement, texture };
    };
    const cover = async (kind: BoardCover['kind'], config: [string, number, number, number?]): Promise<BoardCover> => {
        const [source, left, top, rotation] = config;
        const name = source.slice(source.lastIndexOf('/') + 1);
        const [width, height] = PROP_SIZE[name];
        const texture = await load(`polished-props/${name}`);
        return { kind, name, texture, width, height, x: left - 400, y: 240 - top, angle: rotation ?? 0 };
    };
    const [terrain, behindBalls, inFrontOfBalls, covers, coast] = await Promise.all([
        load(`theme-paintings/${theme === 'coast' ? 'coast-shoreline' : theme}`, 'terrain'),
        Promise.all(behind.map(layer)),
        Promise.all(foreground.map(layer)),
        Promise.all([
            ...Array.from({ length: data.decorationCount }, (_, index) => cover('bridge', data['decoration' + (index + 1)])),
            ...Array.from({ length: data.entryCount }, (_, index) => cover('entrance', data['entryInfo' + (index + 1)])),
        ]),
        theme === 'coast' ? loadCoastArtwork(bundle, load, read) : undefined,
    ]);
    return { terrain, opening: terrainOpenings[theme], behindBalls, inFrontOfBalls, covers, coast };
}
