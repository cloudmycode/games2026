const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
const root = path.resolve(__dirname, '..');
function moduleWith(name, dependencies = {}) {
    const source = fs.readFileSync(path.join(root, 'assets/scripts', name + '.ts'), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS } }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(code, { module, exports: module.exports, require: name => {
        assert(name in dependencies, 'Unexpected dependency: ' + name); return dependencies[name];
    } }, { filename: name + '.js' });
    return module.exports;
}
const motion = moduleWith('ExplosionMotion');
const { explosionEmbers, sampleEmber, explosionDuration, ExplosionShake } = motion;
let largestRadius = 0;
for (let id = 0; id < 6; id++) {
    const embers = explosionEmbers(id); assert.equal(embers.length, 52);
    for (const p of embers) {
        const hit = (p.vy + Math.sqrt(p.vy*p.vy + 20*.3))/10, bounceEnds = hit + 2*p.vy*.18/10;
        assert.equal(sampleEmber(p, p.delay - .001), null);
        assert.equal(sampleEmber(p, p.delay + p.life + .00001), null);
        assert(sampleEmber(p, p.delay + .2).y > .1);
        assert(sampleEmber(p, p.delay + hit + .01).bouncing);
        const land = sampleEmber(p, p.delay + bounceEnds + .01);
        assert(land && land.landed); assert.equal(land.y, .08 + p.size*.5*land.scale);
        assert(p.size>=.21&&p.size<=.51);
        const late=sampleEmber(p,p.delay+2.7);assert(late.scale<.3&&late.brightness<.2);
        for (let age = 0; age < explosionDuration; age += 1 / 120) {
            const q = sampleEmber(p, age); if (!q) continue;
            assert(q.y >= .08 && q.y < 3.7); assert(q.alpha >= 0 && q.alpha <= 1);
            largestRadius = Math.max(largestRadius, Math.hypot(q.x, q.z));
        }
    }
}
assert(largestRadius < 3.9, String(largestRadius));
const self = new ExplosionShake(), near = new ExplosionShake(), far = new ExplosionShake();
self.trigger(0, true); near.trigger(8); far.trigger(22);
assert(Math.abs(near.offset.x / self.offset.x - .8) < 1e-10);
assert.equal(far.offset.x, 0); assert.equal(far.offset.y, 0);
let signChanges = 0, previous = Math.sign(self.offset.x);
for (let i = 0; i < 60; i++) {
    self.step(1 / 120); const sign = Math.sign(self.offset.x);
    if (sign && sign !== previous) { signChanges++; previous = sign; }
}
assert(signChanges >= 6); assert.equal(self.offset.x, 0); assert.equal(self.offset.y, 0);
for (let i = 0; i < 100; i++) { near.trigger(0, true); near.step(.001); assert(Math.abs(near.offset.x) <= 7.8); assert(Math.abs(near.offset.y) <= 4); }
near.reset(); assert.equal(near.offset.x, 0); assert.equal(near.offset.y, 0);

class Mesh {
    constructor(parent, name, vertices, indices) { this.name = name; this.vertexLimit = vertices; this.indexLimit = indices; this.begin(); this.peak = 0; }
    begin() { this.vertices = 0; this.indices = 0; this.firstCube=[]; }
    vertex(x, y, z, alpha) { assert([x, y, z, alpha].every(Number.isFinite)); assert(this.vertices < this.vertexLimit, this.name); if(this.vertices<24)this.firstCube.push([x,y,z]);return this.vertices++; }
    triangle(a, b, c) { assert([a,b,c].every(i => i >= 0 && i < this.vertexLimit)); this.indices += 3; assert(this.indices <= this.indexLimit, this.name); }
    flush() { this.peak = Math.max(this.peak, this.vertices); }
    destroy() {}
}
const { RaceBursts } = moduleWith('RaceBursts', { './ExplosionMotion': motion, './EffectMesh': { EffectMesh: Mesh } });
const single=new RaceBursts({},1),target=[{id:0,car:{x:0,z:0,destroyed:true}}],cam={};single.update(target,0,cam);single.update(target,.2,cam);
const a=single.cubes.firstCube,particle=explosionEmbers(0)[0],sample=sampleEmber(particle,.2);
assert(Math.abs(Math.hypot(...a[0].map((v,i)=>v-a[1][i]))-particle.size*sample.scale)<1e-10,'Whole edge length for the preferred large gameplay variant');
single.update(target,1.8,cam);assert(Math.abs(Math.min(...single.cubes.firstCube.map(p=>p[1]))-.08)<1e-10,'Settled cube bottom touches road');single.destroy();
const racers = Array.from({ length: 6 }, (_, id) => ({ id, car: { x: id * .2, z: 0, destroyed: true } }));
const bursts = new RaceBursts({}, 6), camera = { right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 } };
bursts.update(racers, 0, camera); assert.equal(bursts.blasts.length, 6);
for (let i = 0; i < 400; i++) bursts.update(racers, 1 / 120, camera);
assert.equal(bursts.blasts.length, 0); assert.equal(bursts.shake.offset.x, 0);
assert.equal(bursts.cubes.vertices, 0); assert.equal(bursts.flare.vertices, 0); assert.equal(bursts.smoke.vertices, 0);
assert.equal(bursts.cubes.peak,6*52*24,'Particles have six independent quad faces');
assert(bursts.flare.peak > 5000); assert(bursts.smoke.peak > 2000);
bursts.update(racers, .1, camera); assert.equal(bursts.blasts.length, 0, 'A destroyed car must explode once');
bursts.reset(); assert.equal(bursts.exploded.size, 0); assert.equal(bursts.shake.offset.y, 0);
fs.writeFileSync(path.join(root, 'output/review/explosion-effects-check.json'), JSON.stringify({
    largestRadius, particlesPerBlast: 52, sixSimultaneousBlasts: true,
    meshPeaks: { cubes: bursts.cubes.peak, flare: bursts.flare.peak, smoke: bursts.smoke.peak }, oncePerCar: true,
    bounceAndGroundFade: true, distanceAttenuation: true, shortCappedShake: true,
}, null, 2));
console.log('PASS 52 compact 3D cubes, gravity and one ground bounce, darken/shrink/fade, distance-based 0.45s bounded shake, six simultaneous blasts within fixed mesh budgets, once-per-car and reset.');
