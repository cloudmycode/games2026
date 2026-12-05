import { _decorator, Color, Director, director, Graphics, Label, native, Sprite, SpriteFrame, tween, Tween, UIOpacity, UITransform, Vec3, view } from 'cc';
import * as cc from '../../migration/Creator2D';
import BasePanel from '../../core/component/BasePanel';
import { Core } from '../../core/Core';
import WXTTUtils from '../../core/manager/WXTTUtils';
import { gameText } from '../../ui/GameLanguage';
import { createUiChild, makeLabel, measureViewport } from '../../ui/PortraitLayout';

const { ccclass, property } = _decorator;
const gold = new Color(237, 195, 114);

@ccclass('LoadingWin')
export default class LoadingWin extends BasePanel {
    @property(SpriteFrame) private startupLogo: SpriteFrame;

    private background: Graphics;
    private logo: Sprite;
    private glow: Graphics;
    private logoOpacity: UIOpacity;
    private progress: Graphics;
    private status: Label;
    private progressValue = 0;

    onLoad(): void {
        cc.debug.setDisplayStats(false);
        cc.game.setFrameRate(60);
        this.background = createUiChild(this.node, 'Startup background').addComponent(Graphics);
        this.glow = createUiChild(this.node, 'Emblem glow').addComponent(Graphics);
        this.logo = createUiChild(this.node, 'Zuma emblem').addComponent(Sprite);
        this.logo.spriteFrame = this.startupLogo;
        this.logo.sizeMode = Sprite.SizeMode.CUSTOM;
        this.logo.trim = false;
        this.progress = createUiChild(this.node, 'Loading progress').addComponent(Graphics);
        this.status = makeLabel(this.node, 'Loading status', '', 16, gold);
        this.refreshProgress();
        this.layout();
        view.on('canvas-resize', this.layout, this);
        this.showEmblem();
    }

    start(): void {
        void this.load();
    }

    onDestroy(): void {
        view.off('canvas-resize', this.layout, this);
        Tween.stopAllByTarget(this.logo.node);
        if (this.logoOpacity) Tween.stopAllByTarget(this.logoOpacity);
    }

    private showEmblem(): void {
        if (cc.sys.isNative && cc.sys.os === cc.sys.OS.ANDROID) {
            director.once(Director.EVENT_AFTER_DRAW, () => {
                native.jsbBridgeWrapper.dispatchEventToNative('ZumaLoadingReady');
            });
            return;
        }
        const webSplash = cc.sys.isBrowser ? document.getElementById('zuma-startup') : null;
        if (webSplash) {
            director.once(Director.EVENT_AFTER_DRAW, () => {
                const animation = webSplash.querySelector('img')?.getAnimations?.()[0];
                if (animation?.playState === 'running') {
                    void animation.finished.then(() => webSplash.remove(), () => webSplash.remove());
                } else {
                    webSplash.remove();
                }
            });
            return;
        }
        if (cc.sys.isBrowser && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

        const node = this.logo.node;
        node.setScale(0.94, 0.94, 1);
        this.logoOpacity = node.addComponent(UIOpacity);
        this.logoOpacity.opacity = 89;
        tween(node).to(0.62, { scale: new Vec3(1, 1, 1) }, { easing: 'cubicOut' }).start();
        tween(this.logoOpacity).to(0.62, { opacity: 255 }, { easing: 'cubicOut' }).start();
    }

    private layout(): void {
        const { width, height, safeWidth, safeHeight, centerX, bottom, top } = measureViewport();
        const middle = (top + bottom) / 2;
        this.background.clear();
        this.background.fillColor = new Color(8, 24, 18);
        this.background.rect(-width / 2, -height / 2, width, height);
        this.background.fill();

        const logoWidth = Math.min(safeWidth * 0.48, safeHeight * 0.32, 258);
        const ratio = this.startupLogo.originalSize.height / this.startupLogo.originalSize.width;
        this.logo.node.getComponent(UITransform).setContentSize(logoWidth, logoWidth * ratio);
        this.logo.node.setPosition(centerX, middle + 25, 0);
        this.glow.node.setPosition(this.logo.node.position);
        this.glow.clear();
        this.glow.fillColor = new Color(24, 83, 53, 4);
        for (let ring = 0; ring < 12; ring++) {
            const radius = 0.79 - ring * 0.037;
            this.glow.circle(0, 0, logoWidth * radius);
            this.glow.fill();
        }
        this.progress.node.setPosition(centerX, bottom + Math.max(66, safeHeight * 0.16), 0);
        this.status.node.setPosition(centerX, this.progress.node.position.y - 25, 0);
        this.refreshProgress();
    }

    private refreshProgress(): void {
        const width = Math.min(measureViewport().safeWidth * 0.49, 220);
        this.progress.clear();
        this.progress.fillColor = new Color(44, 64, 48);
        this.progress.roundRect(-width / 2, -2, width, 4, 2);
        this.progress.fill();
        if (this.progressValue > 0) {
            this.progress.fillColor = gold;
            this.progress.roundRect(-width / 2, -2, width * this.progressValue, 4, 2);
            this.progress.fill();
        }
        this.status.string = gameText('正在加载', 'Loading') + '  ' + Math.round(this.progressValue * 100) + '%';
    }

    private async load(): Promise<void> {
        try {
            WXTTUtils.showShareMenu();
            WXTTUtils.initInterstitialAd();

            await new Promise<void>((resolve, reject) => {
                cc.resources.load('prefab/menu/MenuWin', cc.Prefab, (finished, total) => {
                    if (!cc.isValid(this, true)) return;
                    this.progressValue = Math.max(this.progressValue, Math.min(0.99, finished / Math.max(1, total)));
                    this.refreshProgress();
                }, error => error ? reject(error) : resolve());
            });
            if (cc.isValid(this, true)) Core.winManager.open('MenuWin', true);
        } catch (error) {
            if (!cc.isValid(this, true)) return;
            cc.error('Startup asset loading failed', error);
            this.status.string = gameText('加载失败 · 点击重试', 'Loading failed · Tap to retry');
            this.status.node.once(cc.Node.EventType.TOUCH_END, () => {
                this.progressValue = 0;
                this.refreshProgress();
                void this.load();
            });
        }
    }
}
