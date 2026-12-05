import LevelBase from "./LevelBase";
export default class Level34 extends LevelBase {
    constructor() {
        super();
        this.path1 = [[102, -180], [102, 39], [103, 57], [130, 59], [366, 58], [510, 133], [588, 133], [609, 142], [619, 161], [619, 307], [606, 325], [584, 332], [137, 332], [117, 317], [110, 292], [112, 153], [125, 135], [150, 132], [418, 132], [460, 112], [527, 72], [662, 70], [687, 80], [703, 97], [705, 246], [693, 265], [662, 274], [206, 274], [184, 261], [178, 236], [191, 212], [214, 202], [537, 203]]
        this.shooterPos = [[50, 450], [700, 450]]
        this.shooterPosType = 2

        this.decorationCount = 2
        this.decoration1 = ['decoration/map34t1', 411, 65]
        this.decoration2 = ['decoration/map34t2', 571, 247]
        this.changeZorderIndex = 1600
    };
};