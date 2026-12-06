import { Node, Label, LabelOutline, Sprite, UITransform, Color, Graphics, sys, isValid } from 'cc';

type Locale = 'zh' | 'en';
type LanguageMode = 'system' | Locale;
type ImageText = { text: string; color?: string; region?: 'bottom' | 'top' | 'badge' | 'sound' | 'ribbon'; fill?: string; ratio?: number };
const images: { [name: string]: ImageText } = {
    font_1: { text: 'TRY AGAIN' }, font_not: { text: 'NO THANKS' },
    font_resurrection: { text: 'REVIVE', color: '#ffda24' }, font_share: { text: 'SHARE' },
    font_shop_get: { text: 'GET' }, font_shop_pass: { text: 'LEVEL' }, font_shop_unlock: { text: '' },
    font_double: { text: 'CLAIM ×2' }, font_get: { text: 'CLAIM' }, font_luck: { text: 'SPIN' },
    font_lucky: { text: 'LUCKY WHEEL', color: '#ffda24' },
    font_attack: { text: 'GIANT ALLY' }, font_level: { text: 'LEVEL', color: '#ffda24' },
    font_people: { text: 'SQUAD SIZE' }, font_speed: { text: 'COIN BONUS' },
    font_lev_white: { text: 'LEVEL' }, font_record_1: { text: 'RECORD' }, font_record_2: { text: 'RECORDING', color: '#ffda24' },
    img_signed: { text: 'CLAIMED', color: '#80ee39' },
    ic_home_arms: { text: 'WEAPONS', region: 'bottom', fill: '#ed922e' },
    ic_home_sign: { text: 'DAILY', region: 'bottom', fill: '#8397da' },
    ic_home_turntable: { text: 'SPIN', region: 'bottom', fill: '#21ad54' },
    img_set_sound: { text: 'SOUND', region: 'sound', fill: '#263343' },
    img_set_shock: { text: 'HAPTICS', region: 'sound', fill: '#263343' },
    img_set_title: { text: 'SETTINGS', fill: '#1674c7' },
    btn_set_open: { text: 'ON', fill: '#12bd44' }, btn_set_shut: { text: 'OFF', fill: '#a3abc1' },
    btn_shop_arms: { text: 'WEAPONS', fill: '#b84bea' }, btn_shop_expect: { text: 'COMING SOON', fill: '#50535a' },
    img_pop_title: { text: 'ONLINE REWARD', fill: '#e8b217' },
    img_fail_title: { text: 'DEFEAT', fill: '#bf1821' }, img_fail_victory: { text: 'VICTORY!', fill: '#168da6', color: '#ffdc38' },
    img_title_sign: { text: '7-DAY REWARDS', region: 'top', fill: '#8c4ec1' },
    frame_sign_7: { text: 'DAY 7 BONUS', region: 'ribbon', fill: '#8c4ec1' },
    UI_gkjl_di_003: { text: 'BONUS CHESTS', region: 'top', ratio: .095, fill: '#5980c2' },
    img_paly: { text: 'PLAY', region: 'bottom', fill: '#263343', color: '#2eebdb' },
    '8+': { text: 'AGE GUIDANCE', region: 'badge', fill: '#ffffff', color: '#17351f' },
};
const words: { [zh: string]: string } = {
    '隐私政策': 'Privacy Policy', '拒绝': 'Decline', '同意': 'Agree', '胜利': 'Victory', '失败': 'Defeat',
    '返回主页': 'Home', '暂停': 'Pause', '继续': 'Resume', '加速': 'Speed up', '角色+1': 'Squad +1', '角色-1': 'Squad -1',
    '提示信息': '', '钱不够哦!': 'Not enough coins!', '已达最大等级!': 'Maximum level reached!',
    '恭喜获得新皮肤!': 'New skin unlocked!', '录屏时间少于3秒': 'Record at least 3 seconds.', '小游戏名称': 'Game',
    '正在准备战场…': 'Preparing the battlefield…',
    '游戏已暂停': 'PAUSED', '休息一下，准备好再继续。': 'Take a breather. Your squad is waiting.',
    '继续战斗': 'RESUME', '返回大厅': 'BACK TO LOBBY',
    '返回大厅将重新开始本关': 'Returning to the lobby restarts this level.',
    '战斗已冻结，准备好后继续': 'The battle is on hold. Resume when ready.',
    '广告暂不可用，请稍后再试。': 'An ad is unavailable. Please try again later.',
    '广告未看完，未获得奖励。': 'The ad was closed before the reward was earned.',
    '暂时无法打开分享。': 'Sharing is unavailable right now.',
    '广告隐私设置': 'Ad privacy choices',
    '关闭': 'Close',
    '暂时无法打开广告隐私设置。': 'Ad privacy choices are unavailable right now.',
    '观看广告': 'Watch ad', '暂不观看': 'Not now',
    '观看广告以领取游戏内奖励。': 'Watch an ad to claim the in-game reward.',
    '观看广告可获得 %d 金币。': 'Watch an ad to earn %d coins.',
    '观看广告可复活小队一次。': 'Watch an ad to revive your squad once.',
    '观看广告可打开一个宝箱，随机获得以下金币之一：%d。': 'Watch an ad to open one chest. Possible coin rewards: %d.',
    '观看广告可额外转动转盘一次，随机获得以下金币之一：%d。': 'Watch an ad for one extra spin. Possible coin rewards: %d.',
    '观看广告可解锁所选装备。': 'Watch an ad to unlock the selected item.',
    '观看广告可将所选属性提升一级。': 'Watch an ad to upgrade the selected stat by one level.',
};
const privacyEN = `We respect and protect the privacy of everyone who uses our services. To provide more accurate and personalized services, we use and disclose personal information in accordance with this policy and treat it with care. Unless this policy states otherwise, we will not disclose it or provide it to third parties without your prior permission. We may update this policy from time to time. Agreeing to our service agreement also constitutes agreement to this privacy policy, which forms part of that agreement.

1. Scope
When you use this game's online services, the game automatically receives and records information from your phone, including your language, access dates and times, and software and hardware characteristics.

2. Use of information
To serve users, we may use personal information to provide information of interest, including product and service information. With your prior consent, we may share information with partners so they can send information about their products and services.

3. Disclosure
We may disclose all or part of your personal information according to your wishes or legal requirements:
(a) We will not disclose information to untrusted third parties.
(b) We may disclose it to third parties or administrative or judicial authorities as required by law or those authorities.
(c) Disclosure may be necessary if you violate relevant Chinese laws, regulations, the game service agreement or related rules.
(d) If you are a qualified intellectual property complainant who has filed a complaint, information may be disclosed to the respondent at their request to help resolve the dispute.

4. Contact
For questions about this policy, contact linluping@gzlinsi.com.

August 10, 2022`;

/** Event-driven localization; no scene traversal in the game update loop. */
export class Language {
    public static locale: Locale = 'zh';
    public static mode: LanguageMode = 'system';
    private static initialized = false;
    private static roots = new Set<Node>();
    private static labels = new WeakMap<Label, { zh: string; en: string }>();

    public static init() {
        if (this.initialized) return;
        this.initialized = true;
        let saved = '';
        // A new preference key intentionally defaults existing saves to Auto.
        try { saved = sys.localStorage.getItem('jztw-language-mode') || ''; } catch (_) { }
        this.mode = saved === 'en' || saved === 'zh' ? saved : 'system';
        this.locale = this.resolve();
        if (typeof window !== 'undefined') {
            (window as any).gameLanguage = this;
            window.addEventListener('game-language-change', (e: CustomEvent) => this.set(e.detail));
            window.addEventListener('languagechange', () => { if (this.mode === 'system') this.set('system'); });
            document.addEventListener('visibilitychange', () => { if (!document.hidden && this.mode === 'system') this.set('system'); });
        }
    }

    private static resolve(): Locale {
        if (this.mode !== 'system') return this.mode;
        const preferred = typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages[0]) || navigator.language : sys.language;
        return /^zh/i.test(preferred || sys.language) ? 'zh' : 'en';
    }

    public static set(mode: LanguageMode) {
        if (mode !== 'system' && mode !== 'zh' && mode !== 'en') return;
        this.init();
        this.mode = mode;
        this.locale = this.resolve();
        try { sys.localStorage.setItem('jztw-language-mode', mode); } catch (_) { }
        this.roots.forEach(root => { if (isValid(root)) this.apply(root); else this.roots.delete(root); });
        if (typeof document !== 'undefined') {
            document.documentElement.lang = this.locale === 'zh' ? 'zh-CN' : 'en';
            document.title = this.locale === 'zh' ? '火力突围' : 'Squad Breakout';
            window.dispatchEvent(new CustomEvent('game-language-resolved', { detail: { mode: this.mode, locale: this.locale } }));
        }
    }

    public static t(zh: string) {
        if (this.locale === 'zh') return zh;
        if (words[zh] !== undefined) return words[zh];
        if (zh.startsWith('我们尊重并保护')) return privacyEN;
        if (zh.startsWith('健康游戏忠告')) return 'PLAY HEALTHY\nChoose authentic games. Protect your privacy and beware of scams.\nPlay in moderation. Take breaks and balance your time.\nWe support the Online Game Industry Anti-Addiction Self-Regulation Convention.';
        return zh.replace(/^获得([\d.,]+)金钱$/, 'Received $1 coins').replace(/^恭喜获得([\d.,]+)现金!$/, 'Received $1 coins!').replace(/^第 (\d+) 关$/, 'LEVEL $1');
    }

    public static register(root: Node) {
        this.init(); this.roots.add(root); this.apply(root);
    }

    public static apply(root: Node) {
        const walk = (node: Node) => {
            if (node.name.startsWith('__locale')) return;
            const label = node.getComponent(Label);
            if (label) {
                let rec = this.labels.get(label);
                if (!rec || (label.string !== rec.zh && label.string !== rec.en)) {
                    const translated = label.string === '隐私政策' && root.name === 'HomeUI' ? 'Privacy' : this.tForEnglish(label.string);
                    if (translated !== label.string) { rec = { zh: label.string, en: translated }; this.labels.set(label, rec); }
                }
                if (rec) label.string = this.locale === 'zh' ? rec.zh : rec.en;
            }
            const sprite = node.getComponent(Sprite);
            if (sprite && sprite.spriteFrame) {
                const name = sprite.spriteFrame.name;
                const spec = images[name];
                if (spec) this.imageText(sprite, spec);
                if (name === 'logo' && (root.name === 'InitUI' || root.name === 'LoaderUI')) this.launchTitle(sprite);
            }
            node.children.slice().forEach(walk);
        };
        walk(root);
        const toggle = root.getChildByPath('panel/__localeSwitch/text')?.getComponent(Label);
        if (toggle) toggle.string = this.modeLabel();
    }

    private static tForEnglish(s: string) { const old = this.locale; this.locale = 'en'; const result = this.t(s); this.locale = old; return result; }

    private static text(parent: Node, name: string, text: string, w: number, h: number, size: number, color = '#ffffff') {
        const n = new Node(name); n.layer = parent.layer; n.parent = parent;
        n.addComponent(UITransform).setContentSize(w, h);
        const label = n.addComponent(Label); label.string = text;
        label.fontSize = size; label.lineHeight = size * 1.12; label.isBold = true;
        label.overflow = Label.Overflow.SHRINK; label.color = new Color().fromHEX(color);
        if (color !== '#17351f') { const outline = n.addComponent(LabelOutline); outline.color = new Color(16, 26, 45, 255); outline.width = 2; }
        return n;
    }

    private static imageText(sprite: Sprite, spec: ImageText) {
        let overlay = sprite.node.getChildByName('__localeImage');
        if (!overlay) {
            const tr = sprite.node.getComponent(UITransform);
            if (!tr) return;
            let w = tr.width, h = tr.height, x = 0, y = 0;
            const full = !spec.region;
            if (spec.region === 'bottom') { y = -h * .355; h *= .29; }
            if (spec.region === 'badge') { y = -h * .345; h *= .31; }
            if (spec.region === 'top') { const originalH = h; h *= spec.ratio || .18; y = (originalH - h) / 2; }
            if (spec.region === 'sound') { x = w * .17; w *= .69; }
            if (spec.region === 'ribbon') { x = -w * .16; y = h * .22; w *= .62; h *= .40; }
            overlay = new Node('__localeImage'); overlay.layer = sprite.node.layer; overlay.parent = sprite.node; overlay.setPosition(x, y);
            // A plain carrier is ignored by Layout. Keep rendering transforms
            // below it so translated decorations never become grid/list items.
            const content = new Node('__localeContent'); content.layer = sprite.node.layer; content.parent = overlay;
            content.addComponent(UITransform).setContentSize(w, h);
            if (spec.fill) {
                const g = content.addComponent(Graphics); g.fillColor = new Color().fromHEX(spec.fill);
                g.roundRect(-w / 2, -h / 2, w, h, Math.min(6, h / 8)); g.fill();
            }
            this.text(content, '__localeText', spec.text, w * .96, h * .94, Math.min(42, h * .73), spec.color);
            (overlay as any).__replaceSprite = full;
        }
        overlay.active = this.locale === 'en';
        if ((overlay as any).__replaceSprite) sprite.enabled = this.locale !== 'en';
    }

    private static launchTitle(sprite: Sprite) {
        sprite.enabled = false;
        let title = sprite.node.getChildByName('__localeTitle');
        if (!title) {
            title = new Node('__localeTitle'); title.layer = sprite.node.layer; title.parent = sprite.node;
            this.text(title, 'top', '', 600, 110, 100, '#fff9e8').setPosition(0, 55);
            this.text(title, 'bottom', '', 600, 110, 100, '#ffcf42').setPosition(0, -55);
        }
        title.getChildByName('top').getComponent(Label).string = this.locale === 'zh' ? '火力' : 'SQUAD';
        title.getChildByName('bottom').getComponent(Label).string = this.locale === 'zh' ? '突围' : 'BREAKOUT';
    }

    private static modeLabel() {
        if (this.mode === 'system') return this.locale === 'zh' ? '语言：跟随系统 / AUTO' : 'LANGUAGE: AUTO';
        return this.mode === 'zh' ? '语言：中文' : 'LANGUAGE: ENGLISH';
    }

    public static addSettingsSwitch(root: Node) {
        const panel = root.getChildByName('panel');
        if (!panel || panel.getChildByName('__localeSwitch')) return;
        const n = new Node('__localeSwitch'); n.layer = panel.layer; n.parent = panel; n.setPosition(0, -125);
        n.addComponent(UITransform).setContentSize(390, 58);
        const g = n.addComponent(Graphics); g.fillColor = new Color(23, 116, 173, 255); g.roundRect(-195, -29, 390, 58, 12); g.fill();
        this.text(n, 'text', this.modeLabel(), 375, 52, 26);
        n.on(Node.EventType.TOUCH_END, (e) => { e.propagationStopped = true; this.set(this.mode === 'system' ? 'zh' : this.mode === 'zh' ? 'en' : 'system'); });
    }
}
