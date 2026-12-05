import LevelBase from "./LevelBase";

export default class Level4 extends LevelBase {


    constructor() {
        super();
        this.path1=[[980,141],[193,135],[108,135],[80,163],[80,364],[95,423],[144,438],[578,438],[626,423],[641,373],[641,245],[641,92],[626,56],[556,48],[238,48],[178,56],[167,92],[171,330],[193,379],[253,383],[507,381]]
        this.shooterPos=[[391,261]]

        this.decorationCount=2
        this.decoration1=['decoration/map4t1',612,90]
        this.decoration2=['decoration/map4t1',142,90]
        this.changeZorderIndex=1800
    }


}