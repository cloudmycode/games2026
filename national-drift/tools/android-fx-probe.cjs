/* Disposable render fixture in the EXPORTED debug script, never in game source.
 * Re-export with build-android.ps1 after using this tool before publishing an APK. */
const fs=require('node:fs'),path=require('node:path');
fs.mkdirSync(path.resolve('output/android-effects-economy-20261115'),{recursive:true});
const file=path.resolve('build/android/data/assets/main/index.js');
let script=fs.readFileSync(file,'utf8');
if(!script.includes('NATIONAL_DRIFT_FX_PROBE'))fs.copyFileSync(file,path.resolve('output/android-effects-economy-20261115/probe-original-index.js'));
if(script.includes('NATIONAL_DRIFT_FX_PROBE')){
 const begin=script.indexOf('update(dt) {',script.indexOf('class RacePrototype extends Component'))+'update(dt) {'.length;
 const end=script.indexOf('this.resultFlow.update(dt);',begin);
 if(end<begin)throw Error('Cannot replace previous fixture');
 script=script.slice(0,begin)+'\n          '+script.slice(end);
}
const start=script.indexOf('class RacePrototype extends Component'),index=script.indexOf('update(dt) {',start);
if(start<0||index<0)throw Error('Debug RacePrototype.update not found');
const probe=String.raw`
          // NATIONAL_DRIFT_FX_PROBE: controlled isolated rendering, no career settlement.
          if (!this.world || !this.front || !this.hud || !this.progression.available) return;
          if(!this.vehicleModels.simple.ready||!this.vehicleModels.weaponModels.ready||!this.front.ui.transport.loaded)return;
          this.front.hide(); this.results?.hide(); this.tracksOpen=this.garageOpen=this.equipmentOpen=this.controlsOpen=false;
          this.tutorial.stage=null; this.raceStartDelay=null;
          this.__fxClock=(this.__fxClock||0)+dt;
          const stage=Math.floor(this.__fxClock/5)%5;
          if(this.__fxStage!==stage){
            this.__fxStage=stage;this.__fxLogged=false;
            this.__fxBlast=false;
            this.race.restart();this.applyVehicle();this.race.phase='racing';
            for(const r of this.race.racers.slice(1)){r.car.x+=70;r.car.z+=70;r.gun.level=0;}
            this.world.sync(this.race.racers,0,true);
            if(stage===3){const c=this.race.racers[1].car;c.x=this.sim.x+3;c.z=this.sim.z;c.damage('bullet',9999);}
            if(stage===2)this.vehicleModels.weapon(this.world.guns[0],1,'pistol');
          }
          this.race.phase='racing';this.sim.time=this.__fxClock;this.sim.speed=stage===1?15:0;
          this.sim.boost=stage===1?2:0;this.sim.energy=100;
          if(stage===2&&this.__fxClock%5>.50){const p=this.race.racers[0],g=p.gun;g.family='pistol';g.level=1;g.ammo=40;this.race.weapons.fire(p);}
          if(stage===4&&!this.__fxBlast&&this.__fxClock%5>.50){this.__fxBlast=true;this.race.weapons.explosions.push({x:this.sim.x+3,z:this.sim.z,age:0,radius:3.4,sequence:1});}
          // Hold the sampled art frame long enough for ADB screenshot latency.
          // This isolated fixture verifies rendering, never weapon timing or gameplay.
          const hold=(stage===2&&this.__fxClock%5>.57)||(stage===4&&this.__fxClock%5>.64);
          this.race.weapons.update(hold?0:dt,this.race.racers,false,false);
          this.world.sync(this.race.racers,dt);this.world.updateEffects(dt,true);this.draw();
          this.showroom.root.active=false;this.world.setVisible(true);this.hud.canvasNode.active=false;
          if(!this.__fxLogged&&this.__fxClock%5>(stage===2?.54:.6)&&(stage!==2||this.world.effects.gunEffects.mesh.indexCount>0)){
            this.__fxLogged=true;const e=this.world.effects;
            const sample=m=>{const ia=m.renderer.model?.subModels[0]?.inputAssembler;return {vertices:m.vertices,indices:m.indexCount,active:m.renderer.enabledInHierarchy,model:!!m.renderer.model,ia:ia?{indexCount:ia.indexCount,vertexCount:ia.vertexCount}:null,primitive:m.mesh.struct.primitives[0].indexView,bounds:m.mesh.struct.minPosition,enabled:m.renderer.enabled}};
            console.log('FX-PROBE '+JSON.stringify({stage,jet:sample(e.jetMesh),gun:sample(e.gunEffects.mesh),wreck:sample(e.bursts.cubes)}));
          }
          return;
`;
script=script.slice(0,index+'update(dt) {'.length)+probe+script.slice(index+'update(dt) {'.length);
fs.writeFileSync(file,script);console.log('Prepared disposable FX render fixture; final APK requires clean re-export.');
