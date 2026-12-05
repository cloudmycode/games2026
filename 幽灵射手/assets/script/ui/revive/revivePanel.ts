import { _decorator, Button, Component, Node, SpriteComponent, LabelComponent, UITransformComponent } from 'cc';
import { AdMob } from '../../framework/adMob';
import { AudioManager } from '../../framework/audioManager';
import { clientEvent } from '../../framework/clientEvent';
import { constant } from '../../framework/constant';
import { text } from '../../framework/localization';
import { playerData } from '../../framework/playerData';
import { SdkUtil } from '../../framework/sdkUtil';
import { uiManager } from '../../framework/uiManager';
import { LocalizedLabel } from '../common/localizedLabel';

const { ccclass, property } = _decorator;
const reviveSeconds = 10;

@ccclass('RevivePanel')
export class RevivePanel extends Component {
    @property(SpriteComponent)
    public spPayIcon: SpriteComponent = null!;

    @property(LabelComponent)
    public lbLevel: LabelComponent = null!;

    @property(Node)
    public ndMask: Node = null!;

    @property(LabelComponent)
    public lbCountDown: LabelComponent = null!;

    private _countDown = reviveSeconds;
    private _onSkip?: () => void;
    private _adPending = false;
    private _offer = 0;

    public show (callback: () => void) {
        ++this._offer;
        this._onSkip = callback;
        this._adPending = false;
        this._countDown = reviveSeconds;
        this.lbLevel.string = String(playerData.instance.playerInfo.level);
        this._refreshCountdown();
        this._setButtonsEnabled(true);

        const label = this.node.getChildByPath('container/btnRevive/content/txt')?.getComponent(LocalizedLabel);
        if (AdMob.isAndroid) {
            label?.getComponent(UITransformComponent)?.setContentSize(245, 46);
            label?.setMessage('reviveWithAd');
            this.spPayIcon.node.active = true;
        } else {
            SdkUtil.updatePayIcon(constant.SHARE_ID.REVIVE, this.spPayIcon);
        }
    }

    public onBtnSkipClick () {
        if (!this._onSkip || this._adPending) return;
        AudioManager.instance.playSound(constant.SOUND.CLICK);
        this._close();
    }

    public onBtnReviveClick () {
        if (!this._onSkip || this._adPending) return;
        AudioManager.instance.playSound(constant.SOUND.CLICK);
        this._adPending = true;
        this._setButtonsEnabled(false);

        const offer = this._offer;
        if (AdMob.isAndroid) {
            AudioManager.instance.pauseAll();
            void AdMob.showReviveAd().then(result => {
                AudioManager.instance.resumeAll();
                if (!this._finishRequest(offer)) return;

                if (result === 'rewarded') {
                    this._revive();
                } else {
                    this._countDown = Math.max(this._countDown, 4);
                    this._refreshCountdown();
                    uiManager.instance.showTips(text(result === 'dismissed' ? 'reviveAdIncomplete' : 'reviveAdUnavailable'));
                }
            });
        } else {
            SdkUtil.pay(constant.SHARE_ID.REVIVE, (err: unknown) => {
                if (this._finishRequest(offer) && !err) this._revive();
            });
        }
    }

    private _finishRequest (offer: number) {
        if (offer !== this._offer || !this._onSkip || !this.node.activeInHierarchy) return false;
        this._adPending = false;
        this._setButtonsEnabled(true);
        return true;
    }

    private _revive () {
        this._onSkip = undefined;
        uiManager.instance.hideDialog('revive/revivePanel');
        clientEvent.dispatchEvent(constant.EVENT_TYPE.ON_REVIVE);
    }

    private _close () {
        const onSkip = this._onSkip;
        this._onSkip = undefined;
        onSkip?.();
        uiManager.instance.hideDialog('fight/fightPanel');
        uiManager.instance.hideDialog('revive/revivePanel');
        uiManager.instance.showDialog('settlement/settlementPanel');
    }

    private _setButtonsEnabled (enabled: boolean) {
        for (const button of this.getComponentsInChildren(Button)) {
            button.interactable = enabled;
        }
    }

    private _refreshCountdown () {
        this.lbCountDown.string = String(Math.ceil(this._countDown));
        this.ndMask.getComponent(UITransformComponent)?.setContentSize(260, 190 * (1 - this._countDown / reviveSeconds));
    }

    update (deltaTime: number) {
        if (!this._onSkip || this._adPending || SdkUtil.isWatchVideoAd) return;

        this._countDown = Math.max(0, this._countDown - deltaTime);
        this._refreshCountdown();
        if (this._countDown === 0) this._close();
    }
}
