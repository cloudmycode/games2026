import { _decorator, Color, Component, EffectAsset, Graphics, Label, Material, Sprite, SpriteFrame, Vec4 } from 'cc';
import { Core } from '../../core/Core';
import Model from '../../core/manager/Model';
import { gameLanguage, gameText } from '../../ui/GameLanguage';
import { MARBLE_GOLD, skinButton, skinLabel, skinSprite } from '../../ui/GamePanelSkin';
import { createUiChild, PlayViewport } from '../../ui/PortraitLayout';
import type GameWin from './GameWin';
import { TRACK_ART } from './TrackArtwork';

const { ccclass, property } = _decorator;

// Apply the RGB shift in proportion to the jade green in the source artwork.
const JADE_SHIFTS: Readonly<Record<string, Vec4>> = {
    fossils: new Vec4(1.02, -0.33, -0.32),
    temple: new Vec4(0.68, -0.36, -0.01),
    coast: new Vec4(0.02, -0.09, 0.41),
    frost: new Vec4(0.30, -0.15, 0.84),
    volcano: new Vec4(1.15, -0.73, -0.61),
    woodland: new Vec4(0.62, -0.17, -0.25),
    midnight: new Vec4(0.16, -0.55, 0.76),
};
const PROGRESS_COLORS = [
    new Color(22, 141, 98),
    new Color(77, 229, 178),
    new Color(16, 124, 87),
    new Color(123, 239, 188),
];

function tintJade(color: Color, shift: Vec4): Color {
    const green = Math.max(0, color.g - color.r);
    const channel = (value: number, offset: number) => Math.round(Math.min(255, Math.max(0, value + green * offset)));
    return new Color(channel(color.r, shift.x), channel(color.g, shift.y), channel(color.b, shift.z));
}

@ccclass('GameHudUI')
export default class GameHudUI extends Component {
    @property(SpriteFrame) private jadeHud: SpriteFrame;
    @property(EffectAsset) private hudTintEffect: EffectAsset;

    private scoreText: Label;
    private percent: Label;
    private fill: Graphics;
    private hudMaterial: Material;
    private progressColors = PROGRESS_COLORS;

    onLoad(): void {
        const backdrop = skinSprite(this.node, 'Jade gameplay HUD', this.jadeHud);
        const english = gameLanguage() === 'en';
        const level = Model.game.selectedLevel;
        const shift = JADE_SHIFTS[TRACK_ART[level - 1]?.theme];
        if (this.hudTintEffect) {
            this.hudMaterial = new Material();
            this.hudMaterial.initialize({ effectAsset: this.hudTintEffect });
            if (shift) {
                this.hudMaterial.setProperty('jadeShift', shift);
                this.progressColors = PROGRESS_COLORS.map(color => tintJade(color, shift));
            }
            backdrop.getComponent(Sprite).customMaterial = this.hudMaterial;
        }
        const mode = Model.game.isChallenge ? gameText('挑战', 'Challenge') : gameText('第 ' + level + ' 关', 'Level ' + level);
        skinLabel(this.node, 'Stage label', mode, english || level >= 100 ? 33 : 39, -315, 15);
        skinLabel(this.node, 'Score caption', gameText('分数', 'Score'), 26, -97, 37);
        skinLabel(this.node, 'Record caption', gameText('最高分', 'Best'), 26, 101, 37);
        this.scoreText = skinLabel(this.node, 'Score value', '0', 42, -97, -2, MARBLE_GOLD);
        const record = Model.game.isChallenge ? Model.game.challengeBest : Math.max(0, Model.game.scores[level - 1] ?? 0);
        skinLabel(this.node, 'Record value', record.toLocaleString('en-US'), 42, 101, -2, MARBLE_GOLD);

        skinLabel(this.node, 'Progress caption', gameText('进度', 'Progress'), english ? 20 : 26, -361, -55);
        this.percent = skinLabel(this.node, 'Progress percentage', '0%', 26, 363, -55);
        this.fill = createUiChild(this.node, 'Progress fill').addComponent(Graphics);
        skinButton(this.node, 'Pause', 367, 15, 98, 99, () => this.onPauseClick());
        this.setProgress(0);
    }

    layout(viewport: PlayViewport): number {
        const { height, width } = this.jadeHud.originalSize;
        const scale = Math.min((viewport.safeWidth - 14 * viewport.uiScale) / width, 102 * viewport.uiScale / height);
        const top = viewport.top - 6 * viewport.uiScale;
        this.node.setScale(scale, scale, 1);
        this.node.setPosition(viewport.centerX, top - height * scale / 2, 0);
        return top - height * scale;
    }

    setProgress(value: number): void {
        const progress = Math.max(0, Math.min(1, value));
        this.percent.string = Math.floor(progress * 100) + '%';
        this.fill.clear();
        if (progress === 0) return;

        const start = -306;
        const length = 610 * progress;
        const y = -55;
        const [base, highlight, knob, glint] = this.progressColors;
        this.fill.fillColor = base;
        this.fill.roundRect(start, y - 7, length, 14, Math.min(7, length / 2));
        this.fill.fill();
        this.fill.fillColor = highlight;
        this.fill.roundRect(start, y + 1, length, 5, Math.min(2.5, length / 2));
        this.fill.fill();
        const tip = start + length;
        this.fill.fillColor = new Color(234, 179, 69);
        this.fill.circle(tip, y, 13);
        this.fill.fill();
        this.fill.fillColor = knob;
        this.fill.circle(tip, y, 10);
        this.fill.fill();
        this.fill.fillColor = glint;
        this.fill.ellipse(tip - 2, y + 4, 4, 2.5);
        this.fill.fill();
    }

    updateScore(score: number): void {
        this.scoreText.string = score.toLocaleString('en-US');
    }

    onDestroy(): void {
        this.hudMaterial?.destroy();
    }

    private onPauseClick(): void {
        if (Core.winManager.isShow('PauseWin') || Core.winManager.isShow('VictoryWin') || Core.winManager.isShow('FailedWin')) return;
        Core.soundManager.playSFX('sound/button');
        const game = this.node.parent.getComponent('GameWin') as GameWin;
        Core.timer.pause();
        game.pause = true;
        Core.winManager.open('PauseWin', false, opened => {
            if (!opened && game.isValid) {
                game.pause = false;
                Core.timer.resume();
            }
        });
    }
}
