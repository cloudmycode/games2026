import * as cc from "../../migration/Creator2D";

import { FrameAnimation } from "../../core/component/FrameAnimation";
import { Core } from "../../core/Core";
import { BOARD_ANGLE, createUiChild } from "../../ui/PortraitLayout";
import AnimationHelper from "./AnimationHelper";
import FeedbackArtwork from "./FeedbackArtwork";
import { MARBLE_ENTRY_INDEX } from "./TrackPosition";

const { ccclass, property } = cc._decorator;

const PROP_PULSE_MS = 1320;

@ccclass("Ball")
export default class Ball extends cc.Component {

    @property(FrameAnimation)
    ani: FrameAnimation = null;

    @property(cc.Node)
    private display: cc.Node = null;

 

    public _code: number = 0
    private _posIndex: number = -1

    public vx: number = 0
    public vy: number = 0
    public radians: number = 0
    private frame: number = 0;
    public isBacking: boolean = false;//是否正在回退

    private _prop: number = 0;
    private propTime = 0;
    private _stepData: any;

    public pathID: number = 1;
    private frameStep: number = 2;
    private _playing: boolean = false;
    private propGlow: cc.UIOpacity;

    private get rollingAnimation(): string {
        return 'move' + this.code;
    }
  
    get code(): number {
        return this._code
    }
    set code(value: number) {
        this._code = value;
        this.ani.play(1, this.rollingAnimation, 1);
    }
    set stepData(value) {
        this._stepData = value;
    }

    onLoad(): void {

        this.ani.frameRate=0.0000001

    }
    set posIndex(value) {
        if (this.ani.node.active) {
            if (value > this._posIndex) {
                this.nextFrame();
            }
            else if (value < this._posIndex) {
                this.prevFrame();
            }

        }
        if (value >= this._stepData.length) {
            value = this._stepData.length - 1;
        }
        else if (value <= 0) {
            value = 0;
        }
        //入口，以免露馅
        if (value < MARBLE_ENTRY_INDEX) {
            this.node.active = false
        } else {
            this.node.active = true
        }
        this._posIndex = value
        this.node.x = this._stepData[value][0]
        this.node.y = this._stepData[value][1]
        this.node.angle = this._stepData[value][2];
        if (this._prop) this.display.angle = -BOARD_ANGLE - this.node.angle;
    }
    get posIndex() {
        return this._posIndex
    }
    set prop(value: number) {
        this._prop = value;
        this.propTime = 0;
        cc.Tween.stopAllByTarget(this.display);
        this.display.opacity = 255;
        this.display.setScale(0.85, 0.85, 1);

        if (value === 0) {
            this.display.active = false;
            if (this.propGlow) this.propGlow.node.active = false;
            return;
        }

        const frame = AnimationHelper.getPowerUp(value);
        this.display.active = !!frame;
        this.display.getComponent(cc.Sprite).spriteFrame = frame ?? null;
        this.display.angle = -BOARD_ANGLE - this.node.angle;
        Core.soundManager.playSFX('sound/prop');

        if (frame) {
            this.propGlow ??= this.createPropGlow();
            this.propGlow.node.active = true;
            this.updatePropPulse();
            this.display.opacity = 175;
            cc.tween(this.display).to(0.18, { opacity: 255 }).start();
        } else if (this.propGlow) {
            this.propGlow.node.active = false;
        }
    }

    get prop(): number {
        return this._prop;
    }

    advancePropTime(milliseconds: number): void {
        this.propTime += milliseconds;
        if (this.propTime >= 30000) {
            this.prop = 0;
            return;
        }
        this.updatePropPulse();
    }

    private createPropGlow(): cc.UIOpacity {
        const node = createUiChild(this.node, 'Power-up icon glow');
        node.setSiblingIndex(this.display.getSiblingIndex());
        const sprite = node.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = FeedbackArtwork.propGlow;
        node.getComponent(cc.UITransform).setContentSize(34, 34);
        return node.addComponent(cc.UIOpacity);
    }

    private updatePropPulse(): void {
        if (!this.propGlow?.node.active) return;
        const breath = (1 + Math.cos(this.propTime * (2 * Math.PI / PROP_PULSE_MS))) / 2;
        this.propGlow.opacity = Math.round(45 + 210 * breath);
    }

    //------------显示下一帧------------------
    nextFrame() {
      
        if (this.frame + this.frameStep > 120) {
            this.frame = 1;
        } else {
            this.frame += this.frameStep;
        }
        if (this.ani)
            this.ani.play(this.frame, this.rollingAnimation, -1)
    }
    //------------显示上一帧------------------
    prevFrame() {
       
        if (this.frame - this.frameStep < 1) {
            this.frame = 120;
        } else {
            this.frame -= this.frameStep;
        }
        if (this.ani)
            this.ani.play(this.frame, this.rollingAnimation, 1)
    }
    play() {
        this._playing = true
        if (this.ani) {
            this.ani.frameRate = 60
            this.ani.play(1, this.rollingAnimation, -1)
           
            this.node.angle = 90
        }
    }
    stop() {
        this._playing = false
        if (this.ani)
            this.ani.play(1, this.rollingAnimation, 1)
        this.ani.frameRate = 0.0000001
    }



}
