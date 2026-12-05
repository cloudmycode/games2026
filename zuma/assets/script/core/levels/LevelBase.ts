export default class LevelBase{
  
    public pathCount:number=1
    public path1:any;
    public path2:any;
    public path3:any;

    public stepData1:any
    public stepData2:any
    public stepData3:any

    public created1:number=0
    public created2:number=0
    public created3:number=0


    public ballCount=80
   

    //发射器位置类型 1=固定位置 2=区域移动
    public shooterPosType:number=1
    public shooterPos:any
    public shooterArea:any

    //入口信息
    public entryCount:number=0
    public entryInfo1:any
    public entryInfo2:any
    public entryInfo3:any

    //装饰物
    public decorationCount:number=0
    //[name,x,y]
    public decoration1:any
    public decoration2:any
    public decoration3:any
    public decoration4:any
    public decoration5:any
    //小球改变深度的ZorderIndex
    public changeZorderIndex:number=0
    //初始时候小球的深度
    public initBallZorder:number=2
    //遇到装饰物的时候小球深度，大于等于changeZorderIndex
    public crossZorder:number=0

    public colorCount:number=4

    public reset()
    {
        this.created1=0
        this.created2=0
        this.created3=0
    }

    
}