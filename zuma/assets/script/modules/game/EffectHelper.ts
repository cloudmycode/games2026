import * as cc from "../../migration/Creator2D";
import GameConst from "../../core/common/GameConst"
import { FrameAnimation } from "../../core/component/FrameAnimation"
import Utils from "../../core/utils/Utils"

export default class EffectHelper {


    constructor() { }

  

    public static createBlastEffect(parent: cc.Node, x, y, code) {
        var node = cc.createUiNode(parent)
        node.addComponent(cc.Sprite)
        var ani = node.addComponent(FrameAnimation)
        node.x = x 
        node.y = y 
        node.parent = parent
        node.on(FrameAnimation.COMPLETE,  () => {
            node.destroy()
        },this)
        ani.play(1, "blastEffect", 1)

      
        node.color = GameConst.FontColor[code]





    }
    public static createBombEffect(parent, x, y) {
        var node = cc.createUiNode(parent)
        node.addComponent(cc.Sprite)
        var ani = node.addComponent(FrameAnimation)
        node.x = x 
        node.y = y
        node.parent = parent
        node.on(FrameAnimation.COMPLETE,  () => {
            node.destroy()
        },this)
        ani.play(1, "bombAni", 1)

    }

    public static createPropTipEffect(parent, prop, x, y, code) {
        var str = ''
        if (prop == GameConst.PROP.BACK)
            str = 'effect/backani'
        else if (prop == GameConst.PROP.PAUSE)
            str = 'effect/pauseani'
        else if (prop == GameConst.PROP.SLOW)
            str = 'effect/slowani'
        let node = cc.createUiNode(parent)
        node.parent = parent
        var sp = node.addComponent(cc.Sprite)
        node.x = x
        node.y = y
        Utils.setSpriteFrame(sp, str,'texture')
        node.zIndex = 1006

       
        node.color = GameConst.FontColor[code]

        cc.tween(node).to(3, { y: y + 100 }).call(() => {
            node.destroy()
        }).start()
    }
}
