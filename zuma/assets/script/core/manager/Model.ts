import * as cc from "../../migration/Creator2D";

import GameModel from "../../modules/game/GameModel";
import GameConst from "../common/GameConst";
import Utils from "../utils/Utils";


export default class Model {
    public static game: GameModel = new GameModel();



    public static save(bRemote: boolean = false) {
        var obj = {}
        obj['game'] = Model.game.getUploadData()

        Model.savedata(obj, bRemote)
        // console.log('存储数据', obj)
    }

    public static recordChallengeScore(): void {
        if (Model.game.score > Model.game.challengeBest) {
            Model.game.challengeBest = Model.game.score;
            Model.save();
        }
    }

    public static getGameData() {
        let strdata = cc.sys.localStorage.getItem(GameConst.LocalDataKey);
        return strdata;
    }

    //数据提交来源
    //服务器过滤测试数据
    private static getorigin() {
        if (window['wx'] || window['tt'] || window["qq"])
            return "minigame"
        else
            return "test"
    }

    public static loadData() {
        var localdata = cc.sys.localStorage.getItem(GameConst.LocalDataKey);
        if (localdata) {
            localdata = JSON.parse(localdata);
            console.log('本地数据', localdata)
            Model.game.setData(localdata['game'])

        }

    }

    private static savedatatime: number = 0;
    //本地存数据
    private static savedata(data, bRemote: boolean = false) {
        cc.sys.localStorage.setItem("savedatatime", Utils.getServerTime());
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            //写本地            
            var strdata = JSON.stringify(data);
            cc.sys.localStorage.setItem(GameConst.LocalDataKey, strdata);

            data.game = {}
            //上传服务器
            if (Utils.getServerTime() - this.savedatatime > 60 * 3 * 1000 || bRemote) {
                this.savedatatime = Utils.getServerTime();
               // WXTTUtils.Instance().dealData(WXTT_ACTION.UPLOAD, data);
            }
        }
        else {
            var strdata = JSON.stringify(data);
            //  console.log('存储数据',strdata)
            cc.sys.localStorage.setItem(GameConst.LocalDataKey, strdata);

            data.game = {}
            if (Utils.getServerTime() - this.savedatatime > 60 * 3 * 1000 || bRemote) {
                this.savedatatime = Utils.getServerTime();
               // WXTTUtils.Instance().dealData(WXTT_ACTION.UPLOAD, data);
            }
        }
    }
}
