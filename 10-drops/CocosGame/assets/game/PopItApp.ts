import {
  _decorator, Asset, AudioClip, AudioSource, BlockInputEvents, Button, Component, Graphics, ImageAsset, JsonAsset, Label, Layout,
  Mask, native, Node, profiler, resources, screen, ScrollView, settings, Settings, SpriteFrame, sys, Texture2D, TTFFont, tween, UIOpacity, UITransform, Vec2, Vec3, view,
} from 'cc';
import { box, color, contain, cover, disc, glyph, Glyph, interact, label, levelLock, line, picture, place, setFont, star } from './Art';
import { BoardView } from './BoardView';
import { Locale, TextKey, translate } from './Locale';
import type { PipeSprites } from './PipeArt';
import { layoutFor, PlayLayout, Point, Rect, safeWithin } from './Responsive';
import { boardFor, canRescue, Gates, Level, Move, Orientation, Pipe, Pipes, seekMove, Shot, simulate, starsFor, turnPipe } from './Rules';
import { WaterFX } from './WaterFX';
import { WeChatRefillAds } from './WeChatRefillAds';

const { ccclass } = _decorator;
// The game bundle loads before the engine splash is initialized in Creator 3.8.
settings.overrideSettings(Settings.Category.SPLASH_SCREEN, 'totalTime', 0);

type Page = 'loading' | 'menu' | 'levels' | 'game';
type Dialog = 'settings' | 'rating' | 'win' | 'lose' | 'ad';
type Cue = 'fill' | 'gate' | 'burst' | 'win' | 'star';
type Message = [TextKey, ...(number | string)[]];
interface Profile { locale: Locale; stars: number[]; sound: boolean; vibration: boolean; motion: boolean }
interface Attempt {
  index: number; water: number; board: number[]; gates: Gates; pipes: Pipes; phase: 'playing' | 'flying' | 'won' | 'lost';
  hinted: boolean; rescued: boolean; offer: boolean; guidesVisible: boolean; highlighted: number | null; tutorial?: Move; hintMove?: Move;
}
interface Flight { shot: Shot; elapsed: number; cursor: number; tick: number }

const SAVE = 'pop-it-for-me-campaign-v1';
const AD_TIME = 3.3;
const ADMOB_CLASS = 'com/cocos/game/RefillAds';

@ccclass('PopItApp')
export class PopItApp extends Component {
  private page: Page = 'loading';
  private dialog: Dialog | null = null;
  private profile!: Profile;
  private levels: Level[] = [];
  private state?: Attempt;
  private flight?: Flight;
  private displayed?: number[];
  private search?: Generator<void, Move | null>;
  private lastLevel = 0;
  private earned = 0;
  private winDetails = false;
  private message: Message | null = null;
  private safe: Rect = {x: -210, y: -360, width: 420, height: 720};
  private content!: Node;
  private modalLayer?: Node;
  private boardView?: BoardView;
  private gameLayout?: PlayLayout;
  private reserve?: Label;
  private prompt?: Label;
  private toolsLayer?: Node;
  private headerButtons: Button[] = [];
  private homeBall?: Node;
  private homeArt?: Node;
  private homeLight?: Graphics;
  private homeFx?: WaterFX;
  private starFx?: WaterFX;
  private entering = false;
  private clock = 0;
  private sprites: SpriteFrame[] = [];
  private pipeSprites!: PipeSprites;
  private logos: Partial<Record<Locale, SpriteFrame>> = {};
  private shore?: SpriteFrame;
  private tile?: SpriteFrame;
  private audio!: AudioSource;
  private clips: Partial<Record<Cue, AudioClip>> = {};
  private loading = 0;
  private loadFailed = false;
  private adRemaining = AD_TIME;
  private adCaption?: Label;
  private adBar?: Graphics;
  private adClaim?: Button;
  private adPrivacyOptions = false;
  private weChatAds?: WeChatRefillAds;
  private adRequestNumber = 0;
  private pendingRefill?: {id: string; attempt: Attempt};
  private adNotice?: TextKey;
  private rememberedWidth = 0;
  private rememberedHeight = 0;

  private get reduced(): boolean { return !this.profile.motion; }
  private get usesAdMob(): boolean { return sys.isNative && sys.os === sys.OS.ANDROID; }
  private get usesWeChatAds(): boolean { return sys.platform === sys.Platform.WECHAT_GAME; }

  onLoad(): void {
    profiler.hideStats();
    this.profile = this.readProfile();
    this.audio = this.node.addComponent(AudioSource);
    this.audio.playOnAwake = false;
    screen.on('window-resize', this.resize, this);
    screen.on('orientation-change', this.resize, this);
    this.resize();
    if (this.usesAdMob) {
      native.jsbBridgeWrapper.addNativeEventListener('admobRefill', this.onAdMobRefill);
      native.jsbBridgeWrapper.addNativeEventListener('admobPrivacy', this.onAdMobPrivacy);
      native.reflection.callStaticMethod(ADMOB_CLASS, 'prepare', '()V');
    } else if (this.usesWeChatAds) {
      this.weChatAds = new WeChatRefillAds();
      this.weChatAds.prepare();
    }
    void this.load();
  }

  onDestroy(): void {
    this.pendingRefill = undefined;
    this.weChatAds?.dispose();
    screen.off('window-resize', this.resize, this);
    screen.off('orientation-change', this.resize, this);
    if (this.usesAdMob) {
      native.jsbBridgeWrapper.removeNativeEventListener('admobRefill', this.onAdMobRefill);
      native.jsbBridgeWrapper.removeNativeEventListener('admobPrivacy', this.onAdMobPrivacy);
    }
  }

  private readProfile(): Profile {
    let prior: Partial<Profile> | null = null;
    try { prior = JSON.parse(sys.localStorage.getItem(SAVE) || 'null') as Partial<Profile> | null; } catch { /* An invalid save starts a new profile. */ }
    return {locale: prior?.locale === 'en' || prior?.locale === 'zh' ? prior.locale : String(sys.language).toLowerCase().startsWith('zh') ? 'zh' : 'en',
      sound: prior?.sound !== false, vibration: prior?.vibration !== false, motion: prior?.motion !== false,
      stars: Array.from({length: 100}, (_, i) => [1, 2, 3].indexOf(prior?.stars?.[i] ?? 0) >= 0 ? prior!.stars![i] : 0)};
  }

  private save(): void {
    try { sys.localStorage.setItem(SAVE, JSON.stringify(this.profile)); } catch { /* Play continues in memory. */ }
  }

  private t(key: TextKey, ...args: (number | string)[]): string { return translate(this.profile.locale, key, ...args); }

  private async load(): Promise<void> {
    this.loadFailed = false;
    this.loading = 0;
    this.rebuild();
    let completed = 0;
    const total = 12;
    const progress = () => {
      if (!this.isValid || this.page !== 'loading') return;
      this.loading = ++completed / total;
      this.rebuild();
    };
    const asset = <T extends Asset>(path: string, cls: new () => T): Promise<T> => new Promise((resolve, reject) => {
      resources.load(path, cls, (error, result) => {
        if (error || !result) reject(error ?? new Error(path));
        else { resolve(result); progress(); }
      });
    });
    const image = async (path: string): Promise<SpriteFrame> => {
      const im = await asset(path, ImageAsset);
      const texture = new Texture2D();
      texture.image = im;
      const frame = new SpriteFrame();
      frame.texture = texture;
      return frame;
    };
    try {
      const [levels, font, shore, tile, sprites, [tPipe, yPipe]] = await Promise.all([
        asset('data/levels', JsonAsset), asset('font/ui', TTFFont), image('art/home-water'), image('art/board-water'),
        Promise.all(Array.from({length: 4}, (_, i) => image(`art/bead${i + 1}`))),
        Promise.all([image('art/pipe-t'), image('art/pipe-y')]),
        Promise.all((['zh', 'en'] as const).map(locale => image(`art/title-${locale}`).then(frame => {
          this.logos[locale] = frame;
        }, progress))),
      ]);
      if (!this.isValid) return;
      this.levels = levels.json as unknown as Level[];
      if (this.levels.length !== 100) throw new Error('Expected 100 level definitions');
      this.shore = shore;
      this.tile = tile;
      this.sprites = sprites;
      this.pipeSprites = {T: tPipe, Y: yPipe};
      setFont(font);
      (['fill', 'gate', 'burst', 'win', 'star'] as const).forEach(cue => resources.load(`audio/${cue}`, AudioClip, (error, clip) => {
        if (!error && this.isValid) this.clips[cue] = clip;
      }));
      this.rebuild();
      this.scheduleOnce(() => { if (this.page === 'loading') this.navigate('menu'); }, .22);
    } catch (error) {
      console.error('[PopItApp] Loading failed:', error);
      if (!this.isValid) return;
      this.loadFailed = true;
      this.rebuild();
    }
  }

  private resize(): void {
    this.unschedule(this.layoutNow);
    this.scheduleOnce(this.layoutNow, 0);
  }

  private layoutNow = (): void => {
    const {width, height} = view.getVisibleSize();
    if (width <= 1 || height <= 1) return;
    this.rememberedWidth = width;
    this.rememberedHeight = height;
    this.rebuild();
  };

  private rebuild(): void {
    const {width, height} = view.getVisibleSize();
    if (width <= 1 || height <= 1) return;
    this.rememberedWidth = width;
    this.rememberedHeight = height;
    this.safe = safeWithin(width, height, sys.getSafeAreaRect(false));
    if (this.content?.isValid) { this.content.removeFromParent(); this.content.destroy(); }
    this.content = place(this.node, 'Responsive interface', 0, 0, width, height);
    this.modalLayer = this.toolsLayer = this.homeBall = this.homeArt = undefined;
    this.homeLight = this.boardView = this.homeFx = this.starFx = undefined;
    this.reserve = this.prompt = undefined;
    this.headerButtons = [];
    const bg = this.content.addComponent(Graphics);
    box(bg, width + 4, height + 4, 0, color('#dbece2'));
    if (this.shore) {
      const [w, h] = cover(this.shore, width, height);
      const sprite = picture(this.content, 'Celadon water background', this.shore, 0, 0, w, h);
      sprite.color = color(this.page === 'menu' || this.page === 'loading' ? '#ffffff' : '#e8f8f0');
      if (this.page === 'game' || this.page === 'levels') {
        const shade = place(this.content, 'Soft glaze').addComponent(Graphics);
        box(shade, width + 4, height + 4, 0, color('#e0f3e8', this.page === 'game' ? 151 : 120));
      }
    }
    if (this.page === 'loading') this.drawLoading();
    else if (this.page === 'menu') this.drawMenu();
    else if (this.page === 'levels') this.drawLevels();
    else this.drawGame();
    if (this.dialog) this.drawDialog();
  }

  private get center(): Point { return {x: this.safe.x + this.safe.width / 2, y: this.safe.y + this.safe.height / 2}; }
  private get unit(): number { return layoutFor(this.safe).unit; }

  private glass(parent: Node, name: string, x: number, y: number, w: number, h: number, tone: 'light' | 'dark' | 'gold', radius = h * .31): Node {
    const node = place(parent, name, x, y, w, h);
    const g = node.addComponent(Graphics);
    box(g, w, h, radius, color('#143a31', 36), undefined, 1, 0, -3);
    const fill = color(tone === 'dark' ? '#347461' : tone === 'gold' ? '#edc98a' : '#e8f5eb');
    const edge = color(tone === 'dark' ? '#a5d3bf' : tone === 'gold' ? '#f8e8be' : '#ffffff', 235);
    box(g, w, h, radius, fill, edge, 1.25);
    return node;
  }

  private button(parent: Node, name: string, x: number, y: number, w: number, h: number, tone: 'light' | 'dark' | 'gold', callback: () => void, key?: TextKey, icon?: Glyph): Button {
    const node = this.glass(parent, name, x, y, w, h, tone);
    const ink = color(tone === 'dark' ? '#f3fff2' : tone === 'gold' ? '#53371e' : '#285444');
    if (key && icon) {
      const row = place(node, `${name} content`, 0, 0, 0, h);
      const extent = h * .47;
      glyph(place(row, `${name} icon`, 0, 0, extent, extent).addComponent(Graphics), icon, extent, ink);
      const caption = label(row, `${name} label`, this.t(key), 0, 0, w - extent, h, h * .31, ink, true);
      caption.overflow = Label.Overflow.NONE;
      const layout = row.addComponent(Layout);
      layout.type = Layout.Type.HORIZONTAL;
      layout.resizeMode = Layout.ResizeMode.CONTAINER;
      layout.spacingX = h * .09;
    } else {
      if (icon) glyph(node.getComponent(Graphics)!, icon, h * .47, ink);
      if (key) label(node, `${name} label`, this.t(key), 0, 0, w - h * .22, h, h * .31, ink, true);
    }
    return interact(node, callback);
  }

  private drawTitle(x: number, y: number, width: number, height: number, unit: number): void {
    const frame = this.logos[this.profile.locale];
    if (frame) {
      const [w, h] = contain(frame, width, height);
      picture(this.content, 'Game title', frame, x, y, w, h);
    } else if (this.page === 'menu' || this.loadFailed) {
      label(this.content, 'Game title', this.t('title'), x, y, width, 76 * unit, 47 * unit, color('#183f32'), true);
    }
  }

  private drawLoading(): void {
    const {x, y} = this.center;
    const u = this.unit;
    if (this.sprites[3]) {
      const [w, h] = contain(this.sprites[3], 58 * u, 58 * u);
      picture(this.content, 'Loading water bead', this.sprites[3], x, y + Math.min(this.safe.height * .23, 124 * u), w, h);
    }
    const width = Math.min(this.safe.width * .88, 352 * u);
    this.drawTitle(x, y + 6 * u, width, Math.min(this.safe.height * .194, 155 * u), u);
    const status = this.loadFailed ? this.t('loadFailed') : `${this.t('loading')}  ${Math.round(this.loading * 100)}%`;
    label(this.content, 'Loading status', status, x, this.safe.y + 95 * u, width, 35 * u, 17 * u);
    const bar = place(this.content, 'Load progress', x, this.safe.y + 67 * u).addComponent(Graphics);
    const w = Math.min(253 * u, width);
    box(bar, w, 7 * u, 3 * u, color('#85a99b', 130));
    if (this.loading > 0) box(bar, w * this.loading, 7 * u, 3 * u, color('#286e58'), undefined, 1, -w * (1 - this.loading) / 2);
    if (this.loadFailed) this.button(this.content, 'Reload assets', x, this.safe.y + 29 * u, 133 * u, 42 * u, 'dark', () => { void this.load(); }, 'loadAgain');
  }

  private drawMenu(): void {
    const s = this.safe;
    const c = this.center;
    const {unit: u, wide} = layoutFor(s);
    const logoWidth = Math.min(s.width * .94, 455 * u);
    const logoHeight = Math.min(s.height * (wide ? .24 : .235), 210 * u);
    const orb = Math.min(s.height * .31, s.width * .46, 174 * u);
    this.drawTitle(c.x, c.y + s.height * (wide ? .29 : .256), logoWidth, logoHeight, u);
    this.homeBall = place(this.content, 'Start water ball', c.x, c.y - s.height * (wide ? .085 : .025), orb * 1.17, orb * 1.17);
    const art = this.homeArt = place(this.homeBall, 'Animated water ball artwork');
    const rings = art.addComponent(Graphics);
    rings.strokeColor = color('#f2fff5', 208);
    rings.lineWidth = 1.3;
    rings.ellipse(0, 0, orb * .58, orb * .55);
    rings.stroke();
    rings.strokeColor = color('#f2fff5', 120);
    rings.ellipse(0, 0, orb * .65, orb * .62);
    rings.stroke();
    const [w, h] = contain(this.sprites[3], orb, orb);
    picture(art, 'Water ball surface', this.sprites[3], 0, 0, w, h);
    this.homeLight = place(art, 'Water ball glint').addComponent(Graphics);
    const icon = place(art, 'Play icon', 0, orb * .093).addComponent(Graphics);
    glyph(icon, 'play', 21 * u, color('#20493f'));
    label(art, 'Play label', this.t(this.profile.stars.some(Boolean) ? 'continue' : 'start'),
      0, -orb * .095, orb * .90, 41 * u, 19 * u, color('#163f39'), true);
    interact(this.homeBall, () => this.enterGame(), .93);
    this.homeBall.active = !this.entering;
    this.homeFx = new WaterFX(this.content, 'Start burst particles');
    this.button(this.content, 'Settings', s.x + s.width - 36 * u, s.y + 40 * u, 48 * u, 48 * u, 'light', () => {
      if (!this.entering) this.open('settings');
    }, undefined, 'gear');
  }

  private enterGame(): void {
    const art = this.homeArt;
    if (this.entering || this.dialog || this.page !== 'menu' || !this.homeBall || !art) return;
    this.entering = true;
    const {x, y} = this.homeBall.position;
    this.feedback('burst', 14);
    const start = () => {
      if (this.page !== 'menu') return;
      this.entering = false;
      this.startLevel(this.unlocked());
    };
    if (this.reduced) { start(); return; }
    this.homeFx?.burst({x, y}, this.unit * 125, true);
    const opacity = art.addComponent(UIOpacity);
    tween(art).to(.29, {scale: new Vec3(1.24, 1.18, 1)}, {easing: 'cubicOut'}).start();
    tween(opacity).to(.27, {opacity: 0}, {easing: 'quadOut'}).start();
    this.scheduleOnce(start, .34);
  }

  private unlocked(): number {
    const first = this.levels.findIndex((_, i) => !this.profile.stars[i]);
    return first < 0 ? this.levels.length - 1 : first;
  }

  private navigate(page: Page): void {
    this.page = page;
    this.dialog = null;
    this.flight = this.search = this.displayed = undefined;
    this.pendingRefill = undefined;
    this.adNotice = undefined;
    this.rebuild();
  }

  private drawLevels(): void {
    const s = this.safe, u = this.unit, center = this.center;
    const top = s.y + s.height, current = this.unlocked();
    const cleared = this.profile.stars.filter(Boolean).length;
    const displayWidth = Math.min(s.width - 34 * u, 520 * u);
    const columns = 5;
    const step = displayWidth / columns;
    const viewHeight = s.height - 104 * u;
    const cursor = place(this.content, 'Level scroller', center.x, top - 92 * u - viewHeight / 2, displayWidth, viewHeight);
    const mask = cursor.addComponent(Mask);
    mask.type = Mask.Type.GRAPHICS_RECT;
    const scroller = cursor.addComponent(ScrollView);
    const rowHeight = Math.min(step * 1.04, 89 * u);
    const cardWidth = step - 9 * u;
    const cardHeight = rowHeight - 9 * u;
    const contentHeight = Math.max(viewHeight, Math.ceil(this.levels.length / columns) * rowHeight + 8 * u);
    const cards = place(cursor, 'Level cards', 0, viewHeight / 2, displayWidth, contentHeight);
    cards.getComponent(UITransform)!.setAnchorPoint(.5, 1);
    scroller.content = cards;
    scroller.horizontal = false;
    scroller.vertical = true;
    scroller.inertia = true;
    this.levels.forEach((level, index) => {
      const locked = index > current, starCount = this.profile.stars[index];
      const x = (index % columns - 2) * step;
      const y = -(Math.floor(index / columns) + .5) * rowHeight;
      const selected = index === current;
      const node = place(cards, `Level ${level.id}`, x, y, cardWidth, cardHeight);
      const g = node.addComponent(Graphics);
      const radius = 13 * u;
      box(g, cardWidth, cardHeight, radius, color('#315d50', locked ? 24 : 43), undefined, 1, 0, -2.5 * u);
      box(g, cardWidth, cardHeight, radius, color(selected ? '#397760' : locked ? '#d7e6dc' : '#edf7ef'),
        color(selected ? '#255c49' : locked ? '#adccbe' : '#9ebfaf'), u);
      box(g, cardWidth - 5 * u, cardHeight - 5 * u, radius - 2 * u, color('#ffffff', 0),
        color(selected ? '#c6ead6' : '#f8fff7', selected ? 157 : 175), .8 * u);
      label(node, 'Level number', String(level.id), 0, cardHeight * .17, cardWidth - 4 * u,
        cardHeight * .45, cardHeight * .29, color(selected ? '#f6fff4' : locked ? '#557469' : '#204b3e'), true);
      if (locked) levelLock(place(node, 'Locked', 0, -cardHeight * .21).addComponent(Graphics), cardHeight * .253);
      else {
        const spread = Math.min(cardWidth, cardHeight);
        const rating = place(node, 'Level rating', 0, -cardHeight * .224).addComponent(Graphics);
        for (let i = 0; i < 3; i++) star(rating, (i - 1) * spread * .20, 0, spread * .088, i < starCount);
        interact(node, () => { if (!this.dialog) this.startLevel(index); });
      }
    });
    this.scheduleOnce(() => {
      if (!scroller.isValid) return;
      const max = Math.max(0, contentHeight - viewHeight);
      const row = Math.floor(this.lastLevel / columns) * rowHeight;
      scroller.scrollToOffset(new Vec2(0, Math.min(max, Math.max(0, row - viewHeight * .24))), 0);
    }, 0);
    this.button(this.content, 'Back to menu', s.x + 40 * u, top - 36 * u, 45 * u, 45 * u, 'light', () => this.navigate('menu'), undefined, 'back');
    label(this.content, 'Select level title', this.t('levelPicker'), center.x, top - 30 * u, displayWidth * .61, 38 * u, 22 * u, color('#234c3e'), true);
    label(this.content, 'Completed levels', this.t('progress', cleared, this.levels.length), center.x, top - 57 * u, displayWidth * .67, 22 * u, 12 * u);
    const progress = place(this.content, 'Campaign progress', center.x, top - 76 * u).addComponent(Graphics);
    const track = 92 * u;
    box(progress, track, 3 * u, 1.5 * u, color('#93b6a6', 140));
    if (cleared) {
      const fill = track * cleared / this.levels.length;
      box(progress, fill, 3 * u, Math.min(fill / 2, 1.5 * u), color('#438069'), undefined, 1, (fill - track) / 2);
    }
    const score = this.glass(this.content, 'Scoring rules', s.x + s.width - 41 * u, top - 36 * u, 53 * u, 40 * u, 'light');
    star(score.getComponent(Graphics)!, -13 * u, 0, 7.8 * u, true);
    label(score, 'Total stars', String(this.profile.stars.reduce((sum, count) => sum + count, 0)), 10 * u, 0, 26 * u, 24 * u, 13 * u, color('#70572c'), true);
    interact(score, () => this.open('rating'));
  }

  private startLevel(index: number): void {
    const level = this.levels[index];
    if (!level || index > this.unlocked()) return;
    const hasDeflectors = Object.keys(level.gates).length > 0;
    const teachesDeflectors = hasDeflectors && index === this.levels.findIndex(item => Object.keys(item.gates).length > 0);
    const pipes = level.pipes ?? {};
    const hasPipe = (parts: Pipes | undefined, kind: Pipe['kind']) =>
      parts && Object.keys(parts).some(cell => parts[Number(cell)].kind === kind);
    const teachesPipe = (kind: Pipe['kind']) => hasPipe(pipes, kind)
      && index === this.levels.findIndex(item => hasPipe(item.pipes, kind));
    const pipeLesson = teachesPipe('T') ? 'modeT' : teachesPipe('Y') ? 'modeY' : null;
    this.lastLevel = index;
    this.state = {index, water: level.budget, board: boardFor(level), gates: {...level.gates}, pipes, phase: 'playing',
      hinted: false, rescued: false, offer: false, guidesVisible: false, highlighted: null,
      tutorial: index === 0 || teachesDeflectors || pipeLesson ? level.hints[0] : undefined};
    this.message = pipeLesson ? [pipeLesson] : hasDeflectors ? ['modeGate'] : null;
    this.navigate('game');
  }

  private drawGame(): void {
    const state = this.state;
    if (!state || !this.tile) return;
    const s = this.safe;
    const l = this.gameLayout = layoutFor(s);
    const u = l.unit;
    const center = this.center;
    this.headerButtons = [
      this.button(this.content, 'Back to levels', s.x + 39 * u, l.bar, 46 * u, 46 * u, 'light', () => this.navigate('levels'), undefined, 'back'),
      this.button(this.content, 'Restart level', s.x + s.width - 39 * u, l.bar, 46 * u, 46 * u, 'light', () => this.startLevel(state.index), undefined, 'retry'),
    ];
    label(this.content, 'Current level', this.t('level', this.levels[state.index].id), center.x, l.bar, s.width - 146 * u, 43 * u, 22 * u, color('#20493e'), true);
    const hud = l.hud;
    const [dw, dh] = contain(this.sprites[3], 28 * u, 28 * u);
    picture(this.content, 'Reserve bead', this.sprites[3], hud.x - 34 * u, hud.y + 7 * u, dw, dh);
    this.reserve = label(this.content, 'Remaining drops', String(state.water), hud.x + 5 * u, hud.y + 10 * u, 65 * u, (l.wide ? 47 : 60) * u, (l.wide ? 43 : 56) * u, color('#113c33'), true);
    label(this.content, 'Reserve label', this.t('remaining'), hud.x, hud.y - (l.wide ? 18 : 24) * u, 150 * u, 26 * u, 13 * u);
    this.boardView = new BoardView(this.content, l.board, this.sprites, this.tile, this.pipeSprites, index => this.tapCell(index), state.pipes);
    const messageW = l.wide ? Math.min(209 * u, s.x + s.width - l.board.x - l.board.width - 9 * u) : Math.min(s.width - 30 * u, 420 * u);
    this.prompt = label(this.content, 'Status message', this.message ? this.t(...this.message) : '',
      l.message.x, l.message.y, messageW, (l.wide ? 52 : 31) * u, 13 * u, color('#315b4e'));
    this.drawGameTools();
    this.syncBoard();
  }

  private drawGameTools(): void {
    const l = this.gameLayout!;
    const state = this.state!;
    if (this.toolsLayer?.isValid) { this.toolsLayer.removeFromParent(); this.toolsLayer.destroy(); }
    this.toolsLayer = place(this.content, 'Game tools', l.tools.x, l.tools.y);
    const u = l.unit, hasDeflectors = Object.keys(state.gates).length > 0;
    const gap = (l.wide ? 43 : 54) * u;
    const hintX = hasDeflectors ? -gap : 0;
    const enabled = state.phase === 'playing' && !this.search;
    const hint = this.button(this.toolsLayer, 'Hint', hintX, 0, 46 * u, 46 * u,
      state.highlighted !== null ? 'gold' : 'light', () => this.askHint(), undefined, 'hint');
    hint.interactable = enabled;
    label(this.toolsLayer, 'Hint label', this.t('hint'), hintX, -32 * u, 64 * u, 20 * u, 12 * u);
    if (hasDeflectors) {
      const guides = this.button(this.toolsLayer, 'Guides', gap, 0, 46 * u, 46 * u,
        state.guidesVisible ? 'gold' : 'light', () => this.toggleGuides(), undefined, 'guides');
      guides.interactable = enabled;
      label(this.toolsLayer, 'Guide label', this.t('guides'), gap, -32 * u, 64 * u, 20 * u, 12 * u);
    }
    if (this.modalLayer?.isValid) this.modalLayer.setSiblingIndex(this.content.children.length - 1);
  }

  private say(key: TextKey, ...args: (number | string)[]): void {
    this.message = [key, ...args];
    if (this.prompt?.isValid) this.prompt.string = this.t(key, ...args);
  }

  private moveStep(state: Attempt, move: Move): {index: number; message: TextKey} {
    const gate = Object.keys(move.gates).map(Number).find(index => state.gates[index] !== move.gates[index]);
    if (gate !== undefined) return {index: gate, message: 'hintGate'};
    const turns = move.pipes ?? {};
    const pipe = Object.keys(turns).map(Number).find(index => state.pipes[index]?.inlet !== turns[index]);
    return pipe === undefined ? {index: move.target, message: 'hintTap'} : {index: pipe, message: 'hintPipe'};
  }

  private syncBoard(): void {
    const state = this.state!;
    const active = state.phase === 'playing' && !this.search && !this.dialog;
    if (this.reserve?.isValid) this.reserve.string = String(state.water);
    this.boardView?.render(this.displayed ?? state.board, state.gates, state.pipes, state.highlighted, active, this.reduced);
    this.headerButtons.forEach(button => { button.interactable = state.phase !== 'flying' && !this.dialog; });
    if (state.guidesVisible && (state.phase === 'playing' || state.phase === 'flying')) this.boardView?.guideDeflectors(state.board, state.gates);
    else this.boardView?.guideDeflectors();
    const tutorial = active && state.highlighted === null ? state.tutorial : undefined;
    this.boardView?.showTutorial(tutorial ? this.moveStep(state, tutorial).index : null, this.reduced);
  }

  private tapCell(index: number): void {
    const state = this.state;
    if (!state || state.phase !== 'playing' || this.dialog || this.search) return;
    const pipe = state.pipes[index];
    let message: TextKey;
    if (pipe) {
      state.pipes = {...state.pipes, [index]: {...pipe, inlet: turnPipe(pipe.inlet)}};
      message = pipe.kind === 'T' ? 'modeT' : 'modeY';
    } else if (index in state.gates) {
      state.gates = {...state.gates, [index]: (1 - state.gates[index]) as Orientation};
      message = 'modeGate';
    } else {
      if (state.board[index]) this.shoot(index);
      return;
    }
    this.feedback('gate');
    if (state.hintMove) {
      const step = this.moveStep(state, state.hintMove);
      state.highlighted = step.index;
      message = step.message;
    }
    this.say(message);
    this.drawGameTools();
    this.syncBoard();
  }

  private toggleGuides(): void {
    const state = this.state!;
    state.guidesVisible = !state.guidesVisible;
    this.drawGameTools();
    this.syncBoard();
  }

  private askHint(): void {
    const state = this.state!;
    if (state.highlighted !== null) {
      state.highlighted = null;
      state.hintMove = undefined;
      this.say('hintOff');
      this.drawGameTools();
      this.syncBoard();
      return;
    }
    const key = state.board.join('');
    const move = this.levels[state.index].hints.find(h => h.board === key && h.left <= state.water);
    if (move) { this.presentHint(move); return; }
    this.search = seekMove(state.board, state.gates, state.water, state.pipes);
    this.say('search');
    this.drawGameTools();
    this.syncBoard();
  }

  private presentHint(move: Move | null): void {
    const state = this.state!;
    if (!move) this.say('noHint');
    else {
      state.hinted = true;
      state.hintMove = move;
      const step = this.moveStep(state, move);
      state.highlighted = step.index;
      this.say(step.message);
    }
    this.drawGameTools();
    this.syncBoard();
  }

  private shoot(index: number): void {
    const state = this.state!;
    if (state.phase !== 'playing' || !state.board[index] || !state.water || !!this.dialog) return;
    const shot = simulate(state.board, state.gates, index, true, state.pipes);
    state.water--;
    state.tutorial = undefined;
    state.hintMove = undefined;
    state.highlighted = null;
    state.phase = 'flying';
    this.feedback(shot.exploded ? 'burst' : 'fill', shot.exploded ? 10 : 0);
    this.drawGameTools();
    this.syncBoard();
    if (this.reduced) { this.finish(shot); return; }
    this.flight = {shot, elapsed: -.042, cursor: -1, tick: Math.max(.022, Math.min(.061, 1.34 / shot.frames.length))};
  }

  private finish(shot: Shot): void {
    const state = this.state!;
    this.flight = this.displayed = undefined;
    state.board = shot.board;
    if (!state.board.some(Boolean)) {
      state.phase = 'won';
      this.earned = starsFor(state.hinted, state.rescued);
      this.profile.stars[state.index] = Math.max(this.earned, this.profile.stars[state.index]);
      this.save();
      this.feedback('win', 16);
      this.open('win');
    } else if (!state.water) {
      state.phase = 'lost';
      state.offer = !state.rescued && (!this.usesWeChatAds || this.weChatAds?.available === true)
        && canRescue(state.board, state.gates, state.pipes);
      this.open('lose');
    } else {
      state.phase = 'playing';
      if (shot.exploded) this.say('chain', shot.exploded);
      else this.say('charge');
    }
    this.drawGameTools();
    this.syncBoard();
  }

  private open(kind: Dialog): void {
    if (kind === 'win') this.winDetails = false;
    this.dialog = kind;
    this.drawDialog(true);
  }

  private closeDialog(): void {
    this.dialog = null;
    this.starFx = undefined;
    if (!this.modalLayer?.isValid) return;
    this.modalLayer.removeFromParent();
    this.modalLayer.destroy();
    this.modalLayer = undefined;
  }

  private drawDialog(animate = false): void {
    if (!this.dialog) return;
    this.starFx = undefined;
    if (this.modalLayer?.isValid) { this.modalLayer.removeFromParent(); this.modalLayer.destroy(); }
    const {width, height} = view.getVisibleSize();
    const overlay = this.modalLayer = place(this.content, 'Modal overlay', 0, 0, width, height);
    overlay.addComponent(BlockInputEvents);
    box(overlay.addComponent(Graphics), width + 2, height + 2, 0, color('#0d372f', this.dialog === 'lose' ? 128 : 101));
    const withPrivacy = this.dialog === 'settings' && this.adPrivacyOptions;
    const u = Math.min(this.unit, this.safe.height / (withPrivacy ? 357 : 333));
    const w = Math.min(337 * u, this.safe.width - 32 * u);
    const h = ({settings: withPrivacy ? 340 : 295, rating: 270, win: 289, lose: this.state?.offer ? 268 : 238, ad: 309})[this.dialog] * u;
    const {x, y} = this.center;
    const panel = this.glass(overlay, `${this.dialog} dialog`, x, y, w, h, 'light', 26 * u);
    const controls = {w, h, u};
    if (this.dialog === 'settings') this.settingsDialog(panel, controls);
    else if (this.dialog === 'rating') this.ratingDialog(panel, controls);
    else if (this.dialog === 'win') this.winDialog(panel, controls, animate && !this.reduced);
    else if (this.dialog === 'lose') this.lossDialog(panel, controls);
    else this.adDialog(panel, controls);
    if (animate && !this.reduced) {
      panel.setScale(.93,.93);
      const opacity = panel.addComponent(UIOpacity);
      opacity.opacity = 0;
      tween(panel).to(.21, {scale: Vec3.ONE}, {easing: 'backOut'}).start();
      tween(opacity).to(.14, {opacity: 255}).start();
    }
  }

  private dialogTitle(parent: Node, title: TextKey, {w, h, u}: {w: number; h: number; u: number}, at = 35): void {
    label(parent, 'Dialog title', this.t(title), 0, h / 2 - at * u, w - 45 * u, 48 * u, 27 * u, color('#193f34'), true);
  }

  private settingsDialog(panel: Node, m: {w: number; h: number; u: number}): void {
    const {w, h, u} = m;
    this.dialogTitle(panel, 'settings', m);
    const rows = [{name: 'sound', icon: 'sound'}, {name: 'vibration', icon: 'vibration'},
      {name: 'motion', icon: 'motion'}, {name: 'language', icon: 'language'}] as const;
    rows.forEach(({name, icon}, index) => {
      const y = h / 2 - (80 + 44 * index) * u;
      const divider = place(panel, `Setting ${name}`, 0, y).addComponent(Graphics);
      box(divider, w - 34 * u, 1, 0, color('#8fb5a4', 120), undefined, 1, 0, 23 * u);
      glyph(place(panel, `${name} icon`, -w / 2 + 33 * u, y).addComponent(Graphics), icon, 20 * u);
      const title = label(panel, `${name} label`, this.t(name), -w * .11, y, w * .45, 32 * u, 14 * u);
      title.horizontalAlign = Label.HorizontalAlign.LEFT;
      const knob = this.glass(panel, name, w / 2 - 51 * u, y, 66 * u, 33 * u, name === 'language' || this.profile[name] ? 'dark' : 'light');
      if (name === 'language') label(knob, 'Current language', this.profile.locale === 'zh' ? '中文' : 'English', 0, 0, 62 * u, 29 * u, 12 * u, color('#f3fff4'), true);
      else disc(knob.getComponent(Graphics)!, (this.profile[name] ? 17 : -17) * u, 0, 10 * u, color(this.profile[name] ? '#f6fff0' : '#6e9e8a'));
      interact(knob, () => {
        if (name === 'language') this.profile.locale = this.profile.locale === 'zh' ? 'en' : 'zh';
        else this.profile[name] = !this.profile[name];
        this.save();
        if (name === 'sound' && this.profile.sound) this.feedback('fill');
        if (name === 'vibration' && this.profile.vibration) this.feedback('gate', 12);
        this.rebuild();
      });
    });
    if (this.adPrivacyOptions) {
      this.button(panel, 'Ad privacy options', 0, -h / 2 + 78 * u, w - 33 * u, 35 * u, 'light', () => {
        native.reflection.callStaticMethod(ADMOB_CLASS, 'showPrivacyOptions', '()V');
      }, 'adPrivacy');
    }
    this.button(panel, 'Close settings', 0, -h / 2 + 31 * u, w - 33 * u, 42 * u, 'dark', () => this.closeDialog(), 'done');
  }

  private ratingDialog(panel: Node, m: {w: number; h: number; u: number}): void {
    const {w, h, u} = m;
    this.dialogTitle(panel, 'scoring', m);
    (['excellent', 'helped', 'rescued'] as const).forEach((key, index) => {
      const y = h / 2 - (78 + index * 31) * u;
      const g = place(panel, `${3 - index} stars`, -w * .34, y).addComponent(Graphics);
      for (let i = 0; i < 3; i++) star(g, (i - 1) * 15 * u, 0, 6.4 * u, i < 3 - index);
      const text = label(panel, key, this.t(key), w * .11, y, w * .63, 34 * u, 13 * u);
      text.horizontalAlign = Label.HorizontalAlign.LEFT;
    });
    label(panel, 'Scoring details', this.t('ratingFoot'), 0, -h / 2 + 77 * u, w - 35 * u, 33 * u, 12 * u);
    this.button(panel, 'Close scoring', 0, -h / 2 + 31 * u, w - 33 * u, 42 * u, 'dark', () => this.closeDialog(), 'done');
  }

  private winDialog(panel: Node, m: {w: number; h: number; u: number}, animate: boolean): void {
    const {w, h, u} = m;
    const index = this.state!.index;
    this.dialogTitle(panel, 'clear', m, 49);
    label(panel, 'Cleared level', this.t('level', index + 1), 0, h / 2 - 20 * u, w - 40 * u, 25 * u, 12 * u);
    const score = place(panel, 'Score details', 0, 15 * u, w - 46 * u, 104 * u);
    box(score.addComponent(Graphics), w - 46 * u, 104 * u, 17 * u, color('#e3efe3'), color('#f9fff5'), 1.2 * u);
    const particles = this.starFx = animate ? new WaterFX(score, 'Star landing particles') : undefined;
    for (let i = 0; i < 3; i++) {
      const slot = place(score, `Result star ${i + 1}`, (i - 1) * 58 * u, (i === 1 ? 14 : 9) * u);
      const radius = (i === 1 ? 23 : 19) * u;
      star(slot.addComponent(Graphics), 0, 0, radius, false);
      if (i >= this.earned) continue;
      const reward = place(slot, 'Earned star');
      star(reward.addComponent(Graphics), 0, 0, radius, true);
      if (particles) this.animateStar(reward, i, radius, particles);
    }
    const reasons: TextKey[] = ['rescued', 'helped', 'excellent'];
    label(panel, 'Score reason', this.t(reasons[this.earned - 1]), 0, -52 * u, w - 34 * u, 23 * u, 12 * u);
    label(score, 'Score details label', this.t('scoring'), -5 * u, -34 * u, 105 * u, 23 * u, 11 * u);
    const chevronX = (this.profile.locale === 'zh' ? 27 : 34) * u;
    const chevron = place(score, 'Rating disclosure', chevronX, -34 * u).addComponent(Graphics);
    const best = label(panel, 'Best rating', this.t('scoreBest', this.earned, this.profile.stars[index]),
      0, -73 * u, w - 35 * u, 20 * u, 12 * u, color('#527c68'));
    const showRating = () => {
      best.node.active = this.winDetails;
      chevron.clear();
      const tip = this.winDetails ? 2 : -2;
      line(chevron, [[-3.3 * u, -tip * u], [0, tip * u], [3.3 * u, -tip * u]], color('#497a65'), 1.15 * u);
    };
    showRating();
    interact(score, () => {
      this.winDetails = !this.winDetails;
      showRating();
    }, .985);
    const next = index + 1 < this.levels.length;
    this.actionPair(panel, m, 'replay', () => this.startLevel(index), next ? 'next' : 'backLevels', () => next ? this.startLevel(index + 1) : this.navigate('levels'));
  }

  private animateStar(reward: Node, index: number, radius: number, particles: WaterFX): void {
    const delay = .22 + index * .195;
    reward.setScale(2.12, 2.12, 1);
    const opacity = reward.addComponent(UIOpacity);
    opacity.opacity = 0;
    tween(reward).delay(delay).call(() => { opacity.opacity = 255; }).delay(.022)
      .to(.15, {scale: Vec3.ONE}, {easing: 'quadIn'}).call(() => {
        if (!reward.isValid || !reward.parent || this.starFx !== particles) return;
        const {x, y} = reward.parent.position;
        particles.starLanding({x, y}, radius);
        this.feedback('star');
      }).start();
  }

  private lossDialog(panel: Node, m: {w: number; h: number; u: number}): void {
    const {w, h, u} = m, state = this.state!;
    const top = h / 2;
    const frame = panel.getComponent(Graphics)!;
    box(frame, w - 8 * u, h - 8 * u, 22 * u, color('#ffffff', 0), color('#ffffff', 154), u);
    const badge = place(panel, 'Water medallion', 0, top - 44 * u);
    const badgeArt = badge.addComponent(Graphics);
    disc(badgeArt, 0, -2 * u, 27 * u, color('#9cc4b3', 93));
    box(badgeArt, 54 * u, 54 * u, 27 * u, color('#d4ebdf'), color('#f9fff5'), 1.3 * u);
    disc(badgeArt, -1 * u, 2 * u, 21 * u, color('#ecfaf1'));
    const [bw, bh] = contain(this.sprites[3], 35 * u, 35 * u);
    picture(badge, 'Refill bead', this.sprites[3], 0, 1 * u, bw, bh);
    label(panel, 'Dialog title', this.t(state.offer ? 'closeCall' : 'out'),
      0, top - 94 * u, w - 36 * u, 37 * u, 24 * u, color('#193f34'), true);
    label(panel, 'Board remaining', this.t('leftOnBoard', state.board.filter(Boolean).length),
      0, top - 120 * u, w - 32 * u, 22 * u, 13 * u, color('#4c6c61'));
    const actionWidth = w - 54 * u;
    const footerY = -top + 30 * u;
    const footerAction = (name: string, key: TextKey, x: number, width: number, callback: () => void) => {
      const target = place(panel, name, x, footerY, width, 40 * u);
      label(target, `${name} label`, this.t(key), 0, 0, width, 32 * u, 15 * u, color('#40655a'), true);
      interact(target, callback, .98);
    };
    if (state.offer) {
      const watch = this.button(panel, 'watch', 0, -25 * u, actionWidth, 47 * u, 'gold', () => this.beginRefill(), 'watch', 'video');
      watch.interactable = !this.pendingRefill;
      label(panel, 'Refill conditions', this.t(this.adNotice ?? 'optIn'), 0, -67 * u, actionWidth, 21 * u, 11 * u, color('#557468'));
      line(frame, [[-actionWidth / 2, -85 * u], [actionWidth / 2, -85 * u]], color('#b0ccbd', 157), u);
      line(frame, [[0, footerY - 7 * u], [0, footerY + 7 * u]], color('#a4c3b3', 178), u);
      footerAction('tryAgain', 'tryAgain', -actionWidth / 4, actionWidth / 2, () => this.startLevel(state.index));
    } else {
      this.button(panel, 'Retry', 0, -34 * u, actionWidth, 46 * u, 'dark', () => this.startLevel(state.index), 'tryAgain');
    }
    footerAction('Level list', 'backLevels', state.offer ? actionWidth / 4 : 0, actionWidth / 2, () => this.navigate('levels'));
  }

  private actionPair(panel: Node, {w, h, u}: {w: number; h: number; u: number}, left: TextKey, leftAction: () => void,
    right: TextKey, rightAction: () => void): void {
    const buttonW = (w - 42 * u) / 2;
    const x = buttonW / 2 + 4 * u;
    const y = -h / 2 + 32 * u;
    this.button(panel, left, -x, y, buttonW, 44 * u, 'light', leftAction, left);
    this.button(panel, right, x, y, buttonW, 44 * u, 'dark', rightAction, right);
  }

  private beginRefill(): void {
    const attempt = this.state;
    if (!attempt?.offer || attempt.rescued || this.dialog !== 'lose' || this.pendingRefill) return;
    if (!this.usesAdMob && !this.usesWeChatAds) {
      this.adRemaining = AD_TIME;
      this.open('ad');
      return;
    }
    const id = String(++this.adRequestNumber);
    this.pendingRefill = {id, attempt};
    this.adNotice = 'adOpening';
    this.drawDialog();
    if (this.usesWeChatAds) {
      const ad = this.weChatAds;
      if (ad) void ad.show().then(result => this.finishRefillAd(id, result));
      else this.finishRefillAd(id, 'unavailable');
      return;
    }
    const accepted = native.reflection.callStaticMethod(ADMOB_CLASS, 'show', '(Ljava/lang/String;)Z', id);
    if (!accepted) this.finishRefillAd(id, 'unavailable');
  }

  private onAdMobRefill = (data: string): void => {
    const [id, result] = data.split(':');
    this.finishRefillAd(id, result);
  };

  private finishRefillAd(id: string, result: string): void {
    const pending = this.pendingRefill;
    if (!pending || pending.id !== id) return;
    this.pendingRefill = undefined;
    if (this.state !== pending.attempt || this.dialog !== 'lose') return;
    if (result === 'earned') {
      this.applyRefill(pending.attempt);
      return;
    }
    this.adNotice = result === 'closed' ? 'optIn' : 'adUnavailable';
    this.drawDialog();
  }

  private onAdMobPrivacy = (status: string): void => {
    const required = status === 'required';
    if (required === this.adPrivacyOptions) return;
    this.adPrivacyOptions = required;
    if (this.dialog === 'settings') this.drawDialog();
  };

  private adDialog(panel: Node, m: {w: number; h: number; u: number}): void {
    const {w, h, u} = m;
    this.dialogTitle(panel, 'ad', m);
    this.button(panel, 'Close video', w / 2 - 26 * u, h / 2 - 29 * u, 34 * u, 34 * u, 'light', () => this.open('lose'), undefined, 'close');
    const card = place(panel, 'Demo ad view', 0, 14 * u, w - 38 * u, 130 * u);
    box(card.addComponent(Graphics), w - 38 * u, 130 * u, 14 * u, color('#295d56'), color('#83b4a2'));
    const [bw, bh] = contain(this.sprites[3], 57 * u, 57 * u);
    picture(card, 'Ad demo water bead', this.sprites[3], 0, 12 * u, bw, bh);
    label(card, 'Demo ad label', this.t('adDemo'), 0, -36 * u, w - 65 * u, 26 * u, 13 * u, color('#e6fff5'), true);
    this.adBar = place(panel, 'Video progress', 0, -62 * u, w - 42 * u, 6 * u).addComponent(Graphics);
    this.adCaption = label(panel, 'Video reward status', '', 0, -87 * u, w - 32 * u, 28 * u, 13 * u);
    this.adClaim = this.button(panel, 'Claim water', 0, -h / 2 + 31 * u, w - 36 * u, 44 * u, 'gold', () => this.claimWater(), 'claim');
    this.tickAd();
  }

  private tickAd(): void {
    if (!this.adBar?.isValid || !this.adCaption?.isValid || !this.adClaim?.isValid) return;
    const ready = this.adRemaining <= 0;
    const {width, height} = this.adBar.node.getComponent(UITransform)!.contentSize;
    const progress = 1 - this.adRemaining / AD_TIME;
    this.adBar.clear();
    box(this.adBar, width, height, height / 2, color('#91b6a7', 150));
    if (progress > 0) box(this.adBar, width * progress, height, height / 2, color('#3a8a74'), undefined, 1, -width * (1 - progress) / 2);
    this.adCaption.string = ready ? this.t('adDone') : this.t('adWait', Math.ceil(this.adRemaining));
    this.adClaim.interactable = ready;
  }

  private claimWater(): void {
    const state = this.state!;
    if (this.usesAdMob || this.usesWeChatAds || this.dialog !== 'ad' || this.adRemaining > 0) return;
    this.applyRefill(state);
  }

  private applyRefill(state: Attempt): void {
    if (this.state !== state || state.phase !== 'lost' || !state.offer || state.rescued) return;
    this.closeDialog();
    this.adNotice = undefined;
    state.water = 1;
    state.offer = false;
    state.rescued = true;
    state.phase = 'playing';
    this.feedback('fill');
    this.say('refilled');
    this.drawGameTools();
    this.syncBoard();
  }

  private feedback(cue: Cue, vibration = 0): void {
    const clip = this.clips[cue];
    if (clip && this.profile.sound) this.audio.playOneShot(clip, cue === 'star' ? .46 : cue === 'burst' ? .76 : .61);
    if (!vibration || !this.profile.vibration) return;
    if (sys.isNative && sys.os === sys.OS.ANDROID) {
      native.reflection.callStaticMethod('com/cocos/lib/CocosHelper', 'vibrate', '(F)V', vibration / 1000);
    } else globalThis.navigator?.vibrate?.(vibration);
  }

  update(delta: number): void {
    const dt = Math.min(.08, delta);
    this.clock += dt;
    const dimension = view.getVisibleSize();
    if (Math.abs(dimension.width - this.rememberedWidth) > 1 || Math.abs(dimension.height - this.rememberedHeight) > 1) this.layoutNow();
    if (this.page === 'menu' && this.homeBall?.isValid && !this.entering && !this.reduced && !this.dialog) {
      const pulse = Math.sin(this.clock * 2.3);
      this.homeArt?.setScale(1 + pulse * .026, 1 - pulse * .029);
      const g = this.homeLight!;
      g.clear();
      const w = this.homeBall.getComponent(UITransform)!.width;
      g.fillColor = color('#f5fff5', Math.round(32 + 20 * pulse));
      g.ellipse(w * (-.15 + pulse * .03), w * .17, w * .105, w * .031);
      g.fill();
    }
    this.homeFx?.update(dt);
    this.starFx?.update(dt);
    this.boardView?.update(dt, this.reduced);
    if (this.search) {
      const next = this.search.next();
      if (next.done) { this.search = undefined; this.presentHint(next.value); }
    }
    if (this.flight) {
      this.flight.elapsed += dt;
      const turn = this.flight;
      const target = Math.min(Math.floor(turn.elapsed / turn.tick), turn.shot.frames.length - 1);
      while (turn.cursor < target) {
        const frame = turn.shot.frames[++turn.cursor];
        this.displayed = frame.board;
        this.boardView?.impact(frame);
        const incoming = turn.shot.frames[turn.cursor + 1];
        if (incoming) this.boardView?.launch(incoming.rays, turn.tick, turn.elapsed - turn.cursor * turn.tick);
        if (turn.cursor && frame.bursts.length) this.feedback('burst');
        this.syncBoard();
      }
      if (turn.elapsed >= turn.shot.frames.length * turn.tick + .24) this.finish(turn.shot);
    }
    if (this.dialog === 'ad' && this.adRemaining > 0) {
      this.adRemaining = Math.max(0, this.adRemaining - dt);
      this.tickAd();
    }
  }
}
