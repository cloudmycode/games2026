import { _decorator, Color, Component, Node, Sprite, SpriteFrame, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { constant } from '../../framework/constant';
import { uiManager } from '../../framework/uiManager';
import { clientEvent } from '../../framework/clientEvent';
import { GameManager } from '../../fight/gameManager';

const { ccclass, property } = _decorator;

@ccclass('LoadingPanel')
export class LoadingPanel extends Component {
    @property(UIOpacity)
    public overlay: UIOpacity = null!;

    @property(SpriteFrame)
    public mistFrame: SpriteFrame = null!;

    private _fade: Tween<UIOpacity> | undefined;
    private _mist: Node | undefined;
    private _mistTween: Tween<Node> | undefined;
    private _ready = false;
    private _hideRequested = false;
    private _afterLoad: (() => void) | undefined;

    onEnable () {
        clientEvent.on(constant.EVENT_TYPE.HIDE_LOADING_PANEL, this.hideWhenReady, this);
    }

    onDisable () {
        clientEvent.off(constant.EVENT_TYPE.HIDE_LOADING_PANEL, this.hideWhenReady, this);
        this._fade?.stop();
        this._mistTween?.stop();
    }

    public show (loadFloor?: () => void) {
        this._fade?.stop();
        this._ready = false;
        this._hideRequested = false;
        this._afterLoad = undefined;
        this.overlay.opacity = 0;
        this.playMist();
        this._fade = tween(this.overlay)
            .to(0.24, { opacity: 255 })
            .call(() => {
                loadFloor?.();
                this._ready = true;
                if (this._hideRequested) {
                    this.finish();
                }
            })
            .start();
    }

    private playMist () {
        if (!this.mistFrame) return;

        if (!this._mist) {
            this._mist = new Node('Transition mist');
            this._mist.layer = this.node.layer;
            this._mist.parent = this.node;
            this._mist.setSiblingIndex(1);
            const sprite = this._mist.addComponent(Sprite);
            sprite.spriteFrame = this.mistFrame;
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.color = new Color(171, 186, 196, 94);
        }

        this._mistTween?.stop();
        const frameSize = this.mistFrame.originalSize;
        const panel = this.getComponent(UITransform)!;
        const width = panel.width * 1.65;
        this._mist.getComponent(UITransform)!.setContentSize(width, width * frameSize.height / frameSize.width);
        this._mist.setPosition(-panel.width * 0.40, -panel.height * 0.38, 0);
        this._mistTween = tween(this._mist)
            .to(0.70, { position: new Vec3(panel.width * 0.38, -panel.height * 0.26, 0) }, { easing: 'sineOut' })
            .start();
    }

    private hideWhenReady (afterLoad?: () => void) {
        this._afterLoad = afterLoad;
        this._hideRequested = true;
        if (this._ready) {
            this.finish();
        }
    }

    private finish () {
        this._ready = false;
        this._afterLoad?.();
        this._afterLoad = undefined;
        GameManager.scriptGameCamera.resetCamera();
        this._fade = tween(this.overlay)
            .to(0.32, { opacity: 0 })
            .call(() => {
                uiManager.instance.hideDialog('loading/loadingPanel');
                uiManager.instance.showDialog('fight/fightPanel');
            })
            .start();
    }
}
