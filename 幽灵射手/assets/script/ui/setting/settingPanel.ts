import { uiManager } from './../../framework/uiManager';
import { AudioManager } from './../../framework/audioManager';
import { Button, Color, SpriteFrame, SpriteComponent, UITransform, Vec3, profiler, LabelComponent, sys } from 'cc';
import { _decorator, Component, Node } from 'cc';
import { StorageManager } from '../../framework/storageManager';
import { SdkUtil } from '../../framework/sdkUtil';
import { constant } from '../../framework/constant';
import { AdMob } from '../../framework/adMob';
import {
    getLanguagePreference, isLanguagePreference, LANGUAGE_CHANGED, languageEvents,
    languagePreferences, setLanguagePreference, text,
} from '../../framework/localization';
const { ccclass, property } = _decorator;

@ccclass('SettingPanel')
export class SettingPanel extends Component {
    @property(SpriteFrame)
    public sfSelect: SpriteFrame = null!;

    @property(SpriteFrame)
    public sfUnSelect: SpriteFrame = null!;

    @property(Node)
    public ndBtnVibration: Node = null!;

    @property(Node)
    public ndBtnMusic: Node = null!;

    @property(Node)
    public ndBtnDebug: Node = null!;

    @property([SpriteComponent])
    public languageButtons: SpriteComponent[] = [];
    
    private _isMusicOpen: boolean = false;
    private _isVibrationOpen: boolean = false;
    private _isDebugOpen: boolean = false;
    private _curDotPos: Vec3 = new Vec3();//当前选中点的位置
    private _adPrivacyButton?: Node;
    private _privacyPolicyButton?: Node;

    onLoad () {
        if (SdkUtil.debugToolsEnabled) return;
        const debugRow = this.ndBtnDebug?.parent;
        if (!debugRow) return;
        debugRow.active = false;
        const languageRow = debugRow.parent?.getChildByName('language');
        if (languageRow) {
            languageRow.setPosition(languageRow.position.x, debugRow.position.y, languageRow.position.z);
        }
    }

    onEnable () {
        languageEvents.on(LANGUAGE_CHANGED, this.refreshSettings, this);
        AdMob.privacyChanged.on('change', this._refreshAdPrivacyButton, this);
    }

    onDisable () {
        languageEvents.off(LANGUAGE_CHANGED, this.refreshSettings, this);
        AdMob.privacyChanged.off('change', this._refreshAdPrivacyButton, this);
    }

    public show () {
        this._isMusicOpen = AudioManager.instance.getAudioSetting(true);
        this._isVibrationOpen = StorageManager.instance.getGlobalData("vibration") ?? true;
        if (SdkUtil.debugToolsEnabled) this._isDebugOpen = StorageManager.instance.getGlobalData('debug') ?? false;
        this.refreshSettings();
    }

    private refreshSettings () {
        this._refreshAdPrivacyButton();
        this._changeState(this.ndBtnMusic, this._isMusicOpen);
        this._changeState(this.ndBtnVibration, this._isVibrationOpen);
        if (SdkUtil.debugToolsEnabled) this._changeState(this.ndBtnDebug, this._isDebugOpen);

        const preference = getLanguagePreference();
        this.languageButtons.forEach((sprite, index) => {
            const selected = languagePreferences[index] === preference;
            sprite.spriteFrame = selected ? this.sfSelect : this.sfUnSelect;
            const label = sprite.node.getChildByName('caption')?.getComponent(LabelComponent);
            if (label) {
                label.color = selected ? new Color(52, 30, 14, 255) : Color.WHITE;
            }
        });
    }

    private _refreshAdPrivacyButton () {
        if (!AdMob.isAndroid) return;

        this._adPrivacyButton ??= this._createPrivacyButton('adPrivacy', () => AdMob.showPrivacyOptions());
        this._privacyPolicyButton ??= this._createPrivacyButton('privacyPolicy', () => sys.openURL(AdMob.privacyPolicyUrl));
        const hasOptions = AdMob.needsPrivacyOptions;
        const hasPolicy = AdMob.privacyPolicyUrl.startsWith('https://');
        this._adPrivacyButton.active = hasOptions;
        this._adPrivacyButton.setPosition(hasPolicy ? -115 : 0, -229, 0);
        this._adPrivacyButton.getComponent(LabelComponent)!.string = text('adPrivacy');
        this._privacyPolicyButton.active = hasPolicy;
        this._privacyPolicyButton.setPosition(hasOptions ? 115 : 0, -229, 0);
        this._privacyPolicyButton.getComponent(LabelComponent)!.string = text('privacyPolicy');
    }

    private _createPrivacyButton (name: string, action: () => void) {
        const node = new Node(name);
        const container = this.node.getChildByName('container')!;
        node.layer = container.layer;
        node.parent = container;
        const label = node.addComponent(LabelComponent);
        label.fontSize = 21;
        label.lineHeight = 28;
        label.color = new Color(255, 224, 152);
        label.overflow = LabelComponent.Overflow.SHRINK;
        node.getComponent(UITransform)!.setContentSize(220, 32);
        node.addComponent(Button);
        node.on(Button.EventType.CLICK, () => {
            AudioManager.instance.playSound(constant.SOUND.CLICK);
            action();
        });
        return node;
    }

    private _changeState (ndParget: Node, isOpen: boolean) {
        let spCom = ndParget.getComponent(SpriteComponent) as SpriteComponent;
        let ndDot = ndParget.getChildByName("dot") as Node;
        let lbTxt = ndDot.getChildByName("txt")?.getComponent(LabelComponent) as LabelComponent;
        let ndDotPos = ndDot.position;

        if (isOpen) {
            spCom.spriteFrame = this.sfSelect;
            this._curDotPos.set(24, ndDotPos.y, ndDotPos.z);
            ndDot.setPosition(this._curDotPos);
            lbTxt.string = text('on');
        } else {
            spCom.spriteFrame = this.sfUnSelect;
            this._curDotPos.set(-24, ndDotPos.y, ndDotPos.z);
            ndDot.setPosition(this._curDotPos);
            lbTxt.string = text('off');
        }
    }

    public onBtnVibrationClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        this._isVibrationOpen = !this._isVibrationOpen;
        this._changeState(this.ndBtnVibration, this._isVibrationOpen);
        StorageManager.instance.setGlobalData("vibration", this._isVibrationOpen);
    }

    public onBtnMusicClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        this._isMusicOpen = !this._isMusicOpen;
        this._changeState(this.ndBtnMusic, this._isMusicOpen);

        if (this._isMusicOpen) {
            AudioManager.instance.openMusic();
            AudioManager.instance.openSound();
        } else {
            AudioManager.instance.closeMusic();
            AudioManager.instance.closeSound();
        }
    }

    public onBtnDebugClick () {
        if (!SdkUtil.debugToolsEnabled) return;
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        this._isDebugOpen = !this._isDebugOpen;
        this._changeState(this.ndBtnDebug, this._isDebugOpen);
        StorageManager.instance.setGlobalData("debug", this._isDebugOpen);

        this._isDebugOpen === true ? profiler.showStats() : profiler.hideStats();
    }

    public onBtnLanguageClick (_event: unknown, preference: string) {
        if (isLanguagePreference(preference)) {
            AudioManager.instance.playSound(constant.SOUND.CLICK);
            setLanguagePreference(preference);
        }
    }

    public onBtnCloseClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        uiManager.instance.hideDialog("setting/settingPanel");
    }

    // update (deltaTime: number) {
    //     // [4]
    // }
}
