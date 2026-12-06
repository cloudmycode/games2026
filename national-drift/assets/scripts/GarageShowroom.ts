import { Camera, Color, director, DirectionalLight, MeshRenderer, Node, Rect, SphereLight, Vec3 } from 'cc';
import { Vehicle } from './VehicleCatalog';
import { VehicleModels } from './VehicleModels';
import { Loadout, WeaponFamily } from './PartsCatalog';
import { studioEnvironment } from './StudioEnvironment';
import { Gear } from './EquipmentCatalog';

export interface ShowroomBounds {
    x: number;
    y: number;
    w: number;
    h: number;
}

// Dedicated 3D layer, separate from the race and the HUD.
const showroomLayer = 1 << 8;
const inspectionLayer = 1 << 9;

export class GarageShowroom {
    readonly root = new Node('Garage Showroom');
    private readonly stage = new Node('Display Position');
    private readonly turntable = new Node('Displayed Vehicle');
    private readonly camera: Camera;
    private readonly renderer: MeshRenderer;
    private readonly gun: MeshRenderer;
    private readonly armor: MeshRenderer;
    private readonly bottle: MeshRenderer;
    private library = false;
    private carYaw = 142;
    private carRotating = true;
    private yaw = 142;
    private idleDelay = 0;
    private readonly studio = new Node('Weapon Inspection Studio');
    private readonly orbit = new Node('Weapon Orbit');
    private readonly inspectionCamera: Camera;
    private readonly inspectionModels = new Map<string, Node>();
    private inspection = false;
    private importedWeaponInspection = false;
    private pitch = -8;
    private zoom = 1;
    private readonly environment = studioEnvironment();

    constructor(parent: Node, private readonly models: VehicleModels) {
        this.root.active = false;
        parent.addChild(this.root);
        this.root.addChild(this.stage);
        this.models.podium(this.stage, showroomLayer);
        this.stage.addChild(this.turntable);
        this.turntable.layer = showroomLayer;
        this.turntable.setScale(1.12, 1.12, 1.12);
        this.models.contactShadow(this.turntable, showroomLayer);
        this.renderer = this.turntable.addComponent(MeshRenderer);
        const gun = new Node('Showroom Roof Gun'), armor = new Node('Showroom Armor');
        for (const node of [gun, armor]) { node.layer = showroomLayer; this.turntable.addChild(node); }
        this.gun = gun.addComponent(MeshRenderer); this.armor = armor.addComponent(MeshRenderer);
        const bottle = new Node('Showroom Nitro Bottle'); bottle.layer = showroomLayer; this.turntable.addChild(bottle);
        bottle.setPosition(0, .94, 1.20); bottle.setRotationFromEuler(0, 0, 90); bottle.setScale(.29, .29, .29);
        this.bottle = bottle.addComponent(MeshRenderer); this.models.bottle(this.bottle, 0);

        const cameraNode = new Node('Showroom Camera');
        this.root.addChild(cameraNode);
        cameraNode.setPosition(0, 5.8, 11.7);
        cameraNode.lookAt(new Vec3(0, .35, 0));
        this.camera = cameraNode.addComponent(Camera);
        this.camera.projection = Camera.ProjectionType.ORTHO;
        this.camera.visibility = showroomLayer;
        this.camera.priority = 1;
        this.camera.near = .1;
        this.camera.far = 60;
        this.camera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
        this.camera.clearColor = new Color('#101c24');
        this.turntable.setRotationFromEuler(0, this.yaw, 0);

        this.root.addChild(this.studio); this.studio.addChild(this.orbit);
        this.models.weaponPodium(this.studio, inspectionLayer);
        const detailCamera = new Node('Perspective Weapon Camera'); this.studio.addChild(detailCamera);
        this.inspectionCamera = detailCamera.addComponent(Camera);
        this.inspectionCamera.projection = Camera.ProjectionType.PERSPECTIVE;
        this.inspectionCamera.fov = 33; this.inspectionCamera.near = .1; this.inspectionCamera.far = 40;
        this.inspectionCamera.visibility = inspectionLayer; this.inspectionCamera.priority = 2;
        this.inspectionCamera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
        this.inspectionCamera.clearColor = new Color('#101c24');
        const globals = director.getScene()!.globals;
        globals.skybox.envmap = this.environment.texture; globals.skybox.envLightingType = 1;
        const key = new Node('Warm Studio Key'); key.layer = inspectionLayer; this.studio.addChild(key);
        key.setPosition(3, 4, 3); key.lookAt(Vec3.ZERO);
        const sun = key.addComponent(DirectionalLight); sun.color = new Color('#fff0d8'); sun.illuminance = 100000; sun.visibility = inspectionLayer;
        for (const [name, x, y, z, color, flux] of [
            ['Blue Rim', -2.5, 1.8, -2.2, '#a6caff', 18000], ['Soft Fill', 1.8, .4, 3.0, '#fff1db', 9000],
        ] as const) {
            const lightNode = new Node(name); lightNode.layer = inspectionLayer; this.studio.addChild(lightNode); lightNode.setPosition(x, y, z);
            const light = lightNode.addComponent(SphereLight); light.color = new Color(color);
            light.size = 1; light.range = 14; light.luminousFlux = flux; light.visibility = inspectionLayer;
        }
        this.studio.active = false;
    }

    layout(bounds: ShowroomBounds, width: number, height: number): void {
        const scale = Math.min(bounds.w / (this.library ? 7.4 : 8.2), bounds.h / (this.library ? 4.9 : 5.35));
        this.camera.orthoHeight = height / (2 * scale);
        const offsetX = (bounds.x + bounds.w / 2 - width / 2) / scale;
        const offsetY = (bounds.y + bounds.h * .50 - height / 2) / scale;
        const up = this.camera.node.up;
        this.stage.setPosition(offsetX, offsetY * up.y, offsetY * up.z);
        this.inspectionCamera.rect = new Rect(bounds.x / width, bounds.y / height, bounds.w / width, bounds.h / height);
    }

    show(vehicle: Vehicle, loadout: Loadout, family: WeaponFamily = 'rifle', inspect = false, bottleVariant = 0, locked = false): void {
        this.library = false;
        const inspection = !locked && inspect && loadout.weapon > 0;
        this.importedWeaponInspection = inspection;
        if (inspection !== this.inspection) { this.yaw = inspection ? 49 : 142; this.pitch = -8; this.zoom = 1; }
        this.inspection = inspection; this.studio.active = inspection; this.stage.active = !inspection;
        if (inspection) {
            const key = family + loadout.weapon;
            let model = this.inspectionModels.get(key);
            if (!model) {
                model = this.models.weaponModels.createInspection(this.orbit, family, loadout.weapon, inspectionLayer);
                this.inspectionModels.set(key, model);
            }
            for (const [id, node] of this.inspectionModels) node.active = id === key;
            this.applyView();
        }
        this.models.apply(this.renderer, vehicle, loadout.tires);
        this.models.setPreviewLocked(this.renderer, locked);
        this.models.weapon(this.gun, loadout.weapon, family);
        this.models.armor(this.armor, vehicle, loadout.armor);
        this.models.bottle(this.bottle, bottleVariant);
        this.models.mountEquipment(this.gun, this.bottle, vehicle);
        this.bottle.enabled = !locked;
        if (locked) this.gun.enabled = this.armor.enabled = false;
        const activated = !this.root.active;
        this.root.active = true;
        if (activated) this.models.refreshVisibleMeshes(this.root);
    }

    showLibrary(vehicle: Vehicle, loadout: Loadout, family: WeaponFamily, item: Gear, level: number, bottleVariant: number,
        carBounds: ShowroomBounds, itemBounds: ShowroomBounds, width: number, height: number, rotating: boolean): void {
        if (!this.library) { this.yaw = 49; this.pitch = -8; this.zoom = 1; }
        this.library = this.inspection = true; this.carRotating = rotating;
        this.importedWeaponInspection = !!item.family;
        this.layout(carBounds, width, height);
        this.inspectionCamera.rect = new Rect(itemBounds.x / width, itemBounds.y / height, itemBounds.w / width, itemBounds.h / height);
        this.stage.active = this.studio.active = true;
        this.models.apply(this.renderer, vehicle, loadout.tires); this.models.setPreviewLocked(this.renderer, false);
        this.models.armor(this.armor, vehicle, loadout.armor); this.bottle.enabled = true;
        this.models.weapon(this.gun, loadout.weapon, family); this.models.bottle(this.bottle, bottleVariant);
        this.models.mountEquipment(this.gun, this.bottle, vehicle);
        const key = 'gear-' + item.id + '-' + level + '-' + (item.slot === 'armor' ? vehicle.id : '');
        let model = this.inspectionModels.get(key);
        if (!model) {
            model = item.family ? this.models.weaponModels.createInspection(this.orbit, item.family, level, inspectionLayer)
                : this.models.createGearPreview(this.orbit, inspectionLayer, item, vehicle);
            this.inspectionModels.set(key, model);
        }
        for (const [id, node] of this.inspectionModels) node.active = id === key;
        this.turntable.setRotationFromEuler(0, this.carYaw, 0); this.applyView();
        const activated = !this.root.active; this.root.active = true;
        if (activated) this.models.refreshVisibleMeshes(this.root);
    }

    drag(deltaX: number, deltaY = 0): void {
        this.idleDelay = this.library ? 0 : 1.3;
        if (this.inspection && !this.library) this.pitch = Math.max(-32, Math.min(28, this.pitch + deltaY * .23));
        this.rotate(deltaX * .48);
    }

    magnify(direction: number): void {
        this.zoom = Math.max(.8, Math.min(1.28, this.zoom + direction * .12)); this.applyView();
    }

    destroy(): void {
        this.inspectionModels.clear();
        this.root.destroy();
        this.environment.texture.destroy();
        for (const image of this.environment.images) image.destroy();
    }

    update(dt: number, dragging: boolean): void {
        if (!this.root.active) return;
        if (this.library && this.carRotating) { this.carYaw = (this.carYaw + Math.min(dt, .08) * 14) % 360; this.turntable.setRotationFromEuler(0, this.carYaw, 0); }
        if (dragging) return;
        if (this.idleDelay > 0) this.idleDelay -= dt;
        else this.rotate(Math.min(dt, .08) * (this.inspection ? 9 : 15));
    }

    private rotate(degrees: number): void {
        this.yaw = (this.yaw + degrees) % 360;
        this.applyView();
    }

    private applyView(): void {
        if (this.inspection) {
            this.orbit.setRotationFromEuler(this.pitch, this.yaw, -6);
            this.inspectionCamera.node.setPosition(0, (this.importedWeaponInspection ? .8 : 1.0) / this.zoom,
                (this.importedWeaponInspection ? 6.6 : 5.6) / this.zoom);
            this.inspectionCamera.node.lookAt(new Vec3(0, this.importedWeaponInspection ? 0 : -.28, 0));
        } else this.turntable.setRotationFromEuler(0, this.yaw, 0);
    }
}
