import * as cc from "../migration/Creator2D";
import PoolManager from "./manager/PoolManager";
import WindowManager from "./manager/WindowManager";
import AudioMgr from "./utils/AudioMgr";
import Timer from "./utils/Timer";

//游戏核心封装
export class Core
{
    public static timer:Timer=new Timer()
    public static winManager:WindowManager=new WindowManager()
    public static soundManager:AudioMgr=new AudioMgr()
    public static pool:PoolManager=new PoolManager()
    static init(node)
    {
        Core.timer.initSchedule(node.addComponent(cc.Sprite))
    }
}