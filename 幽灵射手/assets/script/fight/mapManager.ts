import { constant } from './../framework/constant';
import { Monster } from './monster';
import { Boss } from './boss';
import { _decorator, Component, Material, MeshRenderer, Node, Vec3 } from 'cc';
import { localConfig } from '../framework/localConfig';
import { poolManager } from '../framework/poolManager';
import { resourceUtil } from '../framework/resourceUtil';
import { GameManager } from './gameManager';
import { clientEvent } from '../framework/clientEvent';
import { AudioManager } from '../framework/audioManager';
import { getDungeonChapter } from './dungeonBackdrop';
const { ccclass, property } = _decorator;
//关卡模型管理组件（怪物、爱心、障碍、npc）
@ccclass('MapManager')
export class MapManager extends Component {
    public static isMapAnS: boolean = false;//是否是S型暗夜地图

    // 配色材质按相同顺序配对，包含地面和障碍物。
    @property([Material])
    private _brownStoneMaterials: Material[] = [];

    @property([Material])
    private _grayStoneMaterials: Material[] = [];

    private _ndAn: Node = null!;//默认暗夜地图节点
    private _ndAnS: Node = null!;//S型暗夜地图节点
    private _warpGateWorPos_1: Vec3 = new Vec3(16.42, 1.635, -0.82);//an地图传送门位置
    private _warpGateWorPos_2: Vec3 = new Vec3(34.664, 1.635, -20.082);//anS地图传送门位置
    private readonly _warpGateEulerAngles: Vec3 = new Vec3(0, 0, 0);//传送门运行时朝向
    private _ndWarpGate: Node = null!//传送门
    private _arrItem: Node[] = [];

    onEnable () {
        clientEvent.on(constant.EVENT_TYPE.SHOW_WARP_GATE, this._showWarpGate, this);
        clientEvent.on(constant.EVENT_TYPE.HIDE_WARP_GATE, this._hideWarpGate, this);
    }

    onDisable () {
        clientEvent.off(constant.EVENT_TYPE.SHOW_WARP_GATE, this._showWarpGate, this);
        clientEvent.off(constant.EVENT_TYPE.HIDE_WARP_GATE, this._hideWarpGate, this);
    }

    public async buildMap (mapName: string, floor: number) {
        const useSMap = mapName.startsWith('map1');
        const useBrownStone = getDungeonChapter(floor).brownStone;
        const currentTerrain = useSMap ? this._ndAnS : this._ndAn;
        const config = localConfig.instance;
        const rows = config.getTableArr(mapName).slice().reverse();
        const spawnModels = rows.map(async row => {
            const base = config.queryByID('base', row.ID);
            const prefab = await resourceUtil.loadModelRes(base.type + '/' + base.resName);
            return { row, base, prefab };
        });

        const [terrain, warpGate, models] = await Promise.all([
            currentTerrain ? null : resourceUtil.loadModelRes(useSMap ? 'scene/anS' : 'scene/an'),
            this._ndWarpGate ? null : resourceUtil.loadModelRes('warpGate/warpGate'),
            Promise.all(spawnModels),
            GameManager.scriptGameCamera.loadDungeonBackdrop(floor),
        ]);

        const scene = this.node.parent!;
        const pool = poolManager.instance;
        if (terrain) {
            const newTerrain = pool.getNode(terrain, scene);
            if (useSMap) this._ndAnS = newTerrain;
            else this._ndAn = newTerrain;
        }
        if (warpGate) {
            this._ndWarpGate = pool.getNode(warpGate, scene);
            this._ndWarpGate.active = false;
        }

        const activeTerrain = useSMap ? this._ndAnS : this._ndAn;
        this._applyStonePalette(activeTerrain, useBrownStone);
        if (this._ndAn) this._ndAn.active = !useSMap;
        if (this._ndAnS) this._ndAnS.active = useSMap;
        MapManager.isMapAnS = useSMap;

        const types = constant.BASE_TYPE;
        for (const { row, base, prefab } of models) {
            const groupName = base.type + 'Group';
            let group = this.node.getChildByName(groupName);
            if (!group) {
                group = new Node(groupName);
                group.parent = this.node;
            }

            const child = pool.getNode(prefab, group);
            this._arrItem.push(child);
            const position = (row.position || base.position).split(',');
            const angle = (row.angle || base.angle).split(',');
            const scale = (row.scale || base.scale).split(',');
            child.setPosition(Number(position[0]), Number(position[1]), Number(position[2]));
            child.eulerAngles = new Vec3(Number(angle[0]), Number(angle[1]), Number(angle[2]));
            child.setScale(Number(scale[0]), Number(scale[1]), Number(scale[2]));

            if (base.type === types.MONSTER) {
                child.getComponent(Monster)!.init(base, row);
                GameManager.arrMonster.push(child);
            } else if (base.type === types.BOSS) {
                GameManager.arrMonster.push(child);
                GameManager.ndBoss = child;
                GameManager.scriptBoss = child.getComponent(Boss)!;
                GameManager.scriptBoss.init(base, row);
            } else if (base.type === types.NPC || base.type === types.HEART) {
                GameManager.existentNum++;
            } else if (base.type === types.OBSTACLE) {
                this._applyStonePalette(child, useBrownStone);
            }
        }
        console.log('Loaded floor:', mapName);
    }

    private _applyStonePalette (node: Node, useBrownStone: boolean) {
        const from = useBrownStone ? this._grayStoneMaterials : this._brownStoneMaterials;
        const to = useBrownStone ? this._brownStoneMaterials : this._grayStoneMaterials;
        for (const renderer of node.getComponentsInChildren(MeshRenderer)) {
            renderer.sharedMaterials.forEach((material, index) => {
                if (!material) return;

                const replacement = to[from.indexOf(material)];
                if (replacement) renderer.setSharedMaterial(replacement, index);
            });
        }
    }

    /**
     * 回收模块
     */
    public recycle () {
        for (const item of this._arrItem) {
            poolManager.instance.putNode(item);
        }
        this._arrItem = [];
        this.node.removeAllChildren();
    }

    /**
     * 展示传送门
     *
     * @private
     * @memberof GameManager
     */
     private _showWarpGate () {
        AudioManager.instance.playSound(constant.SOUND.SHOW_WRAP_GATE);

        if (this._ndAn && this._ndAn.active) {
            this._ndWarpGate.setWorldPosition(this._warpGateWorPos_1);
        } else {
            this._ndWarpGate.setWorldPosition(this._warpGateWorPos_2);
        }

        // 两张地图的石门都沿 YZ 平面，门面和外射光由预制体内的粒子初始旋转对齐。
        this._ndWarpGate.eulerAngles = this._warpGateEulerAngles.clone();
        this._ndWarpGate.active = true;
    }

    /**
     * 隐藏传送门
     *
     * @private
     * @memberof GameManager
     */
    private _hideWarpGate () {
        if (this._ndWarpGate) {
            this._ndWarpGate.active = false;
        }
    }

    // update (deltaTime: number) {
    //     // [4]
    // }
}
