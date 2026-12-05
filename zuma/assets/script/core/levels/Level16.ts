import LevelBase from "./LevelBase";
export default class Level16 extends LevelBase {
    constructor() {
        super();
        this.path1 = [[95, -180], [97, 3], [100, 385], [105, 418], [129, 433], [615, 437], [649, 433], [675, 418], [682, 385], [680, 156], [669, 130], [642, 121], [280, 123], [250, 130], [235, 156], [231, 316], [240, 344], [265, 353], [548, 353], [585, 344], [596, 316], [596, 193], [592, 77], [585, 56], [556, 50], [235, 52], [198, 56], [179, 83], [179, 208], [175, 359]]
        this.shooterPos = [[430.95, 234.95]]

        this.decorationCount=1
        this.decoration1=['decoration/map16t2',548,67]        
        this.changeZorderIndex=1800

    };
};