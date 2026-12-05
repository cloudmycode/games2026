import { _decorator, Color, Graphics, Label, Node, Rect, SpriteFrame, sys, Tween, tween, UIOpacity, Vec3, view } from 'cc';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import Model from '../../core/manager/Model';
import WXTTUtils from '../../core/manager/WXTTUtils';
import { gameText } from '../../ui/GameLanguage';
import { DARK_JADE, MARBLE_GOLD, dialogButton, skinLabel, skinSprite, skinnedDialog } from '../../ui/GamePanelSkin';
import { createUiChild } from '../../ui/PortraitLayout';

const { ccclass, property } = _decorator;
const SHELF_Y = 123;
const SLOT_X = [-168, 0, 168];
const SLOT_Y = 20;

@ccclass('VictoryWin')
export default class VictoryWin extends BasePanel {
    @property(SpriteFrame) private dialogArt: SpriteFrame;
    @property(SpriteFrame) private starShelfArt: SpriteFrame;
    @property(SpriteFrame) private starArt: SpriteFrame;
    @property(SpriteFrame) private nextArt: SpriteFrame;

    private layout: () => void;
    private shelf: Node;
    private impacts: Node;
    private scoreText: Label;
    private completedLevel: number;
    private readonly animationTargets = new Set<object>();

    onLoad(): void {
        const { panel, layout } = skinnedDialog(this.node, this.dialogArt);
        this.layout = layout;
        view.on('canvas-resize', layout);

        const challenge = Model.game.isChallenge;
        this.completedLevel = challenge ? Model.game.selectedLevel : Model.game.selectedLevel - 1;
        const score = Model.game.score;
        const best = challenge ? Model.game.challengeBest : Model.game.scores[this.completedLevel - 1] ?? score;
        const threshold = ((this.completedLevel - 1) * 2 + 70) * 10;
        const earned = Math.max(0, Math.min(3, Math.floor(score / threshold)));

        skinLabel(panel, 'Win title', gameText('闯关成功', 'Victory'), 94, 0, 312, MARBLE_GOLD);
        this.shelf = skinSprite(panel, 'Star shelf', this.starShelfArt, 0, SHELF_Y);
        skinLabel(panel, 'Round score label', gameText('本局得分', 'Score'), 38, 0, -13);
        this.scoreText = skinLabel(panel, 'Round score', this.formatScore(score), 94, 0, -82, MARBLE_GOLD);
        skinLabel(panel, 'Record label', gameText('最高分', 'Best'), 33, -153, -178);
        skinLabel(panel, 'Record score', this.formatScore(best), 46, -153, -226, MARBLE_GOLD);
        skinLabel(panel, 'Combo label', gameText('最大连击', 'Best Combo'), 33, 153, -178);
        skinLabel(panel, 'Max combo', String(Model.game.maxCombo), 46, 153, -226, MARBLE_GOLD);

        if (!challenge && Model.game.selectedLevel <= 120) {
            const next = dialogButton(panel, 'Next level', 0, -326, 664, 126, () => this.onNextClick(),
                this.nextArt, new Rect(62, 21, 347, 80), true);
            skinLabel(next, 'Next label', gameText('下一关', 'Next Level'), 58, 0, 0, DARK_JADE);
            skinLabel(next, 'Next icon', '›', 87, 239, 0, DARK_JADE);
        }
        const retry = dialogButton(panel, 'Replay level', -169, -453, 324, 120, () => this.onRetryClick(),
            this.dialogArt, new Rect(101, 975, 236, 53));
        skinLabel(retry, 'Replay label', gameText('重玩', 'Replay'), 45, 0, 0);
        const menu = dialogButton(panel, 'Return to levels', 169, -453, 324, 120, () => this.onMenuClick(),
            this.dialogArt, new Rect(420, 978, 231, 52));
        skinLabel(menu, 'Menu label', challenge ? gameText('首页', 'Home') : gameText('选关', 'Levels'), 45, 0, 0);

        this.impacts = createUiChild(panel, 'Star impacts');
        const reduced = sys.isBrowser && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        for (let i = 0; i < earned; i++) {
            if (reduced) this.makeStar(i);
            else this.scheduleOnce(() => this.dropStar(i), 0.13 + 0.37 * i);
        }
        if (!reduced && score > 0) this.rollScore(score);
    }

    start(): void {
        WXTTUtils.showBanner();
        WXTTUtils.showInterstitialAd();
    }

    private formatScore(score: number): string {
        return score.toLocaleString('en-US');
    }

    private rollScore(score: number): void {
        this.scoreText.string = '0';
        const total = { value: 0 };
        this.animate(total).to(0.95, { value: score }, {
            easing: 'cubicOut',
            onUpdate: () => { this.scoreText.string = this.formatScore(Math.floor(total.value)); },
        }).start();
    }

    private makeStar(index: number): Node {
        return skinSprite(this.shelf, 'Earned star ' + (index + 1), this.starArt, SLOT_X[index], SLOT_Y);
    }

    private dropStar(index: number): void {
        const x = SLOT_X[index];
        const star = this.makeStar(index);
        star.setPosition(x * 0.67, SLOT_Y + 206, 0);
        star.setScale(3.35, 3.35, 1);
        star.angle = index === 1 ? 12 : -18;
        const opacity = star.addComponent(UIOpacity);
        opacity.opacity = 194;
        this.animate(opacity).to(0.09, { opacity: 255 }).start();
        this.animate(star)
            .to(0.28, { position: new Vec3(x, SLOT_Y, 0), scale: new Vec3(0.96, 0.89, 1), angle: 0 }, { easing: 'cubicIn' })
            .call(() => this.impact(index))
            .to(0.11, { scale: Vec3.ONE }, { easing: 'backOut' })
            .start();
    }

    private impact(index: number): void {
        Core.soundManager.playSFX('sound/stone');
        Core.soundManager.playSFX('sound/completeStar' + (index + 1));
        this.animate(this.shelf)
            .to(0.028, { position: new Vec3(0, SHELF_Y - 14, 0), angle: -1.4 })
            .to(0.05, { position: new Vec3(-8, SHELF_Y + 5, 0), angle: 1.1 })
            .to(0.045, { position: new Vec3(6, SHELF_Y - 4, 0), angle: -0.65 })
            .to(0.04, { position: new Vec3(-3, SHELF_Y + 2, 0), angle: 0.3 })
            .to(0.042, { position: new Vec3(0, SHELF_Y, 0), angle: 0 })
            .start();

        const x = SLOT_X[index];
        const y = SHELF_Y + SLOT_Y;
        const burst = createUiChild(this.impacts, 'Impact ring');
        burst.setPosition(x, y, 0);
        const ring = burst.addComponent(Graphics);
        ring.strokeColor = new Color(255, 224, 129, 210);
        ring.lineWidth = 5;
        ring.circle(0, 0, 45);
        ring.stroke();
        ring.strokeColor = new Color(139, 228, 163, 125);
        ring.lineWidth = 3;
        ring.circle(0, 0, 53);
        ring.stroke();
        const light = burst.addComponent(UIOpacity);
        this.animate(burst).to(0.28, { scale: new Vec3(2.65, 2.3, 1) }, { easing: 'quadOut' }).start();
        this.animate(light).to(0.28, { opacity: 0 }).call(() => burst.destroy()).start();

        for (let i = 0; i < 17; i++) {
            this.scatterChip(x, y, i * Math.PI * 2 / 17 + Math.random() * 0.25, i >= 12);
        }
    }

    private scatterChip(x: number, y: number, angle: number, spark: boolean): void {
        const node = createUiChild(this.impacts, spark ? 'Golden fleck' : 'Stone chip');
        const radius = spark ? 3 + Math.random() * 4 : 7 + Math.random() * 13;
        node.setPosition(x + Math.cos(angle) * 28, y + Math.sin(angle) * 27, 0);
        node.angle = Math.random() * 325;
        const chip = node.addComponent(Graphics);
        chip.fillColor = spark ? new Color(255, 213, 105) : new Color(69, 104, 71);
        chip.moveTo(-radius * 0.9, -radius * 0.55);
        chip.lineTo(-radius * 0.4, radius * 0.8);
        chip.lineTo(radius * 0.58, radius * 0.65);
        chip.lineTo(radius, -radius * 0.12);
        chip.lineTo(radius * 0.3, -radius * 0.76);
        chip.close();
        chip.fill();
        if (!spark) {
            chip.fillColor = new Color(135, 158, 106);
            chip.moveTo(-radius * 0.4, radius * 0.8);
            chip.lineTo(radius * 0.58, radius * 0.65);
            chip.lineTo(radius * 0.12, -radius * 0.08);
            chip.close();
            chip.fill();
        }

        const force = 74 + Math.random() * 75;
        const dx = Math.cos(angle) * force;
        const dy = Math.sin(angle) * force * 0.62;
        const opacity = node.addComponent(UIOpacity);
        this.animate(node)
            .to(0.17, { position: new Vec3(x + dx, y + dy + 42, 0), angle: node.angle + 92 }, { easing: 'quadOut' })
            .to(0.26, { position: new Vec3(x + dx * 1.27, y + dy - 42, 0), angle: node.angle + 176, scale: new Vec3(0.64, 0.64, 1) }, { easing: 'quadIn' })
            .start();
        this.animate(opacity).delay(0.13).to(0.3, { opacity: 0 }).call(() => node.destroy()).start();
    }

    private animate<T extends object>(target: T): Tween<T> {
        this.animationTargets.add(target);
        return tween(target);
    }

    private onMenuClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.winManager.open(Model.game.isChallenge ? 'MenuWin' : 'LevelWin', true);
    }

    private onNextClick(): void {
        Core.soundManager.playSFX('sound/button');
        Core.winManager.removeAll();
        Core.winManager.open('GameWin');
    }

    private onRetryClick(): void {
        Model.game.selectedLevel = this.completedLevel;
        this.onNextClick();
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout);
        this.animationTargets.forEach(target => Tween.stopAllByTarget(target));
        WXTTUtils.destroyBanner();
    }
}
