import * as cc from "../../migration/Creator2D";
import { FrameAnimation } from "../../core/component/FrameAnimation";
import FeedbackArtwork from './FeedbackArtwork';
import { JUNGLE_ART, loadTexture } from './MapArtwork';

export default class AnimationHelper {
    private static loading?: Promise<void>;
    private static readonly bundleLoads = new Map<string, Promise<cc.AssetManager.Bundle>>();
    private static readonly rollingLoads = new Map<number, Promise<void>>();
    private static powerUps: cc.SpriteFrame[];
    public static deviceArt: {
        launcherIdle: cc.SpriteFrame;
        launcherFire: cc.SpriteFrame;
        goal: cc.SpriteFrame;
        goalRim: cc.SpriteFrame;
    };

    public static loadBundle(name: 'map' | 'texture'): Promise<cc.AssetManager.Bundle> {
        const loaded = cc.assetManager.getBundle(name);
        if (loaded) return Promise.resolve(loaded);
        const pending = this.bundleLoads.get(name);
        if (pending) return pending;
        const load = new Promise<cc.AssetManager.Bundle>((resolve, reject) => {
            cc.assetManager.loadBundle(name, (error, bundle) => {
                this.bundleLoads.delete(name);
                if (error) reject(error);
                else resolve(bundle);
            });
        });
        this.bundleLoads.set(name, load);
        return load;
    }

    public static ballColorCount(level: number): number {
        if (level === 79 || level <= 10) return 4;
        return level <= 24 ? 5 : 6;
    }

    public static async prepareGameplay(map: cc.AssetManager.Bundle, colorCount: number): Promise<void> {
        this.loading ??= this.loadCommonArtwork(map).catch(error => {
            this.loading = undefined;
            throw error;
        });
        const marbles = Array.from({ length: colorCount }, (_, i) => this.loadMarble(map, i + 1));
        await Promise.all([this.loading, ...marbles]);
    }

    private static loadMarble(map: cc.AssetManager.Bundle, color: number): Promise<void> {
        const cached = this.rollingLoads.get(color);
        if (cached) return cached;
        const load = loadTexture(map, `${JUNGLE_ART}/ball${color}`)
            .then(texture => this.registerRollingFrames(texture, 'move' + color, 108))
            .catch(error => {
                this.rollingLoads.delete(color);
                throw error;
            });
        this.rollingLoads.set(color, load);
        return load;
    }

    private static async loadCommonArtwork(map: cc.AssetManager.Bundle): Promise<void> {
        const atlasNames = { blast: 'blastEffect', arrow: 'fireArrow', lightball: 'clearAni', light: 'lightAni', bomb: 'bombAni' };
        const atlasLengths = { blast: 10, arrow: 4, lightball: 4, light: 6, bomb: 13 };
        const loadAtlases = this.loadBundle('texture').then(bundle => Promise.all(Object.keys(atlasNames).map(name =>
            new Promise<[string, cc.SpriteAtlas]>((resolve, reject) => {
                bundle.load('atlas/' + name, cc.SpriteAtlas, (error, atlas) => error ? reject(error) : resolve([name, atlas]));
            }),
        )));
        const [[powerUps, launcherIdle, launcherFire, goal, goalRim], feedback, atlases] = await Promise.all([
            Promise.all(['power-ups', 'launcher-idle', 'launcher-fire', 'frog-goal', 'frog-goal-rim']
                .map(name => loadTexture(map, `${JUNGLE_ART}/${name}`))),
            loadTexture(cc.resources, 'gameplay-ui/feedback'),
            loadAtlases,
        ]);
        this.initPowerUps(powerUps);
        this.deviceArt = {
            launcherIdle: cc.makeSpriteFrame(launcherIdle),
            launcherFire: cc.makeSpriteFrame(launcherFire),
            goal: cc.makeSpriteFrame(goal),
            goalRim: cc.makeSpriteFrame(goalRim),
        };
        
        for (const [name, atlas] of atlases) {
            FrameAnimation.createAnimation(this.aniUrls(atlas, name, atlasLengths[name]), atlasNames[name]);
        }
        FeedbackArtwork.init(feedback);
    }

    private static initPowerUps(texture: cc.Texture2D): void {
        const size = 108;
        const stride = size + 4;
        this.powerUps = Array.from({ length: 9 }, (_, prop) => {
            const frame = cc.makeSpriteFrame(texture, cc.rect(prop * stride + 2, 2, size, size));
            frame.packable = false;
            return frame;
        });
    }

    public static getPowerUp(prop: number): cc.SpriteFrame | undefined {
        return this.powerUps[prop - 1];
    }

    private static registerRollingFrames(texture: cc.Texture2D, name: string, frameSize: number): void {
        const columns = 13;
        const padding = 2;
        const stride = frameSize + 2 * padding;
        const frames: cc.SpriteFrame[] = [];
        for (let i = 0; i < 120; i++) {
            const x = i % columns * stride + padding;
            const y = Math.floor(i / columns) * stride + padding;
            frames.push(cc.makeSpriteFrame(texture, cc.rect(x, y, frameSize, frameSize)));
        }
        FrameAnimation.createAnimation(frames, name);
    }

    private static aniUrls(atlas: cc.SpriteAtlas, aniName: string, length: number): any {
        var frames: any = [];
        for (var i: number = 1; i <= length; i++) {
            //动画资源路径要和动画图集打包前的资源命名对应起来
            let res = atlas.getSpriteFrame(aniName + i)
            frames.push(res);
            if (res == null) {
                cc.warn(aniName, 'error')
            }
        }
        return frames;
    }
}
