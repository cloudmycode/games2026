import * as cc from "../../migration/Creator2D";
import GameConst from "../../core/common/GameConst";
import { FrameAnimation } from "../../core/component/FrameAnimation";
import { Core } from "../../core/Core";


//特殊球 彩色，火焰，雷电
const { ccclass, property } = cc._decorator;

@ccclass("SpecialBall")
export default class SpecialBall extends cc.Component {
    @property(FrameAnimation)
    private ani: FrameAnimation=null;

    public code: number = 0

    public vx: number = 0
    public vy: number = 0
    public radians: number = 0
    public finished: boolean = false


    start(): void {

        if (this.code == GameConst.PROP.ARROW) {

            this.ani.frameRate = 12

            this.ani.play(1, 'fireArrow')
        } else if (this.code == GameConst.PROP.CLEAR) {


            this.ani.frameRate = 12

            this.ani.node.y = -36
            this.ani.play(1, 'clearAni')

        } else if (this.code == GameConst.PROP.LIGHT) {
            const beam = this.ani.node;
            beam.name = 'Lightning strike';
            beam.angle = -90;
            beam.y = 36;
            const sprite = beam.getComponent(cc.Sprite);
            sprite.sizeMode = cc.Sprite.SizeMode.RAW;
            sprite.trim = false;
            beam.getComponent(cc.UITransform).setAnchorPoint(0, 0.5);
            this.ani.frameRate = 25;
            beam.once(FrameAnimation.COMPLETE, this.onLightEnd, this);
            this.ani.play(1, 'lightAni', 1);
            Core.soundManager.playSFX('sound/lighting');
        }

    }
    onLightEnd() {
        this.finished = true
    }


}
