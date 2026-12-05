import { _decorator, Button, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform, Vec2 } from 'cc';
import { Core } from '../../core/Core';
import { allLevelsUnlocked } from '../../core/common/GamePreview';
import Model from '../../core/manager/Model';
import { createUiChild, makeLabel } from '../../ui/PortraitLayout';

const { ccclass, property } = _decorator;
const TILE_WIDTH = 214;
const TILE_HEIGHT = 198;
const GOLD = new Color(255, 220, 142);

@ccclass('LevelItem')
export default class LevelItem extends Component {
    @property(SpriteFrame) private clearedArt: SpriteFrame;
    @property(SpriteFrame) private currentArt: SpriteFrame;
    @property(SpriteFrame) private sealedArt: SpriteFrame;
    @property(SpriteFrame) private sealArt: SpriteFrame;
    @property(SpriteFrame) private starArt: SpriteFrame;

    private face: Sprite;
    private seal: Sprite;
    private number: Label;
    private stars: Sprite[] = [];
    private button: Button;
    private level = 1;

    onLoad(): void {
        this.node.getComponent(UITransform).setContentSize(TILE_WIDTH, TILE_HEIGHT);
        this.face = this.addFace(this.node, 'Tile art', TILE_WIDTH, TILE_HEIGHT);

        this.number = makeLabel(this.node, 'Level number', '', 84, GOLD);
        this.number.fontFamily = 'Georgia, serif';
        this.number.isBold = true;
        this.number.enableShadow = true;
        this.number.shadowColor = new Color(32, 20, 6, 235);
        this.number.shadowOffset = new Vec2(0, -4);
        this.number.shadowBlur = 3;
        this.number.node.setPosition(0, 26, 0);

        this.seal = this.addFace(this.node, 'Vine seal', 168, 57);
        this.seal.spriteFrame = this.sealArt;
        this.seal.node.setPosition(0, -41, 0);

        for (let i = 0; i < 3; i++) {
            const star = this.addFace(this.node, 'Star ' + (i + 1), 44, 44);
            star.spriteFrame = this.starArt;
            star.node.setPosition((i - 1) * 44, -41, 0);
            this.stars.push(star);
        }

        this.button = this.node.addComponent(Button);
        this.button.target = this.node;
        this.button.transition = Button.Transition.SCALE;
        this.button.zoomScale = 0.96;
        this.button.duration = 0.11;
        this.node.on(Button.EventType.CLICK, this.onItemClick, this);
    }

    setData(level: number): void {
        this.level = level;
        const frontier = Model.game.adventureLevel;
        const sealed = level > frontier && !allLevelsUnlocked;
        const best = Model.game.scores[level - 1] ?? -1;
        const cleared = level < frontier || (allLevelsUnlocked && best > 0);
        this.node.name = 'Level ' + level;
        this.button.interactable = !sealed;
        this.face.spriteFrame = sealed ? this.sealedArt : cleared ? this.clearedArt : this.currentArt;
        this.face.color = sealed ? new Color(172, 183, 145) : Color.WHITE;
        this.seal.node.active = sealed;

        this.number.string = String(level);
        this.number.color = sealed ? new Color(204, 197, 152) : cleared ? new Color(255, 237, 184) : GOLD;

        const score = cleared ? Math.max(0, best) : 0;
        const scoreBase = ((level - 1) * 2 + 70) * 10;
        this.stars.forEach((star, i) => {
            star.node.active = !sealed;
            star.color = score >= scoreBase * (i + 1) ? Color.WHITE : new Color(44, 57, 38);
        });
    }

    private addFace(parent: Node, name: string, width: number, height: number): Sprite {
        const node = createUiChild(parent, name);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        node.getComponent(UITransform).setContentSize(width, height);
        return sprite;
    }

    private onItemClick(): void {
        if ((!allLevelsUnlocked && this.level > Model.game.adventureLevel) || Core.winManager.isShow('GameWin')) return;
        Core.soundManager.playSFX('sound/button');
        Model.game.isChallenge = false;
        Model.game.selectedLevel = this.level;
        Core.winManager.open('GameWin', true);
    }
}
