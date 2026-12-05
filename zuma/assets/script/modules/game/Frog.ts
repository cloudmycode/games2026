import * as cc from "../../migration/Creator2D";
import GameConst from "../../core/common/GameConst";
import { FrameAnimation } from "../../core/component/FrameAnimation";
import { Core } from "../../core/Core";
import Ball from "./Ball";

const { ccclass, property } = cc._decorator;
// Centers of the two openings in the launcher artwork at its prefab size.
const RESERVE_BALL_Y = 10.1;

@ccclass("Frog")
export default class Frog extends cc.Component {
    static readonly MUZZLE_DISTANCE = 34.1;

    private balls1: Array<Ball>;
    private balls2: Array<Ball>;

    @property(cc.Prefab)
    ballPrefab: cc.Prefab = null

    @property(FrameAnimation)
    fireArrow: FrameAnimation = null

    @property(FrameAnimation)
    clearAni: FrameAnimation = null

    @property(FrameAnimation)
    lightAni: FrameAnimation = null

    currentBall:Ball=null
    nextBall:Ball=null
    public canSwap = true;
    private launcherIdle?: cc.SpriteFrame;
    private launcherFire?: cc.SpriteFrame;

    @property(cc.Sprite)
    private frog: cc.Sprite=null

  

    @property(cc.Node)
    private aim: cc.Node = null;//瞄准


    @property(cc.Node)
    private clickArea: cc.Node=null
    


    setBalls(balls1, balls2) {
        this.balls1 = balls1;
        this.balls2 = balls2;
    }

    public setLauncherArt(idle: cc.SpriteFrame, fire: cc.SpriteFrame): void {
        this.launcherIdle = idle;
        this.launcherFire = fire;
        this.frog.spriteFrame = idle;
    }

    start(): void {





        this.nextBall=this.createBall()
        this.nextBall.node.setPosition(0, RESERVE_BALL_Y);

        this.currentBall = this.createBall();
        this.currentBall.node.setPosition(0, -Frog.MUZZLE_DISTANCE);


        this.setDepth()
       

        this.currentBall.play()
        this.nextBall.stop()
    }
    getBall() {
        var ball = this.currentBall
        cc.Tween.stopAllByTarget(ball.node);
        this.createNext()
        this.updateAim()
        return ball
    }
    createNext() {
      
        this.currentBall = this.nextBall
        cc.Tween.stopAllByTarget(this.currentBall.node);
        this.currentBall.node.setPosition(0, -Frog.MUZZLE_DISTANCE);

        this.nextBall = this.createBall();
        this.nextBall.node.setPosition(0, RESERVE_BALL_Y);
        

  

        this.setDepth()

        this.currentBall.play()
        this.nextBall.stop()

    }
    getBallCode() {
        var ids = []
        var balls = this.balls1.concat(this.balls2)
        for (var ball of balls) {
            ids.push(ball.code);
        }
        var id = 1;
        if (balls.length != 0) {
            var rnd = Math.floor(Math.random() * ids.length)
            id = ids[rnd]
        }
       return id
    }
    shoot() {
        this.frog.spriteFrame = this.launcherFire;
        Core.timer.register(0.1, this, this.changeShoot,1)
        this.check()

    }
    onDestroy(): void {
        Core.timer.clearAll(this);
    }

    changeShoot() {
        if (!cc.isValid(this.frog, true)) return;
        this.frog.spriteFrame = this.launcherIdle;
    }
    showAim(code) {
        this.aim.active = true      
        this.aim.color = GameConst.FontColor[code]

    }
    hideAim() {
        this.aim.active = false
    }
    hasAim() {
        return this.aim.active;
    }
    updateAim() {
        if (this.aim.active && this.currentBall) {
            this.showAim(this.currentBall.code)
        }
    }
    showFireArrow(bol) {
        if (bol) {
            this.clearSpecialProp()
            this.fireArrow.node.active = true
            this.fireArrow.frameRate=12
            this.fireArrow.play(1, 'fireArrow')
            this.currentBall.node.active = false
        } else {
            this.currentBall.node.active = true
            this.fireArrow.node.active = false
            this.fireArrow.stop()
        }
    }
    showClearAni(bol) {
        if (bol) {
            this.clearSpecialProp()
            this.clearAni.node.active = true
            this.clearAni.frameRate=12
            this.clearAni.play(1, 'clearAni')
            this.currentBall.node.active = false
        } else {
            this.currentBall.node.active = true
            this.clearAni.node.active = false
            this.clearAni.stop()
        }
    }
    showLightAni(bol) {
        if (bol) {
            this.clearSpecialProp()
            this.lightAni.node.active = true;
            this.lightAni.frameRate = 12;
            this.lightAni.play(1, 'lightCharge');
            this.currentBall.node.active = false;
        } else {
            this.currentBall.node.active = true
            this.lightAni.node.active = false
            this.lightAni.stop()
        }
    }
    isSpecialBall() {
        return this.fireArrow.node.active || this.clearAni.node.active || this.lightAni.node.active
    }
    getSpecialCode() {
        if (this.fireArrow.node.active)
            return GameConst.PROP.ARROW
        else if (this.clearAni.node.active)
            return GameConst.PROP.CLEAR
        else if (this.lightAni.node.active)
            return GameConst.PROP.LIGHT
        return 0
    }
    getClickArea() {
        return { x: this.node.x - this.clickArea.width * 0.5, y: this.node.y - this.clickArea.height * 0.5, w: this.clickArea.width, h: this.clickArea.height }
    }
    onSwapClick() {
        if (!this.canSwap || this.isSpecialBall())
            return
        console.log('swap')

        var temp = this.currentBall
        this.currentBall = this.nextBall
        this.nextBall = temp

        cc.Tween.stopAllByTarget(this.currentBall.node);
        cc.Tween.stopAllByTarget(this.nextBall.node);
        cc.tween(this.currentBall.node).to(0.1, { y: -Frog.MUZZLE_DISTANCE }).start();
        cc.tween(this.nextBall.node).to(0.1, { y: RESERVE_BALL_Y }).start();

        Core.soundManager.playSFX('sound/change')
        this.shoot()

        this.setDepth()
      

        this.currentBall.play()
        this.nextBall.stop()

        this.updateAim()
    }
    //发射后检查颜色
    check() {
        var ids = []
        var balls = this.balls1.concat(this.balls2)
        for (var ball of balls) {
            ids.push(ball.code);
        }
        if (balls.length == 0) return

        var index = ids.indexOf(this.currentBall.code)
        if (index == -1) {
            this.currentBall.code = ids[Math.floor(Math.random() * ids.length)]
            this.currentBall.play()
            this.nextBall.stop()
        }
        index = ids.indexOf(this.nextBall.code)
        if (index == -1) {
            this.nextBall.code = ids[Math.floor(Math.random() * ids.length)]
        }
        this.updateAim()

    }
    createBall() {
        var ids = []
        var balls=this.balls1.concat(this.balls2)
        for (var temp of balls) {
            ids.push(temp.code);
        }
        var id = 1;
        if (balls.length != 0) {
            var rnd = Math.floor(Math.random() * ids.length)
            id = ids[rnd]
        }
        var ball = cc.instantiate(this.ballPrefab)
        ball.parent=this.node
        const ballComponent = ball.getComponent(Ball);
        ballComponent.code = id;
        return ballComponent;
    }
    //清理特殊状态，闪电，同色，火箭,同一时刻存在一种
    clearSpecialProp() {
        this.lightAni.node.active = false
        this.lightAni.stop()

        this.fireArrow.node.active = false;
        this.fireArrow.stop()

        this.clearAni.node.active = false
        this.clearAni.stop()
    }
    setDepth()
    {
        this.nextBall.node.zIndex=0
        this.frog.node.zIndex=1
        this.currentBall.node.zIndex=2
        this.fireArrow.node.zIndex=2
        this.clearAni.node.zIndex=2
        this.lightAni.node.zIndex=2
        this.clickArea.zIndex=2    
    }
    onDisable(): void {
    }
}
