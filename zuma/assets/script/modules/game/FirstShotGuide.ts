import { Color, Graphics, isValid, Label, Mask, Node, Rect, Sprite, SpriteFrame, Texture2D, tween, Tween, UIOpacity, UITransform, Vec2, Vec3 } from 'cc';
import { makeSpriteFrame } from '../../migration/Creator2D';
import { gameText } from '../../ui/GameLanguage';
import { DARK_JADE, dialogButton, skinLabel, skinSprite } from '../../ui/GamePanelSkin';
import { createUiChild, makeLabel, PlayViewport } from '../../ui/PortraitLayout';

const TAP_RADIUS = 32;
const CAPTION_HALF_WIDTH = 174;
const CAPTION_HALF_HEIGHT = 48;
const READY_HALF_HEIGHT = 64;
const MARKER_CLEARANCE = 40;
const RING_GOLD = new Color(255, 224, 148);
const JADE_REGION = new Rect(34, 95, 664, 121);
const GOLD_REGION = new Rect(267, 244, 320, 78);

function plate(graphics: Graphics, x: number, y: number, corner: number, color: Color): void {
    graphics.fillColor = color;
    graphics.moveTo(-x + corner, y);
    graphics.lineTo(x - corner, y);
    graphics.lineTo(x, y - corner);
    graphics.lineTo(x, -y + corner);
    graphics.lineTo(x - corner, -y);
    graphics.lineTo(-x + corner, -y);
    graphics.lineTo(-x, -y + corner);
    graphics.lineTo(-x, y - corner);
    graphics.close();
    graphics.fill();
}

export type GuideShot = 'match' | 'bomb';

export default class FirstShotGuide {
    public readonly node: Node;
    private readonly marks: Node;
    private readonly caption: Node;
    private readonly captionOpacity: UIOpacity;
    private readonly stoneFrame: SpriteFrame;
    private readonly stoneMask: Mask;
    private readonly stoneSurface: UITransform;
    private readonly inlay: Graphics;
    private readonly seal: Node;
    private readonly sealArt: Graphics;
    private readonly stepCount: Label;
    private readonly action: Label;
    private readonly rule: Label;
    private readonly hand: Node;
    private readonly pulse: Node;
    private readonly pulseOpacity: UIOpacity;

    constructor(container: Node, parent: Node, origin: Vec2, public readonly aim: Vec2,
        private readonly partner: Vec2, public readonly step: GuideShot, stone: Texture2D) {
        this.node = createUiChild(parent, 'First shot guide');
        this.marks = createUiChild(this.node, 'Guide markers');
        const from = container.getComponent(UITransform);
        const to = parent.getComponent(UITransform);
        const project = (point: Vec2) => to.convertToNodeSpaceAR(from.convertToWorldSpaceAR(new Vec3(point.x, point.y, 0)));
        const target = project(aim);
        this.drawMarks(project(origin), target, project(partner));

        this.pulse = createUiChild(this.marks, 'Target pulse');
        this.pulse.setPosition(target);
        this.pulseOpacity = this.pulse.addComponent(UIOpacity);
        const pulse = this.pulse.addComponent(Graphics);
        pulse.lineWidth = 2;
        pulse.strokeColor = RING_GOLD;
        pulse.circle(0, 0, 25);
        pulse.stroke();
        tween(this.pulse).repeatForever(tween<Node>()
            .set({ scale: new Vec3(1, 1, 1) })
            .to(0.82, { scale: new Vec3(1.48, 1.48, 1) }, { easing: 'quadOut' })
            .delay(0.18)).start();
        tween(this.pulseOpacity).repeatForever(tween<UIOpacity>()
            .set({ opacity: 220 }).to(0.82, { opacity: 0 }).delay(0.18)).start();

        this.hand = createUiChild(this.marks, 'Tap hand');
        this.drawHand(target);
        this.caption = createUiChild(this.node, 'First shot caption');
        this.captionOpacity = this.caption.addComponent(UIOpacity);
        this.caption.addComponent(Graphics);
        const bomb = step === 'bomb';
        this.stoneFrame = makeSpriteFrame(stone, JADE_REGION);
        this.stoneFrame.packable = false;
        this.caption.once(Node.EventType.NODE_DESTROYED, () => this.stoneFrame.destroy());
        const inset = createUiChild(this.caption, 'Jade inset');
        this.stoneMask = inset.addComponent(Mask);
        this.stoneMask.type = Mask.Type.GRAPHICS_STENCIL;
        const surface = skinSprite(inset, 'Jade texture', this.stoneFrame);
        surface.getComponent(Sprite).sizeMode = Sprite.SizeMode.CUSTOM;
        this.stoneSurface = surface.getComponent(UITransform);
        this.inlay = createUiChild(this.caption, 'Guide gold inlay').addComponent(Graphics);
        this.seal = createUiChild(this.caption, 'Guide step seal');
        this.sealArt = this.seal.addComponent(Graphics);
        this.stepCount = skinLabel(this.seal, 'Guide step count', bomb ? '2/2' : '1/2', 16, 0, 0);
        this.action = skinLabel(this.caption, 'Guide action',
            bomb ? gameText('点击高亮的炸弹球', 'Tap the bomb ball') : gameText('点击高亮的球', 'Tap the marked ball'),
            30, 0, 12);
        this.rule = makeLabel(this.caption, 'Match rule',
            bomb ? gameText('消除它会炸开附近的球', 'Match it to blast nearby balls')
                : gameText('3 颗同色球连在一起就会消除', 'Match 3 balls of the same color'),
            21, new Color(234, 237, 206));
        this.rule.node.setPosition(0, -24, 0);
        this.drawCaption(CAPTION_HALF_HEIGHT);
        this.revealCaption();
    }

    public hitTest(point: { x: number; y: number }): boolean {
        if (!this.node.active || !this.marks.active) return false;
        const { x, y } = point;
        return Math.hypot(x - this.aim.x, y - this.aim.y) <= TAP_RADIUS ||
            Math.hypot(x - this.partner.x, y - this.partner.y) <= TAP_RADIUS;
    }

    public showReady(onStart: () => void): void {
        this.marks.active = false;
        this.action.string = gameText('炸弹已引爆', 'Bomb triggered');
        this.action.node.setPosition(0, 25, 0);
        this.rule.node.active = false;
        this.stepCount.node.active = false;
        this.drawCaption(READY_HALF_HEIGHT);

        const button = dialogButton(this.caption, 'Start game', 0, -25, 204, 56, onStart,
            this.stoneFrame, GOLD_REGION, true);
        skinLabel(button, 'Start game label', gameText('开始游戏', 'Start game'), 24, 0, 0, DARK_JADE);
        this.node.active = true;
        this.revealCaption();
    }

    public layout(viewport: PlayViewport): void {
        const { position, scale } = this.node.parent;
        const { centerX, top, bottom, uiScale } = viewport;
        const targetX = position.x + this.pulse.position.x * scale.x;
        const clearHalfWidth = Math.abs(centerX - targetX) - MARKER_CLEARANCE * scale.x;
        const maxScale = Math.max(uiScale * 0.8, clearHalfWidth / CAPTION_HALF_WIDTH);
        const captionScale = Math.min(uiScale, maxScale) / scale.x;
        const centerY = (top + bottom) / 2;
        this.caption.setScale(captionScale, captionScale, 1);
        this.caption.setPosition((centerX - position.x) / scale.x, (centerY - position.y) / scale.y, 0);
    }

    private drawMarks(origin: Vec3, target: Vec3, neighbor: Vec3): void {
        const marks = this.marks.addComponent(Graphics);
        const distance = Vec3.distance(target, origin);
        marks.fillColor = new Color(255, 230, 161, 225);
        for (let offset = 56; offset < distance - 33; offset += 14) {
            const ratio = offset / distance;
            marks.circle(origin.x + (target.x - origin.x) * ratio, origin.y + (target.y - origin.y) * ratio, 2.5);
        }
        marks.fill();
        marks.strokeColor = new Color(255, 220, 139, 185);
        marks.lineWidth = 2;
        marks.circle(neighbor.x, neighbor.y, 22);
        marks.stroke();
        marks.strokeColor = RING_GOLD;
        marks.lineWidth = 3;
        marks.circle(target.x, target.y, 24);
        marks.stroke();
    }

    private drawHand(target: Vec3): void {
        const rest = new Vec3(target.x + 12, target.y - 16, 0);
        this.hand.setPosition(rest);
        this.hand.angle = 28;
        const hand = this.hand.addComponent(Graphics);
        hand.fillColor = new Color(255, 247, 221);
        hand.strokeColor = new Color(38, 27, 15);
        hand.lineWidth = 2.5;
        hand.moveTo(-5, -21);
        hand.bezierCurveTo(-8, -19, -12, -13, -16, -8);
        hand.bezierCurveTo(-20, -2, -14, 2, -10, -1);
        hand.lineTo(-5, -6);
        hand.lineTo(-5, 14);
        hand.bezierCurveTo(-5, 21, 4, 21, 4, 14);
        hand.lineTo(4, 4);
        hand.bezierCurveTo(7, 7, 11, 5, 11, 2);
        hand.bezierCurveTo(15, 4, 18, 1, 18, -2);
        hand.bezierCurveTo(22, -2, 24, -5, 23, -9);
        hand.bezierCurveTo(23, -15, 20, -19, 16, -21);
        hand.close();
        hand.fill();
        hand.stroke();
        tween(this.hand).repeatForever(tween<Node>()
            .to(0.32, { position: new Vec3(target.x + 5, target.y - 11, 0) }, { easing: 'quadInOut' })
            .to(0.4, { position: rest }, { easing: 'quadInOut' })
            .delay(0.28)).start();
    }

    private drawCaption(halfHeight: number): void {
        const x = CAPTION_HALF_WIDTH;
        const background = this.caption.getComponent(Graphics);
        background.clear();
        plate(background, x + 1, halfHeight + 2, 15, new Color(7, 22, 14, 225));
        plate(background, x, halfHeight, 15, new Color(89, 51, 17));
        plate(background, x - 2, halfHeight - 2, 14, new Color(223, 170, 75));
        plate(background, x - 5, halfHeight - 5, 12, new Color(55, 43, 18));
        plate(background, x - 7, halfHeight - 7, 11, new Color(25, 73, 44));

        const mask = this.stoneMask.subComp as Graphics;
        mask.clear();
        plate(mask, x - 8, halfHeight - 8, 10, Color.WHITE);
        this.stoneSurface.setContentSize((x - 8) * 2, (halfHeight - 8) * 2);

        const inlay = this.inlay;
        inlay.clear();
        inlay.lineWidth = 1;
        inlay.strokeColor = new Color(255, 227, 148, 220);
        for (const side of [-1, 1]) {
            for (const end of [-1, 1]) {
                inlay.moveTo(side * (x - 10), end * (halfHeight - 23));
                inlay.lineTo(side * (x - 10), end * (halfHeight - 16));
                inlay.lineTo(side * (x - 17), end * (halfHeight - 9));
                inlay.lineTo(side * (x - 26), end * (halfHeight - 9));
            }
        }
        inlay.moveTo(-x + 18, halfHeight - 3);
        inlay.lineTo(x - 18, halfHeight - 3);
        inlay.stroke();

        const ready = halfHeight === READY_HALF_HEIGHT;
        if (!ready) {
            inlay.strokeColor = new Color(217, 179, 104, 135);
            inlay.moveTo(-100, -6);
            inlay.lineTo(100, -6);
            inlay.stroke();
        }

        this.seal.setPosition(0, halfHeight - 1, 0);
        const seal = this.sealArt;
        seal.clear();
        plate(seal, 30, 16, 9, new Color(89, 51, 17));
        plate(seal, 28, 15, 9, RING_GOLD);
        plate(seal, 25, 12, 7, new Color(16, 67, 41));
        plate(seal, 22, 9, 6, new Color(27, 91, 54));
        if (ready) {
            seal.strokeColor = RING_GOLD;
            seal.lineWidth = 2.5;
            seal.moveTo(-7, 0);
            seal.lineTo(-2, -4);
            seal.lineTo(7, 5);
            seal.stroke();
        }
    }

    private revealCaption(): void {
        this.captionOpacity.opacity = 220;
        tween(this.captionOpacity).to(0.16, { opacity: 255 }, { easing: 'quadOut' }).start();
    }

    public destroy(): void {
        Tween.stopAllByTarget(this.pulse);
        Tween.stopAllByTarget(this.pulseOpacity);
        Tween.stopAllByTarget(this.hand);
        Tween.stopAllByTarget(this.captionOpacity);
        if (isValid(this.node, true)) this.node.destroy();
    }
}
