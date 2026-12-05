import { Color, Graphics, Node, Rect, Sprite, SpriteFrame, Texture2D } from 'cc';
import { color, picture, place } from './Art';
import type { Point } from './Responsive';

type Effect = 'bead' | 'halo' | 'glint' | 'wake';
interface Spray { sprite: Sprite; origin: Point; vx: number; vy: number; size: number; age: number; life: number; gravity: number; effect: Effect; tint: Color }
interface Ripple { center: Point; age: number; life: number; radius: number; weight: number }
interface Flight { from: Point; to: Point; age: number; duration: number; size: number; head: Sprite; wake: Sprite }

const TILE = 64;
const EFFECTS: Effect[] = ['bead', 'halo', 'glint', 'wake'];
const MAX_SPRAY = 156;
const MAX_FLIGHTS = 64;
const WAKE_FADE = .080;
const PEARL = color('#ffffff');
const AQUA = color('#86ffe2');
const SKY = color('#a7edff');
const GOLD = color('#ffebbc');
const AMBER = color('#eb962d');
let frames: Record<Effect, SpriteFrame> | undefined;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const glow = (distance: number, falloff: number) => Math.exp(-distance * distance * falloff);

// The sprites share one texture. Alpha gradients soften the edges at every display size.
function effectFrames(): Record<Effect, SpriteFrame> {
  if (frames) return frames;
  const width = TILE * EFFECTS.length;
  const data = new Uint8Array(width * TILE * 4);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const u = (x + .5) * 2 / TILE - 1, v = (y + .5) * 2 / TILE - 1;
      const radius = Math.hypot(u, v);
      const feather = clamp((1 - radius) * 5);
      const body = clamp((.9 - radius) * 13);
      const rim = glow(radius - .75, 155);
      const overlight = glow((u + .23) / .32, 1) * glow((v + .34) / .21, 1);
      const underlight = glow((u - .21) / .44, 1) * glow((v - .43) / .13, 1);
      const light = clamp(rim * .57 + overlight * .95 + underlight * .53);
      const cross = (glow(u, 172) + glow(v, 172)) * glow(radius, 4.8);
      const pixels = [
        [104 + light * 151, 212 + light * 43, 199 + light * 56, body * (.52 + light * .47) + feather * rim * .11],
        [238, 255, 252, feather * glow(radius, 4.5)],
        [251, 254, 255, feather * clamp(cross * .53 + glow(radius, 22) * .39)],
        [205 + 47 * (u + 1) / 2, 255, 245, clamp((1 - u * u) * 3) * glow(v, 5.8) * clamp(.17 + .55 * (u + 1))],
      ];
      pixels.forEach(([r, g, b, a], tile) => data.set([r, g, b, Math.round(clamp(a) * 255)], (y * width + tile * TILE + x) * 4));
    }
  }
  const texture = new Texture2D();
  texture.reset({width, height: TILE});
  texture.uploadData(data);
  const atlas = {} as Record<Effect, SpriteFrame>;
  EFFECTS.forEach((effect, i) => {
    const frame = new SpriteFrame();
    frame.reset({texture, rect: new Rect(i * TILE, 0, TILE, TILE)}, true);
    atlas[effect] = frame;
  });
  return frames = atlas;
}

export class WaterFX {
  private graphics: Graphics;
  private layer: Node;
  private atlas = effectFrames();
  private spare: Sprite[] = [];
  private particles: Spray[] = [];
  private ripples: Ripple[] = [];
  private flights: Flight[] = [];
  private hadRipples = false;
  private ink = new Color();

  constructor(parent: Node, name = 'Water particles') {
    const root = place(parent, name);
    this.graphics = place(root, 'Surface waves').addComponent(Graphics);
    this.layer = place(root, 'Water highlights and spray');
  }

  private take(effect: Effect): Sprite {
    const sprite = this.spare.pop() ?? picture(this.layer, 'Water particle', this.atlas[effect], 0, 0, 1, 1);
    sprite.node.active = false;
    sprite.spriteFrame = this.atlas[effect];
    return sprite;
  }

  private release(sprite: Sprite): void {
    sprite.node.active = false;
    this.spare.push(sprite);
  }

  private draw(sprite: Sprite, at: Point, width: number, height: number, angle: number, tint: Color, alpha: number): void {
    const node = sprite.node;
    node.setPosition(at.x, at.y);
    node.setScale(width, height, 1);
    node.angle = angle;
    this.ink.set(tint.r, tint.g, tint.b, Math.round(clamp(alpha) * 255));
    sprite.color = this.ink;
    node.active = true;
  }

  private spray(effect: Effect, origin: Point, size: number, life: number, tint: Color, vx = 0, vy = 0, gravity = 0, delay = 0): void {
    if (this.particles.length >= MAX_SPRAY) return;
    this.particles.push({sprite: this.take(effect), effect, origin, vx, vy, size, life, age: -delay, gravity, tint});
  }

  burst(center: Point, scale: number, large = false): void {
    const reach = scale * (large ? 1.18 : 1);
    this.spray('halo', center, reach * 1.20, .24, AQUA);
    this.spray('glint', center, reach * .67, .19, PEARL);
    const phase = Math.random() * Math.PI * 2;
    const count = large ? 34 : 23;
    for (let i = 0; i < count; i++) {
      const drift = i % 3 !== 0;
      const angle = phase + Math.PI * 2 * (i + Math.random() * .9) / count;
      const speed = reach * (.66 + Math.random() * 2.05);
      const effect: Effect = i % 5 === 0 ? 'glint' : drift ? 'bead' : 'halo';
      const size = scale * (effect === 'halo' ? .22 + Math.random() * .15 : .075 + Math.random() * .115);
      const tint = effect === 'glint' && i % 10 === 0 ? GOLD : i % 4 === 0 ? SKY : PEARL;
      this.spray(effect, center, size, .32 + Math.random() * .42, tint,
        Math.cos(angle) * speed, Math.sin(angle) * speed + reach * .18, reach * (drift ? 2.45 : 1.1), Math.random() * .04);
    }
    this.ripples.push({center, age: 0, life: .49, radius: reach * .89, weight: 1});
    this.ripples.push({center, age: -.075, life: .59, radius: reach * 1.16, weight: .58});
  }

  fill(center: Point, scale: number): void {
    this.ripples.push({center, age: 0, life: .32, radius: scale * .46, weight: .67});
    this.spray('halo', center, scale * .54, .18, AQUA);
  }

  starLanding(center: Point, radius: number): void {
    this.spray('halo', center, radius * 2.15, .15, AMBER);
    const phase = Math.random() * 2 * Math.PI;
    for (let i = 0; i < 10; i++) {
      const angle = phase + (i + Math.random() * .38) * Math.PI * .2;
      const dx = Math.cos(angle), dy = Math.sin(angle) * .88;
      const speed = radius * (4 + Math.random() * 1.9);
      const origin = {x: center.x + dx * radius * .92, y: center.y + dy * radius * .92};
      this.spray(i % 3 === 0 ? 'glint' : 'bead', origin, radius * (.26 + Math.random() * .10),
        .19 + Math.random() * .13, i % 5 === 0 ? GOLD : AMBER, dx * speed, dy * speed, radius * 1.8);
    }
  }

  flight(from: Point, to: Point, duration: number, pitch: number, age = 0): void {
    if (this.flights.length >= MAX_FLIGHTS || age >= duration + WAKE_FADE) return;
    this.flights.push({from, to, age, duration, size: pitch * .20, head: this.take('bead'), wake: this.take('wake')});
  }

  update(dt: number): void {
    if (this.ripples.length || this.hadRipples) this.graphics.clear();
    this.hadRipples = !!this.ripples.length;
    for (const ripple of this.ripples) {
      ripple.age += dt;
      if (ripple.age >= 0 && ripple.age < ripple.life) this.drawRipple(ripple);
    }
    this.ripples = this.ripples.filter(ripple => ripple.age < ripple.life);

    this.flights = this.flights.filter(flight => {
      flight.age += dt;
      if (flight.age < flight.duration + WAKE_FADE) {
        this.drawFlight(flight);
        return true;
      }
      this.release(flight.head);
      this.release(flight.wake);
      return false;
    });

    this.particles = this.particles.filter(bead => {
      bead.age += dt;
      if (bead.age >= bead.life) {
        this.release(bead.sprite);
        return false;
      }
      if (bead.age >= 0) this.drawSpray(bead);
      return true;
    });
  }

  private drawRipple({center, radius: extent, age, life, weight}: Ripple): void {
    const g = this.graphics;
    const p = age / life;
    const radius = extent * (.12 + .88 * (1 - (1 - p) ** 2.35));
    const strength = weight * Math.min(1, .56 + p * 5) * (1 - p) ** 1.75;
    g.lineWidth = Math.max(.7, extent * .042 * (1 - .62 * p));
    g.strokeColor = color('#75eee0', Math.round(83 * strength));
    g.ellipse(center.x, center.y, radius, radius * .81);
    g.stroke();
    g.strokeColor = color('#e4fff6', Math.round(172 * strength));
    g.lineWidth *= .51;
    // The bright crest catches light on two sides as the wave expands.
    for (const angle of [.33, 3.56]) {
      const turn = angle + p * .62;
      g.moveTo(center.x + radius * Math.cos(turn), center.y + radius * .81 * Math.sin(turn));
      for (let i = 1; i <= 10; i++) {
        const a = turn + i * .15;
        g.lineTo(center.x + radius * Math.cos(a), center.y + radius * .81 * Math.sin(a));
      }
      g.stroke();
    }
  }

  private drawFlight({from, to, age, duration, size, head, wake}: Flight): void {
    const p = Math.min(1, age / duration);
    const remaining = 1 - clamp((age - duration) / WAKE_FADE);
    const dx = to.x - from.x, dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const tailStart = Math.max(0, p - (.85 - .20 * (1 - remaining)));
    const tailCenter = (p + tailStart) / 2;
    this.draw(wake, {x: from.x + dx * tailCenter, y: from.y + dy * tailCenter},
      Math.max(size * .8, length * (p - tailStart) + size * .24), size * .81, angle, AQUA, .79 * remaining ** 1.5);
    this.draw(head, {x: from.x + dx * p, y: from.y + dy * p},
      size * (1.16 + .40 * remaining), size * (.64 + .17 * (1 - remaining)), angle, PEARL, .96 * remaining ** 2.8);
  }

  private drawSpray({sprite, origin, vx, vy, gravity, size, age, life, tint, effect}: Spray): void {
    const p = age / life;
    const drag = 1 - Math.exp(-3.1 * age);
    const glide = drag / 3.1;
    const position = {x: origin.x + vx * glide, y: origin.y + vy * glide - .5 * gravity * age * age};
    const alpha = (1 - p) ** 1.6;
    if (effect === 'bead') {
      const angle = Math.atan2(vy * (1 - drag) - gravity * age, vx) * 180 / Math.PI;
      const diameter = size * (1 - .31 * p);
      this.draw(sprite, position, diameter * (1 + .95 * (1 - p) ** 2), diameter * (.78 + .24 * p), angle, tint, alpha);
    } else if (effect === 'halo') {
      const spread = size * (.54 + 1.36 * Math.sqrt(p));
      this.draw(sprite, position, spread, spread * .93, 0, tint, alpha * (gravity ? .27 : .66));
    } else {
      const shimmer = .45 + .55 * Math.sin(Math.PI * clamp(p * 1.37));
      this.draw(sprite, position, size * (1 - .35 * p), size * (1 - .35 * p), 15 + p * 30, tint, alpha * shimmer);
    }
  }
}
