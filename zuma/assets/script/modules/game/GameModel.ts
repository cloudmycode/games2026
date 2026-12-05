import * as cc from "../../migration/Creator2D";
let savepars = [];
function save(target: any, propertyKey: string) {
    savepars.push(propertyKey);
}
const { ccclass, property } = cc._decorator;
@ccclass("GameModel")
export default class GameModel  {
   
    public stepData: Array<Array<number>>;
    @save
    public adventureLevel:number=1;//冒险关卡
    public selectedLevel:number=1
    public isChallenge = false;
    readonly challengeLevel = 12;
    @save public challengeBest = 0;

    public score:number=0
    public highscore:number=0
    @save
    public scores:any=[0];
    public maxCombo:number=0;
    constructor() { }

    
    
  
 
    public getUploadData(): object {
        var data = {}
        //this.serverTime = Utils.getServerTime();
        for (var i = 0; i < savepars.length; ++i) {
            data[savepars[i]] = this[savepars[i]];
        }

        return data;
    }
    public setData(data: any) {
        //初始化下数据       
        if (!data) {
            return;
        }
        for (var i = 0; i < savepars.length; ++i) {
            const element = data[savepars[i]];
            if (element != null || element != undefined) {
                if (Object.prototype.toString.call(element) == "[object Object]") {
                    for (const key in element) {
                        this[savepars[i]][key] = element[key];
                    }
                }
                else
                    this[savepars[i]] = element;
            }
        }

       // this.fixdata();
    }
   
}