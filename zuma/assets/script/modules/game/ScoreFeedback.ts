import * as cc from '../../migration/Creator2D';
import { gameLanguage } from '../../ui/GameLanguage';
import { createUiChild } from '../../ui/PortraitLayout';
import FeedbackArtwork, { StreakKind } from './FeedbackArtwork';

type FeedbackKind = StreakKind | 'score' | 'bonus';

function addSprite(parent: cc.Node, name: string, frame?: cc.SpriteFrame, width = 0, height = 0): cc.Sprite {
    const node = createUiChild(parent, name);
    const sprite = node.addComponent(cc.Sprite);
    sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = frame ?? null;
    node.getComponent(cc.UITransform).setContentSize(width, height);
    return sprite;
}

function drawNumber(row: cc.Node, value: string, height: number, color = cc.Color.WHITE): number {
    const advance = height * 0.57;
    const width = advance * value.length;
    for (let i = 0; i < value.length; i++) {
        const sprite = row.children[i]?.getComponent(cc.Sprite) ?? addSprite(row, 'Score glyph');
        sprite.node.active = true;
        sprite.spriteFrame = FeedbackArtwork.glyphs[value[i]];
        sprite.color = color;
        sprite.node.setPosition((i + 0.5) * advance - width / 2, 0, 0);
        sprite.node.getComponent(cc.UITransform).setContentSize(height * 80 / 112, height);
    }
    for (let i = value.length; i < row.children.length; i++) row.children[i].active = false;
    return width;
}

export default class ScoreFeedback {
    private readonly points: cc.Node;
    private readonly heading?: cc.Sprite;
    private readonly multiplier?: cc.Node;
    private readonly spark?: cc.Sprite;
    private readonly streak: boolean;

    constructor(private readonly root: cc.Node, private readonly kind: FeedbackKind) {
        this.streak = kind === 'combo' || kind === 'chain';
        if (this.streak) {
            addSprite(root, 'Streak backing', FeedbackArtwork.streakBand, 184, 42).node.setPosition(0, 19);
            this.heading = addSprite(root, 'Streak title');
            this.multiplier = createUiChild(root, 'Streak multiplier');
        }
        this.points = createUiChild(root, 'Points');
        if (this.streak) this.points.setPosition(0, -17);
        if (kind === 'bonus') this.spark = addSprite(root, 'Bonus glint', FeedbackArtwork.spark, 26, 26);
    }

    setValue(score: number, ballColor?: cc.Color, count?: number): void {
        const tint = ballColor ? cc.Color.lerp(new cc.Color(), cc.Color.WHITE, ballColor, 0.22) : cc.Color.WHITE;
        const height = this.kind === 'bonus' ? 55 : this.streak ? 42 : 47;
        const width = drawNumber(this.points, '+' + score, height, tint);
        this.spark?.node.setPosition(width / 2 + 7, 11);
        if (this.heading && this.multiplier) {
            const frame = FeedbackArtwork.headings[this.kind as StreakKind][gameLanguage()];
            const titleWidth = frame.rect.width / frame.rect.height * 35;
            const countWidth = drawNumber(this.multiplier, '×' + count, 35, tint);
            this.heading.spriteFrame = frame;
            this.heading.node.getComponent(cc.UITransform).setContentSize(titleWidth, 35);
            this.heading.node.setPosition(-countWidth / 2 - 1, 19);
            this.multiplier.setPosition(titleWidth / 2 + 1, 19);
        }
    }

    play(rise: number, recycle: () => void, delay = 0, onAppear?: () => void): void {
        const node = this.root;
        const duration = this.streak ? 1.23 : 0.91;
        const fadeOut = this.streak ? 0.37 : 0.32;
        node.stopAllActions();
        node.opacity = 0;
        node.setScale(0.78, 0.78, 1);
        cc.tween(node)
            .delay(delay)
            .call(() => onAppear?.())
            .parallel(
                cc.tween<cc.Node>().to(duration, { y: node.y + rise }, { easing: 'quadOut' }),
                cc.tween<cc.Node>().to(0.15, { scale: new cc.Vec3(1.06, 1.06, 1) }, { easing: 'cubicOut' })
                    .to(0.13, { scale: new cc.Vec3(1, 1, 1) }, { easing: 'quadOut' }),
                cc.tween<cc.Node>().to(0.10, { opacity: 255 }).delay(duration - fadeOut - 0.10)
                    .to(fadeOut, { opacity: 0 }, { easing: 'quadIn' }),
            )
            .call(recycle)
            .start();
    }
}
