import LevelBase from "./LevelBase";
export default class Level33 extends LevelBase {
    constructor() {
        super();
        this.pathCount=2
        this.path1 = [[-65, 45], [115, 49], [638, 45], [677, 47], [694, 64], [696, 93], [695, 372], [687, 393], [653, 406], [190, 406], [164, 396], [156, 372], [156, 184], [169, 162], [520, 158], [555, 164], [562, 191], [562, 292]]
        this.path2=[[841,457],[662,456],[120,456],[98,439],[92,407],[92,150],[102,120],[127,104],[604,103],[629,110],[632,146],[632,336],[617,351],[582,357],[235,356],[221,342],[221,234]]
        this.shooterPos = [[369.9, 259]]


        this.entryInfo1 = ['decoration/map63t1', 64, 5]
        this.entryInfo2 = ['decoration/map63t2', 613, 409]
        this.entryCount = 2
        
    };
};