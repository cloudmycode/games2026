import {
    _decorator, BlockInputEvents, Button, Color, EffectAsset, Graphics, isValid, Label, Mask, Material, Node,
    Sprite, SpriteFrame, UITransform, Vec2, view,
} from 'cc';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import AndroidAds from '../../core/manager/AndroidAds';
import Model from '../../core/manager/Model';
import AudioMgr from '../../core/utils/AudioMgr';
import { GameLanguage, gameLanguage, gameText, setGameLanguage } from '../../ui/GameLanguage';
import { createUiChild, makeLabel, measureViewport, setSpriteCover } from '../../ui/PortraitLayout';

const { ccclass, property } = _decorator;
const music = 'sound/zuma';
const pressSound = 'sound/button';
const LIGHT_INK = new Color(255, 228, 166);
const DARK_INK = new Color(42, 31, 11);
const CHINESE_FONT = 'PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif';
const ENGLISH_FONT = 'Georgia, serif';

interface MenuButton {
    control: Node;
    visual: Node;
    caption: Label;
}

@ccclass('MenuWin')
export default class MenuWin extends BasePanel {
    @property(SpriteFrame) private backgroundArt: SpriteFrame;
    @property(EffectAsset) private marbleFlamesEffect: EffectAsset;
    @property(SpriteFrame) private logoRingArt: SpriteFrame;
    @property(SpriteFrame) private logoWordmarkArt: SpriteFrame;
    @property(SpriteFrame) private goldButtonArt: SpriteFrame;
    @property(SpriteFrame) private jadeButtonArt: SpriteFrame;
    @property(SpriteFrame) private dialogArt: SpriteFrame;

    private backdrop: Sprite;
    private backdropMaterial: Material;
    private interfaceRoot: Node;
    private logo: Node;
    private adventure: MenuButton;
    private challenge: MenuButton;
    private settings: MenuButton;
    private idleTime = 0;
    private overlay: Node;
    private dimmer: Graphics;
    private dialog: Sprite;
    private dialogTitle: Label;
    private soundTitle: Label;
    private musicTitle: Label;
    private languageTitle: Label;
    private done: Label;
    private privacy: Label;
    private stopWatchingPrivacy: () => void;
    private languageButtons: { plate: Sprite; label: Label; language: GameLanguage }[] = [];
    private switches: Graphics[] = [];

    onLoad(): void {
        this.backdrop = this.addArt(this.node, 'Jungle ruins', this.backgroundArt);
        if (this.marbleFlamesEffect) {
            this.backdropMaterial = new Material();
            this.backdropMaterial.initialize({ effectAsset: this.marbleFlamesEffect });
            this.backdrop.customMaterial = this.backdropMaterial;
        }

        this.interfaceRoot = createUiChild(this.node, 'Home controls');
        this.logo = this.createLogo();
        this.adventure = this.addMenuButton('Adventure', this.goldButtonArt, 742, 164, 64, DARK_INK, () => this.startMode(false));
        this.challenge = this.addMenuButton('Challenge', this.jadeButtonArt, 724, 157, 57, LIGHT_INK, () => this.startMode(true));
        this.settings = this.addMenuButton('Settings', this.jadeButtonArt, 430, 100, 44, LIGHT_INK, () => {
            Core.soundManager.playSFX(pressSound);
            this.overlay.active = true;
        });

        this.createSettings();
        this.refreshLanguage();
        this.stopWatchingPrivacy = AndroidAds.onPrivacyChange(() => this.updatePrivacyButton());
        this.updatePrivacyButton();
        view.on('canvas-resize', this.layout, this);
        this.layout();
        Core.soundManager.playBGM(music);
    }

    onDestroy(): void {
        this.stopWatchingPrivacy?.();
        view.off('canvas-resize', this.layout, this);
        this.backdropMaterial?.destroy();
    }

    start(): void {
        AndroidAds.prepare();
        this.scheduleOnce(() => Core.winManager.preload('LevelWin'), 0);
    }

    update(dt: number): void {
        if (this.overlay.active) return;

        this.idleTime = (this.idleTime + dt) % 4.6;
        const phase = this.idleTime * (2 * Math.PI / 4.6);
        this.swayButton(this.adventure.visual, phase, 4.3, 0.70);
        this.swayButton(this.challenge.visual, phase + 2.1, 3.1, 0.52);
        this.swayButton(this.settings.visual, phase + 4.2, 2.2, 0.38);
    }

    private swayButton(visual: Node, phase: number, lift: number, tilt: number): void {
        visual.setPosition(Math.cos(phase) * 1.8, Math.sin(phase) * lift, 0);
        visual.angle = Math.sin(phase + 0.8) * tilt;
    }

    private addArt(parent: Node, name: string, frame?: SpriteFrame): Sprite {
        const sprite = createUiChild(parent, name).addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        if (frame) sprite.spriteFrame = frame;
        return sprite;
    }

    private createLogo(): Node {
        const root = createUiChild(this.interfaceRoot, 'Logo');
        const ringWidth = 460;
        const wordmarkWidth = 800;
        const wordmarkTop = 84;
        const ringSize = this.logoRingArt.originalSize;
        const wordmarkSize = this.logoWordmarkArt.originalSize;
        const ringHeight = ringWidth * ringSize.height / ringSize.width;
        const wordmarkHeight = wordmarkWidth * wordmarkSize.height / wordmarkSize.width;
        const logoHeight = wordmarkTop + wordmarkHeight;

        const upperRing = createUiChild(root, 'Upper half of logo ring');
        upperRing.getComponent(UITransform).setContentSize(ringWidth, ringHeight / 2);
        upperRing.setPosition(0, logoHeight / 2 - ringHeight / 4, 0);
        upperRing.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        const ring = this.addArt(upperRing, 'Logo stone ring', this.logoRingArt);
        ring.node.getComponent(UITransform).setContentSize(ringWidth, ringHeight);
        ring.node.setPosition(0, -ringHeight / 4, 0);

        const wordmark = this.addArt(root, 'Title', this.logoWordmarkArt);
        wordmark.node.getComponent(UITransform).setContentSize(wordmarkWidth, wordmarkHeight);
        wordmark.node.setPosition(0, logoHeight / 2 - wordmarkTop - wordmarkHeight / 2, 0);
        root.getComponent(UITransform).setContentSize(wordmarkWidth, logoHeight);
        return root;
    }

    private addCaption(parent: Node, name: string, size: number, color: Color): Label {
        const label = makeLabel(parent, name, '', size, color);
        label.isBold = true;
        label.enableShadow = true;
        label.shadowColor = new Color(20, 16, 6, 228);
        label.shadowOffset = new Vec2(0, -3);
        label.shadowBlur = 3;
        return label;
    }

    private addMenuButton(name: string, frame: SpriteFrame, width: number, height: number,
        fontSize: number, color: Color, action: () => void): MenuButton {
        const control = createUiChild(this.interfaceRoot, name);
        control.getComponent(UITransform).setContentSize(width, height);
        const visual = this.addArt(control, 'Button plate', frame).node;
        visual.getComponent(UITransform).setContentSize(width, height);
        this.bindButton(control, action, visual);
        const caption = this.addCaption(visual, 'Caption', fontSize, color);
        caption.enableShadow = color !== DARK_INK;
        return { control, visual, caption };
    }

    private bindButton(node: Node, action: () => void, scaleTarget?: Node): void {
        const button = node.addComponent(Button);
        button.target = scaleTarget ?? node;
        button.transition = scaleTarget ? Button.Transition.SCALE : Button.Transition.NONE;
        button.zoomScale = 0.97;
        button.duration = 0.11;
        node.on(Button.EventType.CLICK, action, this);
    }

    private startMode(challenge: boolean): void {
        if (Core.winManager.isShow('LevelWin') || Core.winManager.isShow('GameWin')) return;
        Core.soundManager.playSFX(pressSound);
        Model.game.isChallenge = challenge;
        if (challenge) Model.game.selectedLevel = Model.game.challengeLevel;
        (challenge ? this.challenge : this.adventure).caption.string = gameText('正在打开…', 'OPENING…');
        Core.winManager.open(challenge ? 'GameWin' : 'LevelWin', true, opened => {
            if (!opened && isValid(this, true)) this.refreshLanguage();
        });
    }

    private createSettings(): void {
        this.overlay = createUiChild(this.node, 'Settings overlay');
        this.overlay.addComponent(BlockInputEvents);
        this.dimmer = this.overlay.addComponent(Graphics);
        this.dialog = this.addArt(this.overlay, 'Settings panel', this.dialogArt);
        this.dialog.node.getComponent(UITransform).setContentSize(800, 594);
        const close = () => {
            Core.soundManager.playSFX(pressSound);
            this.overlay.active = false;
        };

        const closeButton = this.addDialogButton('Close', 296, 196, 82, 82, close);
        const closeLabel = this.addCaption(closeButton, 'Close symbol', 57, LIGHT_INK);
        closeLabel.string = '×';
        closeLabel.fontFamily = ENGLISH_FONT;

        const doneButton = this.addDialogButton('Done', 0, -193, 340, 79, close, this.goldButtonArt);
        this.done = this.addCaption(doneButton, 'Caption', 40, DARK_INK);
        this.done.enableShadow = false;

        const privacyButton = this.addDialogButton('Ad privacy', -154, -193, 295, 70, () => {
            Core.soundManager.playSFX(pressSound);
            AndroidAds.showPrivacyOptions();
        }, this.jadeButtonArt);
        this.privacy = this.addCaption(privacyButton, 'Caption', 28, LIGHT_INK);

        this.dialogTitle = this.addCaption(this.dialog.node, 'Settings heading', 59, LIGHT_INK);
        this.dialogTitle.node.setPosition(0, 186, 0);
        [this.soundTitle, this.musicTitle, this.languageTitle] = [83, -2, -89].map(y => {
            const label = this.addCaption(this.dialog.node, 'Setting label', 36, LIGHT_INK);
            label.node.getComponent(UITransform).setAnchorPoint(0, 0.5);
            label.node.setPosition(-289, y, 0);
            return label;
        });

        this.languageButtons = (['zh', 'en'] as const).map((language, i) => {
            const node = this.addDialogButton(i === 0 ? 'Chinese' : 'English', 76 + 151 * i, -89, 145, 54,
                () => this.selectLanguage(language), this.jadeButtonArt);
            const label = this.addCaption(node, 'Caption', 27, LIGHT_INK);
            label.string = language === 'zh' ? '中文' : 'English';
            label.fontFamily = language === 'zh' ? CHINESE_FONT : ENGLISH_FONT;
            return { plate: node.getComponent(Sprite), label, language };
        });

        this.switches = [83, -2].map((y, index) => {
            const sound = Core.soundManager;
            const control = this.addDialogButton(index === 0 ? 'Sound effects' : 'Music', 229, y, 145, 67, () => {
                if (index === 0) {
                    sound.setSFXVolume(sound.sfxVolume > 0 ? 0 : AudioMgr.DEFAULT_VOLUME);
                } else {
                    sound.setBGMVolume(sound.bgmVolume > 0 ? 0 : AudioMgr.DEFAULT_VOLUME);
                }
                sound.playSFX(pressSound);
                this.refreshAudio();
            });
            return control.addComponent(Graphics);
        });

        this.refreshAudio();
        this.overlay.active = false;
    }

    private addDialogButton(name: string, x: number, y: number, width: number, height: number,
        action: () => void, frame?: SpriteFrame): Node {
        const node = frame ? this.addArt(this.dialog.node, name, frame).node : createUiChild(this.dialog.node, name);
        node.getComponent(UITransform).setContentSize(width, height);
        node.setPosition(x, y, 0);
        this.bindButton(node, action);
        return node;
    }

    private selectLanguage(language: GameLanguage): void {
        Core.soundManager.playSFX(pressSound);
        setGameLanguage(language);
        this.refreshLanguage();
        this.layout();
    }

    private refreshLanguage(): void {
        const language = gameLanguage();
        const english = language === 'en';
        this.privacy.string = gameText('广告隐私设置', 'Ad privacy');
        this.privacy.fontFamily = english ? ENGLISH_FONT : CHINESE_FONT;
        const labels = [this.adventure.caption, this.challenge.caption, this.settings.caption,
            this.dialogTitle, this.soundTitle, this.musicTitle, this.languageTitle, this.done];
        const text = english
            ? ['ADVENTURE', 'CHALLENGE', 'SETTINGS', 'SETTINGS', 'Sound Effects', 'Music', 'Language', 'DONE']
            : ['冒险模式', '挑战模式', '设置', '设置', '音效', '背景音乐', '语言', '完成'];
        labels.forEach((label, i) => {
            label.string = text[i];
            label.fontFamily = english ? ENGLISH_FONT : CHINESE_FONT;
        });
        this.languageButtons.forEach(({ plate, label, language: option }) => {
            const selected = option === language;
            plate.spriteFrame = selected ? this.goldButtonArt : this.jadeButtonArt;
            label.color = selected ? DARK_INK : LIGHT_INK;
            label.enableShadow = !selected;
        });
    }

    private updatePrivacyButton(): void {
        const visible = AndroidAds.privacyRequired;
        this.privacy.node.parent.active = visible;
        this.done.node.parent.setPosition(visible ? 169 : 0, -193, 0);
    }

    private refreshAudio(): void {
        const states = [Core.soundManager.sfxVolume > 0, Core.soundManager.bgmVolume > 0];
        this.switches.forEach((graphics, i) => {
            graphics.clear();
            const enabled = states[i];
            graphics.fillColor = enabled ? new Color(21, 113, 74) : new Color(19, 40, 31);
            graphics.strokeColor = new Color(187, 145, 73);
            graphics.lineWidth = 3;
            graphics.roundRect(-61, -24, 122, 48, 24);
            graphics.fill();
            graphics.stroke();
            graphics.fillColor = enabled ? LIGHT_INK : new Color(166, 149, 98);
            graphics.circle(enabled ? 37 : -37, 0, 17);
            graphics.fill();
        });
    }

    private layout(): void {
        const viewport = measureViewport();
        const { safeWidth, safeHeight, centerX, top, bottom, width, height } = viewport;
        setSpriteCover(this.backdrop, viewport);

        const wideScreen = Math.min(1, Math.max(0, (safeWidth / safeHeight - 0.575) / 0.15));
        const scale = Math.min(safeWidth / 900, safeHeight / (1586 + 260 * wideScreen));
        this.interfaceRoot.setScale(scale, scale, 1);
        this.interfaceRoot.setPosition(centerX, 0, 0);
        const logoHeight = this.logo.getComponent(UITransform).height;
        const compactLogo = Math.min(1, Math.max(0, (safeWidth / safeHeight - 0.48) / 0.10));
        const logoScale = 1 - 0.21 * compactLogo;
        this.logo.setScale(logoScale, logoScale, 1);
        this.logo.setPosition(0, top / scale - 72 - logoHeight * logoScale / 2, 0);
        let nextBottom = bottom / scale + 75;
        for (const [{ control }, gap] of [[this.settings, 28], [this.challenge, 17], [this.adventure, 0]] as const) {
            const { height } = control.getComponent(UITransform).contentSize;
            control.setPosition(0, nextBottom + height / 2, 0);
            nextBottom += height + gap;
        }

        this.overlay.getComponent(UITransform).setContentSize(width, height);
        this.dimmer.clear();
        this.dimmer.fillColor = new Color(4, 14, 10, 155);
        this.dimmer.rect(-width / 2, -height / 2, width, height);
        this.dimmer.fill();
        const modalScale = Math.min((safeWidth - 32) / 800, (safeHeight - 32) / 594, 0.85);
        this.dialog.node.setScale(modalScale, modalScale, 1);
        this.dialog.node.setPosition(centerX, (top + bottom) / 2 - safeHeight * 0.04, 0);
    }
}
