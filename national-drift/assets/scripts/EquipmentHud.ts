import { Color, Graphics, view } from 'cc';
import { carMetrics, gripQuality, gearAt, gearById, GearLibrary, GearSlot, gearSlotNames, gearSlots, gearMetrics, gearMaxLevel, GearMetric, CarMetrics } from './EquipmentCatalog';
import { Vehicle } from './VehicleCatalog';
import { ShowroomBounds } from './GarageShowroom';
import { garageBackArrow, garageHeaderLayout, garageHeadingColor, garageHeadingSize } from './GarageHeader';
import { drawSegmentedMeter, segmentedMeterColors } from './SegmentedMeter';
import { localize } from './Locale';

export type EquipmentAction = 'slotNitro' | 'gearPrevious' | 'gearNext' | `gearDot${number}` | 'gearMain' | 'gearUpgrade' | 'gearSpin';
export interface EquipmentPageState { library: GearLibrary; slot: GearSlot; index: number; balance: number | null; qualified: boolean; requirement: string; rotating: boolean; notice: string; vehicle: Vehicle; newItems: string[]; }
interface Painter {
    text(key: string, text: string, x: number, y: number, size: number, color: Color, align?: 'left' | 'right'): number;
    action(action: string, x: number, y: number, w: number, h: number): void;
}
type ButtonStyle = 'primary' | 'secondary' | 'plain' | 'outline' | 'tab' | 'arrow';
const colors = {
    ...segmentedMeterColors,
    text: new Color('#edf2ee'), muted: new Color('#9badb7'), line: new Color('#2b3e49'),
    gold: new Color('#f3cd78'), panel: new Color('#14242d'), dark: new Color('#17232b'),
    selected: new Color('#1c2c34'), arrow: new Color('#20313b'), disabled: new Color('#263945'), disabledText: new Color('#718591'),
    footer: new Color('#748c9a'),
    nextGreen: new Color(112, 214, 164, 168), nextRed: new Color(241, 127, 118, 168),
};
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
interface InlineValue { key: string; value: string; size: number; color: Color; }
interface Layout { left: number; right: number; split: number; carWidth: number; itemX: number; itemWidth: number; mainTop: number;
    header: number; carTop: number; carHeight: number; galleryTop: number; galleryHeight: number; headingHeight: number; compact: boolean; large: boolean; }

// Match the reference's screen-pixel typography rather than scaling it with the 720-unit driving HUD.
export class EquipmentHud {
    readonly carBounds: ShowroomBounds = { x: 0, y: 0, w: 0, h: 0 };
    readonly itemBounds: ShowroomBounds = { x: 0, y: 0, w: 0, h: 0 };
    pixelScale = 1;
    private height = 720;
    private phone = false;
    private bottom = 720;
    private geometry!: Layout;
    constructor(private readonly graphic: Graphics, private readonly painter: Painter) {}

    layout(safe: { left: number; right: number; top: number; bottom: number }): void {
        const ui = view.getVisibleSize(), frame = view.getFrameSize();
        this.phone = frame.height > 0 && frame.height <= 540 && frame.width > frame.height * 1.18;
        this.height = this.phone ? frame.height : Math.max(700, frame.height || 720); this.pixelScale = ui.height / this.height;
        const width = ui.width / this.pixelScale, large = width >= 1250, compact = width >= 900 && this.height <= 800;
        const padding = large ? 38 : width <= 820 ? 18 : 28, panelGap = large ? 42 : width <= 820 ? 18 : 30;
        const left = Math.max(0, safe.left - 24) / this.pixelScale + padding;
        const right = width - Math.max(0, ui.width - safe.right - 24) / this.pixelScale - padding;
        const insetTop = Math.max(0, ui.height - safe.top - 20) / this.pixelScale, header = compact ? 56 : 76;
        if (this.phone) {
            const pad = width < 700 ? 12 : 16, gap = width < 700 ? 16 : 24;
            const phoneLeft = Math.max(0, safe.left - 24) / this.pixelScale + pad;
            const phoneRight = width - Math.max(0, ui.width - safe.right - 24) / this.pixelScale - pad;
            this.bottom = this.height - Math.max(0, safe.bottom - 18) / this.pixelScale - 10;
            const phoneHeader = insetTop + 44, phoneTop = phoneHeader + 8, phoneSplit = phoneLeft + (phoneRight - phoneLeft) * .43;
            const available = this.bottom - phoneTop, carTop = phoneTop + 28, carHeight = Math.max(38, available - 170);
            const galleryTop = phoneTop + 40, galleryHeight = Math.max(36, available - 224);
            this.geometry = { left: phoneLeft, right: phoneRight, split: phoneSplit, carWidth: phoneSplit - phoneLeft - gap / 2,
                itemX: phoneSplit + gap / 2, itemWidth: phoneRight - phoneSplit - gap / 2, mainTop: phoneTop, header: phoneHeader,
                carTop, carHeight, galleryTop, galleryHeight, headingHeight: 28, compact: true, large: false };
            this.setBounds(this.carBounds, phoneLeft, carTop, this.geometry.carWidth, carHeight);
            this.setBounds(this.itemBounds, this.geometry.itemX, galleryTop, this.geometry.itemWidth, galleryHeight);
            return;
        }
        const mainTop = insetTop + header + (compact ? 12 : large ? 26 : 23), split = left + (right - left) * (large ? .44 : .43);
        const headingHeight = (compact ? 21 : 23) * 1.5, carTop = mainTop + headingHeight;
        const carHeight = compact ? 195 : large ? 325 : 280, galleryTop = mainTop + 43 + 10, galleryHeight = compact ? 162 : large ? 250 : 245;
        this.geometry = { left, right, split, carWidth: split - left - panelGap - 1, itemX: split + panelGap, itemWidth: right - split - panelGap,
            mainTop, header: insetTop + header, carTop, carHeight, galleryTop, galleryHeight, headingHeight, compact, large };
        this.setBounds(this.carBounds, left, carTop, this.geometry.carWidth, carHeight);
        this.setBounds(this.itemBounds, this.geometry.itemX, galleryTop, this.geometry.itemWidth, galleryHeight);
    }

    draw(state: EquipmentPageState, _safe: { left: number; right: number; top: number; bottom: number }): void {
        if (this.phone) { this.drawPhone(state); return; }
        const l = this.geometry, { left, right, mainTop, compact, large, itemX, itemWidth, carWidth } = l;
        const item = gearAt(state.slot)[state.index], owned = state.library.owned[item.id], level = Math.max(1, owned), following = Math.min(gearMaxLevel(item), level + 1);
        const selected = state.library.selected[state.slot] === item.id, unlocked = state.library.unlocked[item.id];
        this.rect(left, l.header - 1, right - left, 1, colors.line);
        this.heading(left, l.header / 2);
        const amount = state.balance === null ? '存档暂不可用' : state.balance.toLocaleString('zh-CN');
        const walletWidth = this.text('wallet', amount, right, l.header / 2, 20, colors.gold, 'right');
        this.text('car', state.vehicle.name, left, mainTop + l.headingHeight / 2, compact ? 21 : 23);
        const spinWidth = 64, spinX = left + carWidth - spinWidth;
        this.button('gearSpin', state.rotating ? '暂停旋转' : '继续旋转', spinX, mainTop + (l.headingHeight - 30) / 2, spinWidth, 30, 'outline', true);
        const badgeRight = spinX - 10, badgeWidth = this.text('car-badge', '当前出赛 · ' + state.vehicle.category, badgeRight - 7, mainTop + l.headingHeight / 2, 11, colors.muted, 'right') + 14;
        this.outline(badgeRight - badgeWidth, mainTop + (l.headingHeight - 24) / 2, badgeWidth, 24, 3);

        const loadoutFont = compact ? 11 : 12, loadoutLine = loadoutFont * 1.5, loadoutTop = l.carTop + l.carHeight + (compact ? 0 : 2);
        gearSlots.forEach((slot, i) => {
            const id = state.library.selected[slot], gear = id ? gearById(id) : null, x = left + (i % 2) * (carWidth + 12) / 2;
            const y = loadoutTop + loadoutLine / 2 + Math.floor(i / 2) * (loadoutLine + (compact ? 3 : 5));
            const nameWidth = this.text('loadout-type-' + slot, gearSlotNames[slot], x, y, loadoutFont, colors.muted);
            this.text('loadout-' + slot, gear ? gear.name.replace('AK 风格步枪', 'AK 步枪').replace('标准氮气瓶', '标准气瓶') + ' · ' + state.library.owned[id!] : '原厂', x + nameWidth + 8, y, loadoutFont);
        });
        const loadoutBottom = loadoutTop + loadoutLine * 2 + (compact ? 3 : 5) + (compact ? 8 : 15) + 1;
        this.rect(left, loadoutBottom - 1, carWidth, 1, colors.line);
        const compareTop = loadoutBottom + (compact ? 12 : 17), metricTop = compareTop + 22.5 + (compact ? 8 : 11);
        this.text('car-stats', '赛车参数', left, compareTop + 11.25, 15);
        const base = carMetrics(state.vehicle, state.library), candidate = carMetrics(state.vehicle, state.library, { id: item.id, level });
        const next = carMetrics(state.vehicle, state.library, { id: item.id, level: following });
        const definitions: Array<[keyof CarMetrics, string, string, number, (v: number) => number, boolean?]> = [
            ['speed', '极速', 'km/h', 1, v => v / 110], ['acceleration', '0–60 加速', 's', 2, v => (3.4 - v) / 2.4, true],
            ['grip', '操控抓地', '×', 2, gripQuality], ['health', '生命上限', 'HP', 0, v => v / 230],
            ['damage', '单轮伤害', '点', 0, v => v / 60], ['nitro', '氮气持续', 's', 1, v => v / 4.2],
        ];
        const metricGap = large ? 28 : 24, metricWidth = (carWidth - metricGap) / 2, nameFont = compact ? 11 : large ? 13 : 12;
        const numberFont = compact ? 10 : 12, barHeight = compact ? 8 : large ? 10 : 9;
        let rowTop = metricTop;
        for (let row = 0; row < 3; row++) {
            let rowBottom = rowTop;
            for (let column = 0; column < 2; column++) {
                const [key, name, unit, digits, quality, inverse] = definitions[row * 2 + column], x = left + column * (metricWidth + metricGap);
                const a = base[key], b = candidate[key], n = next[key], changed = Math.abs(b - a) > .0001;
                const y = rowTop + 10, color = changed ? ((inverse ? b < a : b > a) ? colors.green : colors.red) : colors.text;
                const nameWidth = this.text('name-' + key, name + (inverse ? ' ↓' : ''), x, y, nameFont);
                const values: InlineValue[] = [{ key: 'value-' + key, value: b.toFixed(digits) + ' ' + unit, size: numberFont, color }];
                if (Math.abs(n - b) > .0001) values.push({ key: 'next-' + key, value: '  › ' + n.toFixed(digits), size: 11,
                    color: (inverse ? n < b : n > b) ? colors.nextGreen : colors.nextRed });
                if (this.measureValues(values) > metricWidth - nameWidth - 8) {
                    const removed = values.pop()!; this.text(removed.key, '', x, y, removed.size, removed.color);
                }
                this.rightValues(values, x + metricWidth, y);
                const barY = rowTop + 25;
                this.meter(x, barY, metricWidth, barHeight, quality(a), quality(b), quality(n)); rowBottom = Math.max(rowBottom, barY + barHeight);
            }
            rowTop = rowBottom + (row === 2 ? 0 : compact ? 20 : 28);
        }
        const legendTop = rowTop + (compact ? 10 : 15), leftBottom = legendTop + 15;

        const tabWidth = (itemWidth - 24) / 4;
        gearSlots.forEach((slot, i) => {
            const x = itemX + i * (tabWidth + 8);
            this.button(({ tires: 'slotTires', nitro: 'slotNitro', armor: 'slotArmor', weapon: 'slotWeapon' })[slot], gearSlotNames[slot], x, mainTop, tabWidth, 43, 'tab', true, slot === state.slot);
            if (gearAt(slot).some(gear => state.newItems.includes(gear.id))) this.unreadDot(x + tabWidth - 9, mainTop + 9);
        });
        const gallery = { x: itemX, y: l.galleryTop, w: itemWidth, h: l.galleryHeight };
        const tag = !unlocked ? '未解锁' : !owned ? '未购买' : selected ? '已装备' : '已拥有';
        const tagWidth = this.text('tag', tag, right - 17, gallery.y + 19.25, 11, colors.muted, 'right') + 14;
        this.outline(right - 10 - tagWidth, gallery.y + 8, tagWidth, 22.5, 3);
        this.button('gearPrevious', '‹', itemX + 3, gallery.y + gallery.h / 2 - 22, 38, 44, 'arrow', true);
        this.button('gearNext', '›', right - 41, gallery.y + gallery.h / 2 - 22, 38, 44, 'arrow', true);
        const galleryBottom = gallery.y + gallery.h, footerY = galleryBottom + 18;
        const countWidth = this.text('counter', String(state.index + 1).padStart(2, '0') + ' / ' + String(gearAt(state.slot).length).padStart(2, '0'), itemX, footerY, 11, colors.muted);
        const helpWidth = this.text('switch-help', '点击箭头或圆点切换装备', right, footerY, 11, colors.muted, 'right');
        let dotX = (itemX + countWidth + right - helpWidth) / 2 - 22.5;
        for (let i = Math.max(0, Math.min(state.index - 1, gearAt(state.slot).length - 3)); i < Math.min(gearAt(state.slot).length, Math.max(3, state.index + 2)); i++) { const width = i === state.index ? 19 : 7;
            this.action('gearDot' + i, dotX - 3, footerY - 16, width + 6, 32); this.rect(dotX, footerY - 3.5, width, 7, i === state.index ? colors.gold : colors.track, 3.5); dotX += width + 6; }
        this.rect(itemX, galleryBottom + 35, itemWidth, 1, colors.line);
        const itemTop = galleryBottom + 36 + (compact ? 12 : 17), itemFont = compact ? 22 : 24;
        this.text('item', item.name, itemX, itemTop + itemFont * .65, itemFont);
        this.text('level', 'Lv.' + level + ' / ' + gearMaxLevel(item), right, itemTop + 13, 12, colors.gold, 'right');
        const descriptionTop = itemTop + itemFont * 1.3 + 5;
        this.text('description', item.description, itemX, descriptionTop + 9, 12, colors.muted);
        const scopeTop = descriptionTop + 18 + 10;
        if (owned >= gearMaxLevel(item)) this.text('scope', '已满级 · 当前指标', itemX, scopeTop + 8.25, 11, colors.muted);
        else {
            this.rect(itemX, scopeTop + 5, 12, 7, colors.fill);
            const width = this.text('scope-current', '实心：本件当前指标', itemX + 17, scopeTop + 8.25, 11, colors.muted);
            const x = itemX + 17 + width + 16; this.rect(x, scopeTop + 5, 12, 7, colors.ghostGreen);
            this.text('scope-next', '半透明：下一级', x + 17, scopeTop + 8.25, 11, colors.muted);
        }
        const paramTop = scopeTop + 16.5 + 7 + 4, statWidth = (itemWidth - (compact ? 20 : 22)) / 2;
        const paramValueSize = compact ? 11 : 12, rowHeight = 34;
        gearMetrics(state.vehicle, state.library, item).forEach((metric, i) => {
            const x = itemX + (i % 2) * (statWidth + (compact ? 20 : 22)), y = paramTop + Math.floor(i / 2) * (rowHeight + (compact ? 10 : 15));
            const name = metric.name.split(' · ')[0];
            this.text('param-name-' + i, name + (metric.inverse ? ' ↓' : ''), x, y + 10, 12, colors.muted);
            const values = this.parameterValues(metric, i, paramValueSize, false);
            this.rightValues(values, x + statWidth, y + 10);
            this.meter(x, y + 26, statWidth, 8, metric.quality(metric.value), metric.quality(metric.value), metric.quality(metric.next));
        });
        const paramsBottom = paramTop + rowHeight * 2 + (compact ? 10 : 15) + (compact ? 10 : 14) + 1;
        this.rect(itemX, paramsBottom - 1, itemWidth, 1, colors.line);
        const cost = item.upgrades[owned - 1], balance = state.balance, available = balance !== null;
        const mainText = !unlocked ? state.qualified ? '达成资格 · 解锁' : state.requirement
            : !owned ? '购买 · ' + item.price + ' 金币' : selected ? '当前已装备' : '装备此' + gearSlotNames[state.slot];
        const mainEnabled = available && (!unlocked ? state.qualified : !owned ? balance! >= item.price : !selected);
        const upgradeText = !owned ? '购买后可升级' : owned >= gearMaxLevel(item) ? '已满级' : balance === null ? '存档暂不可用' : balance < cost ? '金币不足' : '升级 · ' + cost + ' 金币';
        const actionsTop = paramsBottom + 35.5, buttonWidth = (itemWidth - 10) * .45;
        this.button('gearMain', mainText, itemX, actionsTop, buttonWidth, 45, !owned ? 'primary' : 'secondary', mainEnabled);
        this.button('gearUpgrade', upgradeText, itemX + buttonWidth + 10, actionsTop, itemWidth - buttonWidth - 10, 45, owned ? 'primary' : 'secondary', available && unlocked && owned > 0 && owned < gearMaxLevel(item) && balance! >= cost);
        if (state.notice) this.text('feedback', state.notice, itemX, actionsTop + 45 + (compact ? 5 : 8) + 8.25, 11, colors.gold);
        const rightBottom = actionsTop + 45 + (compact ? 18 : 25), mainBottom = Math.max(leftBottom, rightBottom), footerTop = mainBottom + (compact ? 10 : 20);
        this.rect(l.split, mainTop, 1, mainBottom - mainTop, colors.line); this.rect(left, footerTop, right - left, 1, colors.line);
    }

    private drawPhone(state: EquipmentPageState): void {
        const l = this.geometry, { left, right, split, mainTop, itemX, itemWidth, carWidth } = l;
        const item = gearAt(state.slot)[state.index], owned = state.library.owned[item.id], level = Math.max(1, owned);
        const selected = state.library.selected[state.slot] === item.id, unlocked = state.library.unlocked[item.id];
        const nextLevel = Math.min(gearMaxLevel(item), level + 1), headerY = l.header - 22;
        this.heading(left, headerY);
        this.text('wallet', state.balance === null ? '存档暂不可用' : state.balance.toLocaleString('zh-CN'), right, headerY, 16, colors.gold, 'right');
        this.rect(left, l.header - 1, right - left, 1, colors.line);
        this.text('car', state.vehicle.name, left, mainTop + 12, 18);
        this.button('gearSpin', state.rotating ? '暂停自转' : '继续自转', left + carWidth - 68, mainTop - 8, 68, 44, 'plain', true);

        const base = carMetrics(state.vehicle, state.library), candidate = carMetrics(state.vehicle, state.library, { id: item.id, level });
        const following = carMetrics(state.vehicle, state.library, { id: item.id, level: nextLevel });
        const definitions: Array<[keyof CarMetrics, string, string, number, (v: number) => number, boolean?]> = [
            ['speed', '极速', 'km/h', 1, v => v / 110], ['acceleration', '0–60 加速 ↓', 's', 2, v => (3.4 - v) / 2.4, true],
            ['grip', '操控抓地', '×', 2, gripQuality], ['health', '生命上限', 'HP', 0, v => v / 230],
            ['damage', '单轮伤害', '点', 0, v => v / 60], ['nitro', '氮气持续', 's', 1, v => v / 4.2],
        ];
        const metricTop = l.carTop + l.carHeight + 16, metricGap = 12, metricWidth = (carWidth - metricGap) / 2;
        definitions.forEach(([key, name, unit, digits, quality, inverse], i) => {
            const x = left + (i % 2) * (metricWidth + metricGap), y = metricTop + Math.floor(i / 2) * 44;
            const a = base[key], b = candidate[key], n = following[key], changed = Math.abs(b - a) > .0001;
            const short = { speed: '极速', acceleration: '加速↓', grip: '抓地', health: '生命', damage: '伤害', nitro: '氮气' } as Record<string, string>;
            const nameWidth = this.text('name-' + key, metricWidth < 135 ? short[key] : name, x, y + 11, 13, colors.muted);
            const color = changed ? (inverse ? b < a : b > a) ? colors.green : colors.red : colors.text;
            const values: InlineValue[] = [{ key: 'value-' + key, value: b.toFixed(digits), size: 13, color },
                { key: 'unit-' + key, value: ' ' + unit, size: 11, color: colors.muted }];
            if (changed) values.push({ key: 'delta-' + key, value: ' ' + (b > a ? '+' : '') + (b - a).toFixed(digits), size: 12, color });
            if (changed && this.measureValues(values) > metricWidth - nameWidth - 4) {
                values.pop(); this.text('delta-' + key, '', x, y + 11, 12, color);
            }
            this.rightValues(values, x + metricWidth, y + 11);
            this.meter(x, y + 26, metricWidth, 7, quality(a), quality(b), quality(n));
        });

        const tabWidth = (itemWidth - 12) / 4;
        gearSlots.forEach((slot, i) => {
            const x = itemX + i * (tabWidth + 4);
            this.button(({ tires: 'slotTires', nitro: 'slotNitro', armor: 'slotArmor', weapon: 'slotWeapon' })[slot], gearSlotNames[slot], x, mainTop - 4, tabWidth, 44, 'tab', true, slot === state.slot);
            if (gearAt(slot).some(gear => state.newItems.includes(gear.id))) this.unreadDot(x + tabWidth - 7, mainTop + 3);
        });
        const galleryMiddle = l.galleryTop + l.galleryHeight / 2;
        this.button('gearPrevious', '‹', itemX, galleryMiddle - 22, 44, 44, 'arrow', true);
        this.button('gearNext', '›', right - 44, galleryMiddle - 22, 44, 44, 'arrow', true);
        const tag = !unlocked ? '未解锁' : !owned ? '未购买' : selected ? '已装备' : '已拥有';
        this.text('tag', tag, right - 50, l.galleryTop + 10, 13, colors.muted, 'right');
        const dotsY = l.galleryTop + l.galleryHeight - 6;
        for (let j = 0; j < Math.min(3, gearAt(state.slot).length); j++) {
            const i = Math.max(0, Math.min(state.index - 1, gearAt(state.slot).length - 3)) + j;
            const cx = itemX + itemWidth / 2 + (j - 1) * 44;
            this.action('gearDot' + i, cx - 22, dotsY - 22, 44, 44);
            this.rect(cx - (i === state.index ? 9 : 3), dotsY - 3, i === state.index ? 18 : 6, 6, i === state.index ? colors.gold : colors.track, 3);
            if (state.newItems.includes(gearAt(state.slot)[i].id)) this.unreadDot(cx + 9, dotsY - 9);
        }
        const itemTop = l.galleryTop + l.galleryHeight + 2;
        this.text('item', item.name, itemX, itemTop + 11, 20);
        this.text('level', 'Lv.' + level + ' / ' + gearMaxLevel(item), right, itemTop + 11, 14, colors.gold, 'right');
        const paramTop = itemTop + 36, paramWidth = (itemWidth - 16) / 2;
        gearMetrics(state.vehicle, state.library, item).forEach((metric, i) => {
            const x = itemX + (i % 2) * (paramWidth + 16), y = paramTop + Math.floor(i / 2) * 46;
            const narrow = paramWidth < 165;
            let name = metric.name.split(' · ')[0].replace('单轮理论伤害', '伤害').replace('湿地速度保留', '湿地速度');
            if (narrow) name = name.replace('0–60 加速', '加速').replace('装后极速', '极速').replace('生命上限', '生命').replace('操控抓地', '抓地').replace('持续喷射', '持续').replace('氮气极速', '极速').replace('氮气储量', '储量').replace('有效射程', '射程').replace('开火间隔', '间隔').replace('每轮热量', '热量').replace('爆炸半径', '半径').replace('抓地系数', '抓地').replace('湿地速度', '湿地');
            const nameWidth = this.text('param-name-' + i, name + (metric.inverse ? ' ↓' : ''), x, y + 11, 13, colors.muted);
            const values = this.parameterValues(metric, i, 13, narrow);
            if (this.measureValues(values) > paramWidth - nameWidth - 4) {
                const unit = values.pop()!; this.text(unit.key, '', x, y + 11, unit.size, unit.color);
            }
            this.rightValues(values, x + paramWidth, y + 11);
            this.meter(x, y + 27, paramWidth, 6, metric.quality(metric.value), metric.quality(metric.value), metric.quality(metric.next));
        });
        const cost = item.upgrades[owned - 1], available = state.balance !== null;
        const mainText = !unlocked ? state.qualified ? '解锁装备' : state.requirement
            : !owned ? '购买 · ' + item.price : selected ? '已装备' : '装备' + gearSlotNames[state.slot];
        const mainEnabled = available && (!unlocked ? state.qualified : !owned ? state.balance! >= item.price : !selected);
        const upgradeText = !owned ? '购买后可升级' : owned >= gearMaxLevel(item) ? '已满级' : !available ? '存档不可用' : state.balance! < cost ? '金币不足 · ' + cost : '升级 · ' + cost;
        const actionsTop = this.bottom - 44, actionWidth = (itemWidth - 8) / 2;
        this.button('gearMain', mainText, itemX, actionsTop, actionWidth, 44, !owned ? 'primary' : 'secondary', mainEnabled);
        this.button('gearUpgrade', upgradeText, itemX + actionWidth + 8, actionsTop, actionWidth, 44, owned ? 'primary' : 'secondary', available && unlocked && owned > 0 && owned < gearMaxLevel(item) && state.balance! >= cost);
        // A single line replaces the desktop's repeated instructions and footer.
        if (state.notice) this.text('notice', state.notice, itemX, actionsTop - 8, 12, colors.gold);
        this.rect(split, mainTop, 1, this.bottom - mainTop, colors.line);
    }

    private heading(left: number, y: number): void {
        const h = garageHeaderLayout(), u = h.unit;
        garageBackArrow(this.graphic, h.x - 15 * u, h.y, u);
        this.painter.action('closeEquipment', h.x - 12 * u, h.y - 22 * u, 44 * u, 44 * u);
        this.painter.text('lib-title', localize('装备库'), h.x + 46 * u, h.y, h.font, garageHeadingColor, 'left');
    }

    private unreadDot(x: number, y: number): void {
        this.graphic.circle(x * this.pixelScale, (this.height - y) * this.pixelScale, 4 * this.pixelScale); this.graphic.fillColor = colors.red; this.graphic.fill();
    }

    private parameterValues(metric: GearMetric, index: number, size: number, narrow: boolean): InlineValue[] {
        const values: InlineValue[] = [{ key: 'param-current-' + index, value: metric.value.toFixed(metric.digits), size, color: colors.text }];
        if (Math.abs(metric.value - metric.next) > .0001) {
            values.push({ key: 'param-arrow-' + index, value: ' › ', size: narrow ? 12 : 13, color: colors.muted });
            values.push({ key: 'param-next-' + index, value: metric.next.toFixed(metric.digits), size,
                color: (metric.inverse ? metric.next < metric.value : metric.next > metric.value) ? colors.nextGreen : colors.nextRed });
        }
        values.push({ key: 'param-unit-' + index, value: ' ' + metric.unit, size: narrow ? 10 : 12, color: colors.muted });
        return values;
    }
    private measureValues(values: InlineValue[]): number {
        return values.reduce((width, item) => width + this.text(item.key, item.value, 0, 0, item.size, item.color, 'right'), 0);
    }
    private rightValues(values: InlineValue[], right: number, y: number): void {
        for (let i = values.length - 1; i >= 0; i--) {
            const item = values[i]; right -= this.text(item.key, item.value, right, y, item.size, item.color, 'right');
        }
    }

    private meter(x: number, y: number, width: number, height: number, base: number, current: number, following: number): void {
        const k = this.pixelScale;
        drawSegmentedMeter(this.graphic, x * k, (this.height - y) * k, width * k, height * k, base, current, following, 3 * k);
    }
    private button(action: string, value: string, x: number, y: number, w: number, h: number, style: ButtonStyle, enabled: boolean, selected = false): void {
        const fill = style === 'primary' ? enabled ? colors.gold : colors.disabled : style === 'tab' && selected ? colors.selected : style === 'arrow' ? colors.arrow : colors.panel;
        if (style !== 'plain' && style !== 'outline') this.rect(x, y, w, h, fill, style === 'tab' ? 0 : 4);
        if (style === 'outline' || style === 'secondary') this.outline(x, y, w, h, style === 'outline' ? 3 : 4);
        if (style === 'tab' && selected) this.rect(x, y + h - 2, w, 2, colors.gold);
        if (enabled) this.action(action, x, y, w, h);
        const color = !enabled ? style === 'primary' ? new Color('#a3b5c0') : colors.disabledText
            : style === 'primary' ? colors.dark : style === 'outline' || style === 'tab' && selected ? colors.gold : style === 'plain' || style === 'tab' ? colors.muted : colors.text;
        const size = style === 'arrow' ? 27 : style === 'tab' ? this.phone ? 16 : 17 : this.phone ? action === 'gearSpin' ? 13 : 16 : style === 'primary' ? 16 : style === 'outline' ? 11 : style === 'plain' ? 15 : 13;
        const width = this.painter.text('eq-action-' + action, value, (x + w / 2) * this.pixelScale, (this.height - y - h / 2) * this.pixelScale, size * this.pixelScale, color);
        if (width > (w - 12) * this.pixelScale) this.painter.text('eq-action-' + action, value, (x + w / 2) * this.pixelScale, (this.height - y - h / 2) * this.pixelScale, Math.max(10, size * (w - 12) * this.pixelScale / width) * this.pixelScale, color);
    }
    private text(key: string, value: string, x: number, y: number, size = 14, color = colors.text, align: 'left' | 'right' = 'left'): number {
        return this.painter.text('eq-' + key, value, x * this.pixelScale, (this.height - y) * this.pixelScale, size * this.pixelScale, color, align) / this.pixelScale;
    }
    private action(action: string, x: number, y: number, w: number, h: number): void { this.painter.action(action, x * this.pixelScale, (this.height - y - h) * this.pixelScale, w * this.pixelScale, h * this.pixelScale); }
    private setBounds(bounds: ShowroomBounds, x: number, y: number, w: number, h: number): void { Object.assign(bounds, { x: x * this.pixelScale, y: (this.height - y - h) * this.pixelScale, w: w * this.pixelScale, h: h * this.pixelScale }); }
    private rect(x: number, y: number, w: number, h: number, color: Color, radius = 0): void {
        const k = this.pixelScale, g = this.graphic; g.fillColor = color;
        if (radius) g.roundRect(x * k, (this.height - y - h) * k, w * k, h * k, radius * k); else g.rect(x * k, (this.height - y - h) * k, w * k, h * k); g.fill();
    }
    private outline(x: number, y: number, w: number, h: number, radius: number): void {
        const k = this.pixelScale, g = this.graphic; g.strokeColor = colors.line; g.lineWidth = k;
        g.roundRect((x + .5) * k, (this.height - y - h + .5) * k, (w - 1) * k, (h - 1) * k, radius * k); g.stroke();
    }
}
