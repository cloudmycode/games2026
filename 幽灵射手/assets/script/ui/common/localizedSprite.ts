import { _decorator, Component, Sprite, SpriteFrame } from 'cc';
import { getLanguage, LANGUAGE_CHANGED, languageEvents } from '../../framework/localization';

const { ccclass, property, requireComponent } = _decorator;

@ccclass('LocalizedSprite')
@requireComponent(Sprite)
export class LocalizedSprite extends Component {
    @property(SpriteFrame)
    public englishFrame: SpriteFrame | null = null;

    private chineseFrame: SpriteFrame | null = null;

    onLoad() {
        this.chineseFrame = this.getComponent(Sprite)!.spriteFrame;
    }

    onEnable() {
        this.refresh();
        languageEvents.on(LANGUAGE_CHANGED, this.refresh, this);
    }

    onDisable() {
        languageEvents.off(LANGUAGE_CHANGED, this.refresh, this);
    }

    private refresh() {
        this.getComponent(Sprite)!.spriteFrame = getLanguage() === 'en' && this.englishFrame
            ? this.englishFrame
            : this.chineseFrame;
    }
}
