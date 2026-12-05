import * as cc from "../../migration/Creator2D";
import { allLevelsUnlocked } from './GamePreview';


export default class GameConst {



    public static LocalDataKey = allLevelsUnlocked ? 'cc-studio-zuma-preview' : 'cc-studio-zuma';

    static PROP =
        {
            ARROW: 1,//箭头
            AIM: 2,//瞄准
            PAUSE: 3,//暂停
            LIGHT: 4,//闪电
            SLOW: 5,//减速
            BACK: 6,//后退
            CLEAR: 7,//清除
            COLOR: 8,//变色
            BOMB: 9,//炸弹
        }


    static WinPath =
        {
            'MenuWin': 'prefab/menu/MenuWin',
            'GameWin': 'prefab/game/GameWin',
            'LoadingWin': 'prefab/loading/LoadingWin',
            'PauseWin': 'prefab/game/PauseWin', 
            'VictoryWin': 'prefab/game/VictoryWin', 
            'FailedWin': 'prefab/game/FailedWin', 
            'LevelWin': 'prefab/level/LevelWin', 
        }


    static EVENT =
        {

        }
    static FontColor =[null,cc.color(45,116,245),cc.color(134,255,61),cc.color(227,44,84),cc.color(170,45,244),cc.color(79,255,249)]
       




}



