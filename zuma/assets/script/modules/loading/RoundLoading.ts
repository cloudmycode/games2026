import {
    _decorator, BlockInputEvents, Color, Component, Graphics, Label, Node, resources, SpriteFrame,
    sys, UITransform, view,
} from 'cc';
import { gameText } from '../../ui/GameLanguage';
import { MARBLE_GOLD, skinButton, skinLabel, skinSprite } from '../../ui/GamePanelSkin';
import { createUiChild, measureViewport } from '../../ui/PortraitLayout';

const { ccclass } = _decorator;
const JADE = new Color(81, 236, 188);
const DARK = new Color(8, 24, 18);

@ccclass('RoundLoading')
export default class RoundLoading extends Component {
    private background: Graphics;
    private content: Node;
    private orbit: Node;
    private progress: Graphics;
    private status: Label;
    private diagnostic: Label;
    private back: Node;
    public retry: Node;
    private reducedMotion = false;
    private target = 0;
    private shown = 0;
    private failed = false;

    configure(level: number, back: () => void, retry: () => void): void {
        this.node.addComponent(BlockInputEvents);
        this.background = this.node.addComponent(Graphics);
        this.content = createUiChild(this.node, 'Loading controls');
        this.reducedMotion = sys.isBrowser && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const badge = createUiChild(this.content, 'Jade loading seal');
        badge.setPosition(0, 83);
        this.drawSeal(badge);
        skinLabel(this.content, 'Round title', gameText('第 ' + level + ' 关', 'Level ' + level), 39, 0, -85);
        this.status = skinLabel(this.content, 'Round loading status',
            gameText('正在读取关卡…', 'Reading level…'), 25, 0, -132);
        this.progress = createUiChild(this.content, 'Loading progress track').addComponent(Graphics);
        this.progress.node.setPosition(0, -166);
        this.diagnostic = skinLabel(this.content, 'Failed map asset', '', 17, 0, -193);
        this.diagnostic.node.active = false;
        this.back = this.createButton('Leave loading', gameText('返回', 'Back'), back);
        this.retry = this.createButton('Retry loading', gameText('重试', 'Retry'), retry);
        this.retry.active = false;
        this.drawProgress();
        this.layout();
        view.on('canvas-resize', this.layout, this);
    }

    setProgress(progress: number, text?: string): void {
        this.target = Math.max(this.target, progress);
        if (text) this.status.string = text;
        if (this.reducedMotion) {
            this.shown = this.target;
            this.drawProgress();
        }
    }

    fail(text: string, asset?: string): void {
        this.failed = true;
        this.status.string = text;
        if (asset) {
            this.diagnostic.string = asset;
            this.diagnostic.node.active = true;
        }
        this.back.setPosition(-81, asset ? -240 : -222);
        this.retry.setPosition(81, asset ? -240 : -222);
        this.retry.active = true;
    }

    update(dt: number): void {
        if (this.failed || this.reducedMotion) return;
        this.orbit.angle = (this.orbit.angle - dt * 95) % 360;
        if (this.shown < this.target) {
            this.shown = Math.min(this.target, this.shown + dt * 0.8);
            this.drawProgress();
        }
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout, this);
    }

    private layout(): void {
        const { width, height, centerX, top, bottom, uiScale } = measureViewport();
        this.node.getComponent(UITransform).setContentSize(width + 2, height + 2);
        const screen = this.background;
        screen.clear();
        screen.fillColor = DARK;
        screen.rect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2);
        screen.fill();
        const middle = (top + bottom) / 2;
        const scale = Math.min(uiScale, (top - bottom) / 552);
        for (let i = 0; i < 12; i++) {
            screen.fillColor = new Color(19, 113, 73, 5);
            screen.circle(centerX, middle + 80 * scale, (255 - i * 14) * scale);
            screen.fill();
        }
        this.content.setPosition(centerX, middle);
        this.content.setScale(scale, scale, 1);
    }

    private drawSeal(badge: Node): void {
        const rim = badge.addComponent(Graphics);
        for (const [radius, width, color] of [
            [136, 1, new Color(91, 129, 99, 94)],
            [117, 2, new Color(136, 111, 61, 177)],
            [99, 1.3, new Color(73, 177, 140, 135)],
        ] as const) {
            rim.lineWidth = width;
            rim.strokeColor = color;
            rim.circle(0, 0, radius);
            rim.stroke();
        }
        rim.strokeColor = new Color(194, 157, 85, 159);
        rim.lineWidth = 2;
        for (let i = 0; i < 24; i++) {
            const theta = i * Math.PI / 12;
            const inner = i % 3 === 0 ? 123 : 129;
            rim.moveTo(Math.cos(theta) * inner, Math.sin(theta) * inner);
            rim.lineTo(Math.cos(theta) * 133, Math.sin(theta) * 133);
            rim.stroke();
        }

        const emblem = resources.get('home/startup-emblem/spriteFrame', SpriteFrame);
        if (emblem) {
            const insignia = skinSprite(badge, 'Golden frog insignia', emblem);
            insignia.getComponent(UITransform).setContentSize(152, 152);
        } else {
            rim.fillColor = new Color(30, 155, 116);
            rim.moveTo(0, 40);
            rim.lineTo(31, 0);
            rim.lineTo(0, -40);
            rim.lineTo(-31, 0);
            rim.close();
            rim.fill();
        }

        this.orbit = createUiChild(badge, 'Rotating gold ring');
        const arcs = this.orbit.addComponent(Graphics);
        arcs.strokeColor = new Color(247, 182, 54, 45);
        arcs.lineWidth = 12;
        arcs.arc(0, 0, 117, -0.8, 0.67, false);
        arcs.stroke();
        arcs.strokeColor = MARBLE_GOLD;
        arcs.lineWidth = 3;
        arcs.arc(0, 0, 117, -0.8, 0.67, false);
        arcs.stroke();
        arcs.strokeColor = JADE;
        arcs.lineWidth = 2.5;
        arcs.arc(0, 0, 99, 2.71, 3.52, false);
        arcs.stroke();
        for (const [theta, radius, color] of [[0.67, 117, MARBLE_GOLD], [3.52, 99, JADE]] as const) {
            const x = Math.cos(theta) * radius;
            const y = Math.sin(theta) * radius;
            arcs.fillColor = color;
            arcs.moveTo(x, y + 8);
            arcs.lineTo(x + 5, y);
            arcs.lineTo(x, y - 8);
            arcs.lineTo(x - 5, y);
            arcs.close();
            arcs.fill();
        }
    }

    private createButton(name: string, title: string, action: () => void): Node {
        const node = skinButton(this.content, name, 0, -222, 142, 48, action);
        const face = node.addComponent(Graphics);
        face.fillColor = new Color(126, 99, 51);
        face.roundRect(-71, -24, 142, 48, 7);
        face.fill();
        face.fillColor = new Color(16, 50, 38);
        face.roundRect(-69, -22, 138, 44, 6);
        face.fill();
        skinLabel(node, title, title, 24, 0, 0);
        return node;
    }

    private drawProgress(): void {
        this.progress.clear();
        this.progress.fillColor = new Color(65, 94, 71);
        this.progress.roundRect(-135, -4, 270, 8, 4);
        this.progress.fill();
        if (this.shown <= 0) return;
        const width = Math.max(8, this.shown * 270);
        this.progress.fillColor = MARBLE_GOLD;
        this.progress.roundRect(-135, -4, width, 8, 4);
        this.progress.fill();
    }
}
