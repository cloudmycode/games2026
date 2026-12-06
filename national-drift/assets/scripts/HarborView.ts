import { Camera, Color, DirectionalLight, Layers, Material, Mesh, MeshRenderer, Node, primitives, utils, Vec3, view } from 'cc';
import { DrivingSimulation } from './DrivingSimulation';
import { HarborEffects } from './HarborEffects';
import { HarborTrack, Hazard, TrackPoint } from './HarborTrack';
import { mudEdges, spikeSites } from './ObstacleSurface';
import { Racer } from './RaceSession';
import { ModelGeometry, VehicleModels } from './VehicleModels';
import { RoadRoute } from './MountainRoad';
import { courseRules } from './CourseRules';
import { GunBattle } from './GunBattle';
import { Loadout, WeaponFamily } from './PartsCatalog';
import { SupplyItem } from './SupplyPickups';
import { SupplyModels } from './SupplyModels';
import { SupplyBeams } from './SupplyBeams';
import { harborScenery } from './HarborScenery';
import { quarryScenery } from './QuarryScenery';
import { mountainScenery } from './MountainScenery';
import { windmillScenery, villageScale, windmillRotor, millRotorPivot, millModelScale } from './WindmillScenery';
import { windmillPalette } from './WindmillPalette';
import { townScenery,townPalette } from './TownScenery';
import { oasisScenery,oasisPalette } from './OasisScenery';
import { snowScenery,snowPalette } from './SnowScenery';
import { twilightScenery,twilightPalette } from './TwilightScenery';
import { MountainWater } from './MountainWater';
import { HarborArtManifest } from './HarborArtLayout';

interface StripMesh {
    positions: number[];
    indices: number[];
}

type RibbonEdge = number | ((distance: number) => number);

interface HitFlash {
    hit: DrivingSimulation['lastHit'];
    remaining: number;
    active: boolean;
    panels: MeshRenderer[];
}

export class HarborView {
    readonly harborArt: HarborArtManifest | null;
    private readonly world = new Node('Harbor 3D');
    private readonly materials = new Map<string, Material>();
    private readonly meshes: Mesh[] = [];
    private readonly cube: Mesh;
    private readonly supplyBeams: SupplyBeams;
    private readonly supplyModels = new SupplyModels();
    private readonly supplyNodes = new Map<number, { node: Node; kind: string }>();
    private readonly cars: Node[];
    private readonly guns: MeshRenderer[];
    private readonly armor: MeshRenderer[];
    private readonly bottles: MeshRenderer[];
    private readonly hitFlashes: HitFlash[];
    private readonly wreckStates: boolean[];
    private readonly wreckParts: MeshRenderer[][];
    private readonly effects: HarborEffects;
    private readonly mountainWater: MountainWater|null;
    private villageRotor: Node | null = null;
    private villageRotorAngle = 0;
    private readonly camera: Node;
    private readonly cameraAim = new Vec3();
    private readonly cameraBase = new Vec3();
    private readonly shakenPosition = new Vec3();
    private readonly screenPoint = new Vec3();
    private readonly screenPositions: Vec3[];
    private readonly strips = new Map<string, StripMesh>();
    private readonly wheelHeadings = new Map<number, number>();

    constructor(parent: Node, private readonly track: HarborTrack, private readonly racers: readonly Racer[],
        private readonly vehicleModels: VehicleModels, battle: GunBattle) {
        parent.addChild(this.world);
        this.cube = this.createMesh(primitives.box());
        if(track.id==='twilight')this.buildTwilightScenery();
        else if(track.id==='snow')this.buildSnowScenery();
        else if(track.id==='oasis')this.buildOasisScenery();
        else if (track.id === 'town') this.buildTownScenery();
        else if (track.id === 'windmill') this.buildWindmillScenery();
        else if (track.id === 'mountain') this.buildMountainScenery();
        else if (track.id === 'quarry') this.buildQuarryScenery();
        else this.buildHarborScenery();
        this.harborArt = null;
        if (track.id !== 'mountain' && track.id !== 'windmill' && track.id !== 'town' && track.id !== 'oasis' && track.id !== 'snow' && track.id !== 'twilight') {
            const scenery = this.node('Expanded course scenery', this.world);
            for (const child of [...this.world.children]) if (child !== scenery) child.setParent(scenery);
            scenery.setScale(courseRules[track.id].scale, 1, courseRules[track.id].scale);
        }
        this.buildRoad();
        this.cars = racers.map(racer => this.buildCar(racer));
        this.guns = this.cars.map((car, id) => {
            const renderer = this.node('Roof Machine Gun', car).addComponent(MeshRenderer);
            this.vehicleModels.weapon(renderer, racers[id].gun.level, racers[id].gun.family);
            return renderer;
        });
        this.armor = this.cars.map(car => this.node('Equipped Armor', car).addComponent(MeshRenderer));
        this.bottles = this.cars.map(car => {
            const node = this.node('Mounted Nitro Bottle', car); node.setPosition(0, .94, 1.20);
            node.setRotationFromEuler(0, 0, 90); node.setScale(.29, .29, .29);
            const renderer = node.addComponent(MeshRenderer); this.vehicleModels.bottle(renderer, 0); return renderer;
        });
        this.armor.forEach((renderer, id) => {
            renderer.enabled = track.id !== 'harbor' && id > 0;
            if (renderer.enabled) this.vehicleModels.armor(renderer, racers[id].car.vehicle, 1);
        });
        this.wreckStates = racers.map(() => false);
        this.wreckParts = this.cars.map(car => car.getComponentsInChildren(MeshRenderer)
            .filter(renderer => renderer.node.name !== 'Car shadow'));
        this.hitFlashes = this.cars.map((car, id) => ({
            hit: null, remaining: 0, active: false,
            panels: (id === 0 ? ['Player Body'] : ['Chassis'])
                .map(name => car.getChildByName(name)!.getComponent(MeshRenderer)!),
        }));
        this.screenPositions = racers.map(() => new Vec3());
        this.effects = new HarborEffects(this.world, racers, track, battle);
        this.camera = this.node('Overhead Camera', this.world);
        const camera = this.camera.addComponent(Camera);
        camera.projection = Camera.ProjectionType.ORTHO;
        camera.orthoHeight = 21;
        camera.near = 1;
        camera.far = 145;
        camera.visibility = Layers.Enum.DEFAULT;
        camera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
        camera.clearColor = new Color(track.id==='twilight'?twilightPalette.ground:track.id==='snow'?snowPalette.snow:track.id==='oasis' ? oasisPalette.sand : track.id === 'town' ? townPalette.grass : track.id === 'windmill' ? windmillPalette.grass : track.id === 'quarry' ? '#795a48' : track.id === 'mountain' ? '#3d6267' : '#247e91');
        this.mountainWater = track.id === 'mountain' ? new MountainWater(this.world,track) : null;
        this.supplyBeams = new SupplyBeams(this.world);
        const projection = this.node('Vehicle model projection light', this.world);
        projection.setPosition(30, 80, 20); projection.lookAt(Vec3.ZERO);
        const light = projection.addComponent(DirectionalLight);
        light.illuminance = 0; light.shadowEnabled = true;
        const shadows = this.world.scene!.globals.shadows;
        shadows.type = 0; // Planar projection reuses vehicle meshes without a shadow-map texture.
        shadows.planeDirection = new Vec3(0, 1, 0); shadows.planeHeight = .09;
        shadows.shadowColor = new Color(12, 18, 20, 60);
        for (const car of this.cars) this.setCarShadowCasting(car);
        this.setCarShadowsEnabled(true);
    }

    setCarShadowsEnabled(enabled: boolean): void {
        this.world.scene!.globals.shadows.enabled = enabled;
    }

    private setCarShadowCasting(car: Node): void {
        for (const renderer of car.getComponentsInChildren(MeshRenderer)) renderer.shadowCastingMode = 1;
    }

    sync(racers: readonly Racer[], dt: number, snap = false): void {
        if (snap) {
            this.effects.breakSkid();
            this.effects.breakMudTrails();
            this.effects.clearNitro();
            this.updateHitFlashes(0);
        }
        for (const { id, car } of racers) {
            const node = this.cars[id];
            node.active = true;
            if (this.wreckStates[id] !== car.destroyed) {
                this.wreckStates[id] = car.destroyed;
                for (const renderer of this.wreckParts[id]) this.vehicleModels.setWrecked(renderer, car.destroyed);
            }
            node.setPosition(car.x, .11, car.z);
            node.setRotationFromEuler(0, -car.heading * 180 / Math.PI, 0);
            const heading = this.wheelHeadings.get(id) ?? car.heading;
            const delta = Math.atan2(Math.sin(car.heading - heading), Math.cos(car.heading - heading));
            this.wheelHeadings.set(id, car.heading);
            const body = this.hitFlashes[id].panels[0];
            this.vehicleModels.simple.animate(body, car.speed, Math.max(-1, Math.min(1, delta / Math.max(.02, dt) * .45)), dt);
            this.vehicleModels.mountEquipment(this.guns[id], this.bottles[id], car.vehicle);
            const gun = racers[id].gun;
            this.guns[id].node.setRotationFromEuler(0, gun.family === 'sniper' && gun.targetId !== null ? -(gun.aimAngle - car.heading) * 180 / Math.PI : 0, 0);
            // Continuous jets must stay attached to the calibrated nozzle rather than recoil per fuel pulse.
            this.guns[id].node.setPosition(0, this.guns[id].node.position.y, gun.family === 'sniper' || gun.family === 'flame' ? 0 : gun.flash * 1.1);
        }
        const sim = racers[0].car;
        const blend = snap ? 1 : 1 - Math.exp(-dt * 4.8);
        const road = this.track.at(sim.trackDistance, sim.trackRoute);
        const ahead = this.track.at(sim.trackDistance + sim.speed * .52, sim.trackRoute);
        this.cameraAim.x += (sim.x + sim.vx * .20 + (ahead.x - road.x) * .48 - this.cameraAim.x) * blend;
        this.cameraAim.z += (sim.z + sim.vz * .20 + (ahead.z - road.z) * .48 - 2.2 - this.cameraAim.z) * blend;
        this.cameraBase.set(this.cameraAim.x, 43, this.cameraAim.z + 26);
        this.camera.setPosition(this.cameraBase);
        this.camera.lookAt(this.cameraAim);
    }

    updateEffects(dt: number, throttle: boolean, ambientOnly = false): void {
        if (this.villageRotor) {
            this.villageRotorAngle = (this.villageRotorAngle + dt * 9) % 360;
            this.villageRotor.setRotationFromEuler(0,0,this.villageRotorAngle);
        }
        this.effects.update(dt, throttle, this.camera, ambientOnly);
        this.applyScreenShake();
        this.mountainWater?.update(dt,this.camera);
    }

    get screenShake(): Readonly<{ x: number; y: number }> { return this.effects.screenShake; }

    clearScreenShake(): void {
        this.effects.clearScreenShake();
        this.applyScreenShake();
    }

    private applyScreenShake(): void {
        this.camera.setPosition(this.cameraBase);
        this.camera.lookAt(this.cameraAim);
        const { x, y } = this.screenShake;
        const units = 2 * this.camera.getComponent(Camera)!.orthoHeight / view.getVisibleSize().height;
        const right = this.camera.right, up = this.camera.up;
        this.shakenPosition.set(this.cameraBase.x - (right.x * x + up.x * y) * units,
            this.cameraBase.y - (right.y * x + up.y * y) * units,
            this.cameraBase.z - (right.z * x + up.z * y) * units);
        this.camera.setPosition(this.shakenPosition);
    }

    updateHitFlashes(dt: number): void {
        for (const { id, car } of this.racers) {
            const flash = this.hitFlashes[id];
            if (flash.hit !== car.lastHit) {
                flash.hit = car.lastHit;
                flash.remaining = flash.hit ? .16 : 0;
            } else {
                flash.remaining = Math.max(0, flash.remaining - dt);
            }
            const active = !car.destroyed && flash.remaining > 0;
            if (flash.active === active) continue;
            flash.active = active;
            if (car.destroyed) this.vehicleModels.setWrecked(flash.panels[0], true);
            else this.vehicleModels.setImpactFlash(flash.panels[0], active);
        }
    }

    projectCars(ui: Node): readonly Vec3[] {
        const camera = this.camera.getComponent(Camera)!;
        for (const { id, car } of this.racers) {
            this.screenPoint.set(car.x, 1.2, car.z);
            camera.convertToUINode(this.screenPoint, ui, this.screenPositions[id]);
            this.screenPositions[id].x -= this.screenShake.x;
            this.screenPositions[id].y -= this.screenShake.y;
        }
        return this.screenPositions;
    }

    resetEffects(): void {
        this.effects.reset();
        this.applyScreenShake();
        this.updateSupplies([]);
    }

    clearNitro(): void {
        this.effects.clearNitro();
    }

    setVisible(visible: boolean): void {
        const activated = visible && !this.world.active;
        this.world.active = visible;
        if (activated) for (const car of this.cars) this.vehicleModels.refreshVisibleMeshes(car);
    }

    updatePlayerModel(sim: DrivingSimulation, loadout: Loadout, family: WeaponFamily = 'rifle', bottleVariant = 0): void {
        const flash = this.hitFlashes[0];
        const renderer = flash.panels[0];
        this.vehicleModels.apply(renderer, sim.vehicle, loadout.tires);
        this.vehicleModels.weapon(this.guns[0], loadout.weapon, family);
        this.vehicleModels.armor(this.armor[0], sim.vehicle, loadout.armor);
        this.vehicleModels.bottle(this.bottles[0], bottleVariant);
        this.vehicleModels.setImpactFlash(renderer, flash.active);
        this.wreckParts[0] = this.cars[0].getComponentsInChildren(MeshRenderer).filter(part => part.node.name !== 'Car shadow');
        this.setCarShadowCasting(this.cars[0]);
    }

    updateOpponentModel(racer: Racer): void {
        const renderer = this.hitFlashes[racer.id].panels[0];
        this.vehicleModels.apply(renderer, racer.car.vehicle, racer.loadout.tires);
        this.vehicleModels.weapon(this.guns[racer.id], racer.gun.level, racer.gun.family);
        this.vehicleModels.armor(this.armor[racer.id], racer.car.vehicle, racer.loadout.armor);
        this.vehicleModels.setImpactFlash(renderer, false);
        this.wreckParts[racer.id] = this.cars[racer.id].getComponentsInChildren(MeshRenderer).filter(part => part.node.name !== 'Car shadow');
        this.setCarShadowCasting(this.cars[racer.id]);
    }

    headingForStick(x: number, y: number): number {
        const right = this.camera.right;
        const up = this.camera.up;
        const forward = this.camera.forward;
        // Intersect the camera's orthographic axes with the road plane.
        const alongRay = -(right.y * x + up.y * y) / forward.y;
        const roadX = right.x * x + up.x * y + forward.x * alongRay;
        const roadZ = right.z * x + up.z * y + forward.z * alongRay;
        return Math.atan2(roadX, -roadZ);
    }

    destroy(): void {
        this.mountainWater?.destroy();
        this.world.destroy();
        this.effects.destroy();
        this.supplyModels.destroy();
        this.supplyBeams.destroy();
        for (const mesh of this.meshes) mesh.destroy();
        for (const material of this.materials.values()) material.destroy();
    }

    updateSupplies(items: readonly SupplyItem[]): void {
        this.supplyBeams.update(items, this.camera);
        const alive = new Set(items.map(item => item.id));
        for (const [id, entry] of this.supplyNodes) if (!alive.has(id)) { entry.node.destroy(); this.supplyNodes.delete(id); }
        for (const item of items) {
            let entry = this.supplyNodes.get(item.id);
            if (entry && entry.kind !== item.kind) { entry.node.destroy(); this.supplyNodes.delete(item.id); entry = undefined; }
            if (!entry) {
                const node = this.node(item.kind === 'medical' ? 'Rotating Repair Supply' : item.kind === 'nitro' ? 'Rotating Nitro Supply' : 'Rotating Ammo Supply', this.world);
                const model = this.node(item.kind === 'medical' ? 'Repair Wrench' : item.kind === 'nitro' ? 'Blue Lightning Bottle' : 'Steel Ammo Magazine', node);
                model.setPosition(0, .15, 0); model.setRotationFromEuler(-36, 0, item.kind === 'medical' ? -12 : 12);
                const scale = 1.3 * (item.kind === 'ammo' ? 1.18 : 1);
                model.setScale(scale, scale, scale);
                this.supplyModels.apply(model, item.kind);
                entry = { node, kind: item.kind }; this.supplyNodes.set(item.id, entry);
            }
            const drop = Math.max(0, 1 - item.age / .42);
            entry.node.setPosition(item.x, .13 + Math.sin(item.age * 3.1) * .09 + 2.3 * drop * drop, item.z);
            entry.node.setRotationFromEuler(0, item.age * 70, 0);
        }
    }

    private node(name: string, parent: Node): Node {
        const node = new Node(name);
        node.layer = Layers.Enum.DEFAULT;
        parent.addChild(node);
        return node;
    }

    private material(color: string): Material {
        let material = this.materials.get(color);
        if (!material) {
            material = new Material();
            const vertex=color==='vertex'||color==='mist';
            material.initialize({ effectName: 'builtin-unlit', technique:color==='mist'?3:0, defines: { USE_VERTEX_COLOR: vertex } });
            material.setProperty('mainColor', new Color(vertex ? '#ffffff' : color));
            this.materials.set(color, material);
        }
        return material;
    }

    private createMesh(data: primitives.IGeometry): Mesh {
        const mesh = utils.createMesh(data, undefined, { calculateBounds: true });
        this.meshes.push(mesh);
        return mesh;
    }

    private model(node: Node, mesh: Mesh, color: string): void {
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = mesh;
        renderer.setMaterial(this.material(color), 0);
    }

    private box(parent: Node, name: string, x: number, y: number, z: number,
        width: number, height: number, depth: number, color: string): Node {
        const node = this.node(name, parent);
        node.setPosition(x, y, z);
        node.setScale(width, height, depth);
        this.model(node, this.cube, color);
        return node;
    }

    private ribbon(start: number, end: number, inside: RibbonEdge, outside: RibbonEdge, y: number, color: string,
        maxStep = 1.4, route: RoadRoute = 'main'): void {
        let mesh = this.strips.get(color);
        if (!mesh) {
            mesh = { positions: [], indices: [] };
            this.strips.set(color, mesh);
        }
        const parts = Math.max(1, Math.ceil((end - start) / maxStep));
        const startIndex = mesh.positions.length / 3;
        for (let i = 0; i <= parts; i++) {
            const distance = start + (end - start) * i / parts;
            const point = this.track.at(distance, route);
            for (const edge of [inside, outside]) {
                const lateral = typeof edge === 'number' ? edge : edge(distance);
                mesh.positions.push(point.x - point.tz * lateral, y, point.z + point.tx * lateral);
            }
            if (i < parts) {
                const first = startIndex + 2 * i;
                mesh.indices.push(first, first + 1, first + 3, first, first + 3, first + 2);
            }
        }
    }

    private buildRoad(): void {
        if (this.track.mountain) { this.buildMountainRoad(); return; }
        if(this.track.id==='snow'){this.buildSnowRoad();return;}
        if(this.track.id==='twilight'){this.buildTwilightRoad();return;}
        const { length, halfWidth: w, hazards } = this.track;
        const quarry = this.track.id === 'quarry',town=this.track.id==='town',oasis=this.track.id==='oasis';
        this.ribbon(0, length, -w - .65, w + .65, -.07, quarry ? '#42332b' : '#233530');
        this.ribbon(0, length, -w, w, 0, oasis ? '#545f62' : town ? '#5f757c' : quarry ? '#574f47' : '#505e59');
        for (const sign of [-1, 1]) {
            const border = sign * (w - .38);
            this.ribbon(0, length, border - .095, border + .095, .024, '#e1d5af');
            const kerbLength = 1.8;
            for (let distance = 0; distance < length; distance += kerbLength) {
                const min = sign > 0 ? w : -w - .45;
                this.ribbon(distance, Math.min(length, distance + kerbLength), min, min + .45, .13,
                    Math.round(distance / kerbLength) % 2 ? (oasis ? '#d87942' : town ? '#527c88' : quarry ? '#c26338' : '#c87b61') : '#e8dcb7');
            }
        }
        for (let distance = 5; distance < length - 3; distance += 5) {
            if (this.track.medianWidth(distance + 1) === 0) {
                this.ribbon(distance, distance + 2.1, -.065, .065, .026, quarry ? '#b3a48e' : '#95a399');
            }
        }

        for (let i = 0; i < 14; i++) {
            const left = -w + i * 2 * w / 14;
            const right = left + 2 * w / 14;
            const light = i % 2 === 0 ? '#ede9cb' : '#293934';
            this.ribbon(-.62, 0, left, right, .035, light);
            this.ribbon(0, .62, left, right, .035, i % 2 ? '#ede9cb' : '#293934');
        }

        for (const gate of this.track.gates.slice(1)) {
            for (const side of [-1, 1]) {
                this.trackMarker(gate, side * (w + 1.1), 'Checkpoint post', '#d3e9a6');
            }
        }

        for (const hazard of hazards) {
            const mud = hazard.kind === 'mud';
            if (mud) this.buildMud(hazard);
            else this.ribbon(hazard.start, hazard.end, hazard.inside, hazard.outside, .05, '#30393c');
            const warning = this.track.at(hazard.start - 4.2);
            const side = mud ? -1 : 1;
            this.trackMarker(warning, side * (w + .92), mud ? 'Mud warning' : 'Spikes warning', '#ff9e70');
        }
        this.buildSpikes();
        if (this.track.fork) this.buildFork();
        for (const [color, data] of this.strips) {
            this.model(this.node('Track surface ' + color, this.world), this.createMesh(data), color);
        }
        this.strips.clear();
    }

    private buildTwilightRoad():void {
        const length=this.track.length,width=(d:number):number=>this.track.widthAt(d);
        this.ribbon(0,length,d=>-width(d)-.48,d=>width(d)+.48,-.07,'#728ca3',.65);
        this.ribbon(0,length,d=>-width(d),width,0,twilightPalette.road,.65);
        for(const side of [-1,1]){
            this.ribbon(0,length,d=>side*(width(d)-.30)-.065,d=>side*(width(d)-.30)+.065,.026,'#f0e6cc',.65);
            for(let d=0;d<length;d+=1.8)this.ribbon(d,Math.min(length,d+1.8),at=>side*width(at)+(side<0?-.40:0),at=>side*width(at)+(side<0?0:.40),.13,Math.round(d/1.8)%2?'#60bdc8':'#eee5d1',.65);
        }
        for(let d=5;d<length-3;d+=5)this.ribbon(d,d+2.1,-.065,.065,.026,'#bccada');
        const w=this.track.halfWidth;
        for(let i=0;i<14;i++)for(let row=0;row<2;row++)this.ribbon((row-1)*.62,row*.62,-w+i*w/7,-w+(i+1)*w/7,.035,(i+row)%2?'#30415b':'#f1ecda');
        for(const gate of this.track.gates.slice(1))for(const side of [-1,1])this.trackMarker(gate,side*(width(gate.distance)+1.1),'City checkpoint post','#cce2e2');
        for(const [color,data]of this.strips)this.model(this.node('Twilight track surface '+color,this.world),this.createMesh(data),color);
        this.strips.clear();
    }

    private buildSnowRoad():void {
        const length=this.track.length,width=(d:number):number=>this.track.widthAt(d);
        this.ribbon(0,length,d=>-width(d)-.48,d=>width(d)+.48,-.07,'#7d9daf',.65);
        this.ribbon(0,length,d=>-width(d),width,0,'#485a67',.65);
        for(const side of [-1,1]){
            this.ribbon(0,length,d=>side*(width(d)-.30)-.065,d=>side*(width(d)-.30)+.065,.026,'#e4ece9',.65);
            for(let d=0;d<length;d+=1.8){
                this.ribbon(d,Math.min(length,d+1.8),at=>side*width(at)+(side<0?-.40:0),at=>side*width(at)+(side<0?0:.40),.13,Math.round(d/1.8)%2?'#d97367':'#f0f4ec',.65);
            }
        }
        for(let d=5;d<length-3;d+=5)this.ribbon(d,d+2.1,-.065,.065,.026,'#c2d1d7');
        const w=this.track.halfWidth;
        for(let i=0;i<14;i++)for(let row=0;row<2;row++)this.ribbon((row-1)*.62,row*.62,-w+i*w/7,-w+(i+1)*w/7,.035,(i+row)%2?'#293b49':'#f1f1df');
        for(const gate of this.track.gates.slice(1))for(const side of [-1,1])this.trackMarker(gate,side*(width(gate.distance)+1.1),'Snow checkpoint post','#dbeccc');
        for(const [color,data]of this.strips)this.model(this.node('Snow track surface '+color,this.world),this.createMesh(data),color);
        this.strips.clear();
    }

    private buildMountainRoad(): void {
        const mountain = this.track.mountain!, rails = new ModelGeometry();
        for (const route of ['main', 'outer'] as RoadRoute[]) {
            const start = route === 'main' ? 0 : mountain.start, end = route === 'main' ? this.track.length : mountain.end;
            const width = (d: number): number => this.track.widthAt(d, route);
            this.ribbon(start, end, d => -width(d) - .40, d => width(d) + .40, -.23, '#687571', .65, route);
            this.ribbon(start, end, d => -width(d), width, 0, '#3e4a50', .65, route);
            for (const side of [-1, 1]) {
                this.ribbon(start, end, d => side * (width(d) - .25) - .055,
                    d => side * (width(d) - .25) + .055, .026, '#e7dfbd', .7, route);
                for (let d = start; d < end; d += 1.25) {
                    const finish = Math.min(end, d + 1.25);
                    if (mountain.openEdge((d + finish) / 2, side, route)) continue;
                    const a = this.track.at(d, route), b = this.track.at(finish, route);
                    const point = (p: TrackPoint, y: number): [number, number, number] =>
                        [p.x - p.tz * side * (width(p.distance) + .06), y, p.z + p.tx * side * (width(p.distance) + .06)];
                    rails.polygon([point(a, .24), point(b, .24), point(b, .72), point(a, .72)], '#b3c3c6');
                    rails.polygon([point(b, .24), point(a, .24), point(a, .72), point(b, .72)], '#6e8792');
                    if (Math.floor(d / 1.25) % 3 === 0) {
                        const x = a.x - a.tz * side * (width(d) + .07), z = a.z + a.tx * side * (width(d) + .07);
                        rails.box('#50636b', [x, .32, z], [.13, .75, .13]);
                        rails.box('#ffc45e', [x, .77, z], [.17, .12, .17]);
                    }
                }
            }
            for (let d = start + 3; d < end - 2; d += 5) {
                this.ribbon(d, Math.min(end, d + 2), -.055, .055, .03, '#c0b792', .7, route);
            }
        }
        // Exposed bridge structure and transverse steel joints show the single-car bottleneck.
        for (let d = mountain.bridgeStart; d < mountain.bridgeEnd; d += 1.8) {
            this.ribbon(d, d + .07, -1.84, 1.84, .035, '#81949b', .3);
        }
        for (let i = 0; i < 14; i++) {
            const left = -5.5 + i * 11 / 14, right = left + 11 / 14;
            this.ribbon(-.62, 0, left, right, .04, i % 2 ? '#23323d' : '#f0e6c9');
            this.ribbon(0, .62, left, right, .04, i % 2 ? '#f0e6c9' : '#23323d');
        }
        for (const turn of mountain.turns) for (const side of [-1, 1]) {
            this.trackMarker(this.track.at((turn.start + turn.end) / 2), side * 6.15, 'Hairpin reflector', '#ffd58a');
        }
        for (const hazard of this.track.hazards) {
            if (hazard.kind === 'mud') this.buildMud(hazard);
            else this.ribbon(hazard.start, hazard.end, hazard.inside, hazard.outside, .05, '#30393c');
            this.trackMarker(this.track.at(hazard.start - 3), hazard.outside > 0 ? 6.3 : -6.3, 'Mountain hazard warning', '#ffb468');
        }
        this.buildSpikes();
        const railMesh = rails.mesh(); this.meshes.push(railMesh);
        this.model(this.node('Mountain silver guardrails', this.world), railMesh, 'vertex');
        for (const [color, data] of this.strips) this.model(this.node('Mountain road ' + color, this.world), this.createMesh(data), color);
        this.strips.clear();
    }

    private buildMountainScenery(): void {
        const scenery=this.node('Mountain alpine scenery',this.world);
        for(const {name,geometry,transparent} of mountainScenery(this.track)) {
            const mesh=geometry.mesh();this.meshes.push(mesh);
            this.model(this.node(name,scenery),mesh,transparent?'mist':'vertex');
        }
    }

    private buildWindmillScenery(): void {
        const scenery=this.node('Golden Windmill Village scenery',this.world);
        const scale=villageScale(this.track); scenery.setScale(scale,1,scale);
        for(const {name,geometry} of windmillScenery(this.track)) {
            const mesh=geometry.mesh();this.meshes.push(mesh);
            this.model(this.node(name,scenery),mesh,'vertex');
        }
        const mesh=windmillRotor().mesh();this.meshes.push(mesh);
        this.villageRotor=this.node('Windmill slowly turning sails',scenery);
        this.villageRotor.setPosition(42+millRotorPivot[0]*millModelScale,-.13+millRotorPivot[1]*millModelScale*.90,-13+millRotorPivot[2]*millModelScale);
        this.model(this.villageRotor,mesh,'vertex');
    }

    private buildTwilightScenery():void {
        const scenery=this.node('Twilight City Loop scenery',this.world);scenery.setScale(this.track.layoutScale,1,this.track.layoutScale);
        for(const {name,geometry}of twilightScenery(this.track)){const mesh=geometry.mesh();this.meshes.push(mesh);this.model(this.node(name,scenery),mesh,'vertex');}
    }

    private buildSnowScenery():void {
        const scenery=this.node('Cedar Lake scenery',this.world);scenery.setScale(this.track.layoutScale,1,this.track.layoutScale);
        for(const {name,geometry}of snowScenery(this.track)){const mesh=geometry.mesh();this.meshes.push(mesh);this.model(this.node(name,scenery),mesh,'vertex');}
    }

    private buildOasisScenery():void {
        const scenery=this.node('Red Sand Oasis scenery',this.world);scenery.setScale(this.track.layoutScale,1,this.track.layoutScale);
        for(const {name,geometry}of oasisScenery(this.track)){
            const mesh=geometry.mesh();this.meshes.push(mesh);this.model(this.node(name,scenery),mesh,'vertex');
        }
    }

    private buildTownScenery():void {
        const scenery=this.node('Qingshi Riverside Town scenery',this.world),scale=this.track.layoutScale;
        scenery.setScale(scale,1,scale);
        for(const {name,geometry}of townScenery(this.track)){
            const mesh=geometry.mesh();this.meshes.push(mesh);this.model(this.node(name,scenery),mesh,'vertex');
        }
    }

    private buildMud(hazard: Hazard): void {
        for (const [inset, y, color] of [[0, .052, '#967552'], [.22, .058, '#775237'], [.46, .064, '#68452e']] as const) {
            this.ribbon(hazard.start, hazard.end, d => mudEdges(hazard, d, inset)[0],
                d => mudEdges(hazard, d, inset)[1], y, color, .20);
        }
        const wet = { ...hazard, start: hazard.start + 1.1, end: hazard.end - 1.3,
            inside: hazard.inside + .9, outside: hazard.outside - .75 };
        this.ribbon(wet.start, wet.end, d => mudEdges(wet, d)[0], d => mudEdges(wet, d)[1], .07, '#593b2a', .2);
        let index = 0;
        for (let start = hazard.start + 1.8; start < hazard.end - 1.6; start += 1.4, index++) {
            const end = Math.min(start + .65 + .35 * Math.sin(index * 2.1), hazard.end - .7);
            const center = (d: number): number => {
                const [a, b] = mudEdges(hazard, d, .5);
                return a + (b - a) * (.30 + .38 * (index % 2)) + .10 * Math.sin((d - start) * 3);
            };
            // Short curved reflections and shallow ruts, rather than stripes across the whole puddle.
            const radius = (d: number): number => .055 * Math.sin(Math.PI * (d - start) / (end - start));
            this.ribbon(start, end, d => center(d) - radius(d), d => center(d) + radius(d), .077,
                index % 3 === 0 ? '#b18c61' : '#8d6847', .14);
        }
    }

    private buildSpikes(): void {
        const facets = ['#f0f6fa', '#b8c8d3', '#647582', '#d5e2e9'].map(color => ({ color, positions: [] as number[], indices: [] as number[] }));
        for (const site of spikeSites(this.track)) {
            const corners = [[-.24, -.24], [.24, -.24], [.24, .24], [-.24, .24]];
            for (let face = 0; face < 4; face++) {
                const data = facets[face], first = data.positions.length / 3;
                for (const [lateral, along] of [corners[face], corners[(face + 1) % 4], [0, 0]]) {
                    data.positions.push(site.x - site.tz * lateral + site.tx * along,
                        lateral === 0 && along === 0 ? site.height : .073,
                        site.z + site.tx * lateral + site.tz * along);
                }
                data.indices.push(first, first + 1, first + 2);
            }
        }
        for (const data of facets) {
            this.model(this.node('Silver spike facets ' + data.color, this.world), this.createMesh(data), data.color);
        }
    }

    private buildHarborScenery(): void {
        for (const { name, geometry } of harborScenery(this.track)) {
            const mesh = geometry.mesh(); this.meshes.push(mesh);
            this.model(this.node(name, this.world), mesh, 'vertex');
        }
    }

    private buildFork(): void {
        const { start, end } = this.track.fork!;
        const width = (d: number): number => this.track.medianWidth(d);
        this.ribbon(start, end, d => -width(d) - .16, d => width(d) + .16, .042, '#382a27');
        this.ribbon(start, end, d => -width(d), d => width(d), .22, '#b06a46');
        this.ribbon(start, end, d => -width(d) * .45, d => width(d) * .45, .245, '#d99158');
        for (let distance = start + 6; distance <= end - 6; distance += 4.8) {
            const point = this.track.at(distance);
            const post = this.box(this.world, 'Split median reflector', point.x, .45, point.z, .58, .54, .58, '#49332c');
            post.setRotationFromEuler(0, Math.atan2(-point.tx, point.tz) * 180 / Math.PI, 0);
            this.box(this.world, 'Split median amber cap', point.x, .74, point.z, .50, .14, .50, '#ffd391');
        }
        for (const sign of [-1, 1]) {
            const color = sign < 0 ? '#e4a15f' : '#8ed6be';
            for (let d = start - 15; d < end + 3; d += 4.8) {
                const side = sign * (2.65 + .45 * Math.min(1, (d - start + 15) / 15));
                this.ribbon(d, d + 2.55, side - .14, side + .14, .04, color);
                if (d < start + 2) this.ribbon(d + 1.8, d + 2.5, side - .46, side + .46, .041, color);
            }
            this.trackMarker(this.track.at(start - 6), sign * (this.track.halfWidth + 1.0),
                sign < 0 ? 'Shortcut amber post' : 'Bypass mint post', color);
        }
    }

    private buildQuarryScenery(): void {
        for (const { name, geometry } of quarryScenery(this.track)) {
            const mesh = geometry.mesh(); this.meshes.push(mesh);
            this.model(this.node(name, this.world), mesh, 'vertex');
        }
    }

    private trackMarker(point: TrackPoint, lateral: number, name: string, color: string): void {
        const x = point.x - point.tz * lateral;
        const z = point.z + point.tx * lateral;
        this.box(this.world, name, x, .78, z, .48, 1.62, .52, '#243c34');
        this.box(this.world, name + ' cap', x, 1.56, z, .7, .38, .68, color);
    }

    private buildCar(racer: Racer): Node {
        const car = this.node(racer.id === 0 ? 'Player Car' : racer.name, this.world);
        const renderer = this.node(racer.id === 0 ? 'Player Body' : 'Chassis', car).addComponent(MeshRenderer);
        this.vehicleModels.apply(renderer, racer.car.vehicle, racer.loadout.tires);
        return car;
    }
}

