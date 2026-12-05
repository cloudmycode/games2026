import { _decorator, Button, Color, instantiate, Label, Node, Prefab, Sprite, SpriteFrame, UITransform, Vec2, view } from 'cc';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import Model from '../../core/manager/Model';
import { gameLanguage } from '../../ui/GameLanguage';
import { createUiChild, makeLabel, measureViewport, setSpriteCover } from '../../ui/PortraitLayout';
import AnimationHelper from '../game/AnimationHelper';
import LevelItem from './LevelItem';

const { ccclass, property } = _decorator;
const LEVELS_PER_PAGE = 12;
const LAST_PAGE = 10;
const ART_CENTER_X = 496;
const ART_CENTER_Y = 793;
const HEADER_Y = 191;
const TILE_SCALE = 0.9;
const GOLD = new Color(255, 222, 149);
const DISABLED_ARROW = new Color(116, 127, 105);

@ccclass('LevelWin')
export default class LevelWin extends BasePanel {
    @property(Prefab) private levelItemPrefab: Prefab;
    @property(SpriteFrame) private scenicCover: SpriteFrame;
    @property(SpriteFrame) private claySurface: SpriteFrame;
    @property(SpriteFrame) private leftColumn: SpriteFrame;
    @property(SpriteFrame) private rightColumn: SpriteFrame;
    @property(SpriteFrame) private lintel: SpriteFrame;
    @property(SpriteFrame) private foundation: SpriteFrame;
    @property(SpriteFrame) private backPlate: SpriteFrame;
    @property(SpriteFrame) private pageArt: SpriteFrame;
    @property(SpriteFrame) private arrowArt: SpriteFrame;

    private backdrop: Sprite;
    private stage: Node;
    private items: LevelItem[] = [];
    private pageText: Label;
    private next: Button;
    private previous: Button;
    private page = 1;

    onLoad(): void {
        this.backdrop = this.addArt(this.node, 'Level ruins', this.scenicCover);
        this.stage = createUiChild(this.node, 'Level selection');
        this.addStageArt('Clay surface', this.claySurface, 496, 880, 739, 1008);
        this.addStageArt('Left column', this.leftColumn, 113, 889, 169, 1056);
        this.addStageArt('Right column', this.rightColumn, 879, 887, 157, 1056);
        this.addStageArt('Foundation', this.foundation, 496, 1396, 880, 139);
        this.addStageArt('Lintel', this.lintel, 496, 373, 876, 114);

        const english = gameLanguage() === 'en';
        const headingPlate = this.addStageArt('Title plate', this.pageArt, 496, HEADER_Y, 552, 122);
        const heading = this.makeGoldLabel(headingPlate.node, 'Title', english ? 'Select Level' : '选择关卡', 75);
        if (!english) heading.fontFamily = 'PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif';

        const back = this.addStageArt('Back', this.backPlate, 113, HEADER_Y, 113, 106);
        const backArrow = this.addArt(back.node, 'Arrow', this.arrowArt);
        backArrow.node.getComponent(UITransform).setContentSize(33, 45);
        backArrow.node.setScale(-1, 1, 1);
        this.bindButton(back.node, () => {
            Core.soundManager.playSFX('sound/button');
            Core.winManager.open('MenuWin', true);
        });

        for (let i = 0; i < LEVELS_PER_PAGE; i++) {
            const node = instantiate(this.levelItemPrefab);
            node.layer = this.stage.layer;
            node.setPosition(270 + 225 * (i % 3) - ART_CENTER_X, ART_CENTER_Y - (533 + 209 * Math.floor(i / 3)), 0);
            node.setScale(TILE_SCALE, TILE_SCALE, 1);
            this.stage.addChild(node);
            this.items.push(node.getComponent(LevelItem));
        }

        this.addStageArt('Page plate', this.pageArt, 496, 1391, 476, 102);
        this.pageText = this.makeGoldLabel(this.stage, 'Page indicator', '', 50);
        this.pageText.node.setPosition(0, ART_CENTER_Y - 1391, 0);
        this.previous = this.addPageArrow('Previous page', 351, -1);
        this.next = this.addPageArrow('Next page', 641, 1);

        this.setPage(Math.ceil(Model.game.adventureLevel / LEVELS_PER_PAGE));
        this.layout();
        view.on('canvas-resize', this.layout, this);
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout, this);
    }

    start(): void {
        this.scheduleOnce(() => {
            Core.winManager.preload('GameWin');
            void AnimationHelper.loadBundle('map').then(map => AnimationHelper.prepareGameplay(map, 4)).catch(() => {
                // An explicit level load retries and reports any download error.
            });
        }, 0);
    }

    private layout(): void {
        const viewport = measureViewport();
        setSpriteCover(this.backdrop, viewport);
        const { centerX, top, bottom, safeWidth, safeHeight } = viewport;
        const scale = Math.min(safeWidth / 932, safeHeight / 1560);
        this.stage.setScale(scale, scale, 1);
        this.stage.setPosition(centerX, (top + bottom) / 2, 0);
    }

    private setPage(page: number): void {
        this.page = Math.max(1, Math.min(LAST_PAGE, page));
        this.pageText.string = this.page + ' / ' + LAST_PAGE;
        this.setArrowEnabled(this.previous, this.page > 1);
        this.setArrowEnabled(this.next, this.page < LAST_PAGE);
        const firstLevel = (this.page - 1) * LEVELS_PER_PAGE + 1;
        this.items.forEach((item, i) => item.setData(firstLevel + i));
    }

    private setArrowEnabled(button: Button, enabled: boolean): void {
        button.interactable = enabled;
        button.node.getComponentInChildren(Sprite).color = enabled ? Color.WHITE : DISABLED_ARROW;
    }

    private addPageArrow(name: string, x: number, direction: -1 | 1): Button {
        const node = createUiChild(this.stage, name);
        node.getComponent(UITransform).setContentSize(109, 102);
        node.setPosition(x - ART_CENTER_X, ART_CENTER_Y - 1391, 0);
        const icon = this.addArt(node, 'Arrow', this.arrowArt);
        icon.node.getComponent(UITransform).setContentSize(30, 42);
        if (direction < 0) icon.node.setScale(-1, 1, 1);
        return this.bindButton(node, () => {
            Core.soundManager.playSFX('sound/button');
            this.setPage(this.page + direction);
        });
    }

    private bindButton(node: Node, action: () => void): Button {
        const button = node.addComponent(Button);
        button.target = node;
        button.transition = Button.Transition.SCALE;
        button.zoomScale = 0.94;
        button.duration = 0.11;
        node.on(Button.EventType.CLICK, action, this);
        return button;
    }

    private addStageArt(name: string, frame: SpriteFrame, x: number, y: number, width: number, height: number): Sprite {
        const art = this.addArt(this.stage, name, frame);
        art.node.getComponent(UITransform).setContentSize(width, height);
        art.node.setPosition(x - ART_CENTER_X, ART_CENTER_Y - y, 0);
        return art;
    }

    private addArt(parent: Node, name: string, frame: SpriteFrame): Sprite {
        const node = createUiChild(parent, name);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = frame;
        return sprite;
    }

    private makeGoldLabel(parent: Node, name: string, text: string, size: number): Label {
        const label = makeLabel(parent, name, text, size, GOLD);
        label.fontFamily = 'Georgia, serif';
        label.isBold = true;
        label.enableShadow = true;
        label.shadowColor = new Color(28, 19, 6, 240);
        label.shadowOffset = new Vec2(0, -5);
        label.shadowBlur = 4;
        return label;
    }
}
