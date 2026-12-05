import LevelBase from "./LevelBase";

export default class Level11 extends LevelBase {


    constructor() {
        super();
        this.path1=[[359,146],[212,214],[140,262],[97,296],[72,333],[76,371],[120,402],[181,423],[237,432],[300,438],[375,442],[456,441],[538,427],[609,402],[664,356],[687,307],[687,240],[664,175],[630,124],[575,83],[506,58],[420,48],[315,49],[216,62],[135,83],[84,110],[76,151],[105,202],[201,277],[256,311],[300,331],[370,355],[449,370],[523,364],[585,322],[609,271],[607,219],[575,166],[521,131],[456,110],[375,102],[310,102],[231,122],[169,138]]
        this.shooterPos=[[401.95,221.95]]

        this.decorationCount=1        
        this.decoration1=['decoration/map3t1',113,204]
        this.changeZorderIndex=1800
        this.crossZorder=2
        this.initBallZorder=0

        this.entryInfo1=['decoration/map3t2',160,172]
        this.entryCount=1

    }


}