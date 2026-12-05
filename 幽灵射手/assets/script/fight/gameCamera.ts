import { _decorator, Camera, Component, EffectAsset, Node, Vec3 } from 'cc';
import { DungeonBackdrop } from './dungeonBackdrop';
const { ccclass, property } = _decorator;
@ccclass('GameCamera')
export class GameCamera extends Component {

    public ndFollowTarget: Node = null!;//相机跟随的目标节点

    @property(EffectAsset)
    public mistEffect: EffectAsset = null!;

    private _oriCameraWorPos: Vec3 = new Vec3();//初始相机世界坐标
    private _targetCameraWorPos: Vec3 = new Vec3();//目标相机世界坐标
    private _curCameraWorPos: Vec3 = new Vec3();//目标相机世界坐标

    private _backdrop: DungeonBackdrop | undefined;

    start () {
        this._oriCameraWorPos = this.node.worldPosition.clone();
    }

    public resetCamera () {
        this._targetCameraWorPos.set(this._oriCameraWorPos);
    }

    public loadDungeonBackdrop (floor: number) {
        this._backdrop ??= new DungeonBackdrop(this.getComponent(Camera)!, this.mistEffect);
        return this._backdrop.load(floor);
    }

    onDestroy () {
        this._backdrop?.destroy();
    }

    lateUpdate () {
        if (this.ndFollowTarget?.active) {
            this._targetCameraWorPos = this._targetCameraWorPos.lerp(this.ndFollowTarget.worldPosition, 0.5);
            this._curCameraWorPos.set(this._oriCameraWorPos.x + this._targetCameraWorPos.x, this._oriCameraWorPos.y, this._oriCameraWorPos.z + this._targetCameraWorPos.z);
            this.node.setWorldPosition(this._curCameraWorPos);
        }
        this._backdrop?.update();
    }
}
