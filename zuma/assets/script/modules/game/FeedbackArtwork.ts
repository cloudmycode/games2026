import { Rect, SpriteFrame, Texture2D } from 'cc';
import { FrameAnimation } from '../../core/component/FrameAnimation';
import { makeSpriteFrame } from '../../migration/Creator2D';
import { GameLanguage } from '../../ui/GameLanguage';

export type StreakKind = 'combo' | 'chain';

export default class FeedbackArtwork {
    static guideHead: SpriteFrame;
    static guideTrail: SpriteFrame;
    static spark: SpriteFrame;
    static propGlow: SpriteFrame;
    static streakBand: SpriteFrame;
    static glyphs: Record<string, SpriteFrame>;
    static headings: Record<StreakKind, Record<GameLanguage, SpriteFrame>>;

    static init(texture: Texture2D): void {
        const frame = (name: string, x: number, y: number, width: number, height: number): SpriteFrame => {
            const region = makeSpriteFrame(texture, new Rect(x, y, width, height));
            region.name = name;
            region.packable = false;
            return region;
        };

        this.glyphs = Object.fromEntries(Array.from('0123456789+×', (glyph, i) =>
            [glyph, frame(glyph, i * 80, 0, 80, 112)]));
        this.headings = {
            combo: { zh: frame('连消', 0, 120, 192, 96), en: frame('COMBO', 192, 120, 296, 96) },
            chain: { zh: frame('连击', 488, 120, 192, 96), en: frame('CHAIN', 680, 120, 296, 96) },
        };
        this.guideHead = frame('Guide head', 0, 224, 192, 192);
        this.guideTrail = frame('Guide trail', 192, 224, 192, 192);
        this.spark = frame('Gold glint', 384, 224, 192, 192);
        this.propGlow = frame('Power-up icon glow', 576, 224, 192, 192);
        this.streakBand = frame('Streak band', 0, 424, 640, 144);
        const chargeFrames = Array.from({ length: 6 }, (_, index) => frame(
            'Lightning charge ' + (index + 1), 792 + index % 2 * 112,
            224 + Math.floor(index / 2) * 112, 104, 104,
        ));
        FrameAnimation.createAnimation(chargeFrames, 'lightCharge');
    }
}
