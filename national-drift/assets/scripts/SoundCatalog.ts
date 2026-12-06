export type Sound = 'engine-idle' | 'engine-cruise' | 'engine-fast' | 'engine-top' | 'tyres' | 'nitro' | 'impact' | 'award' | 'cue'
    | 'gunshot' | 'sniper-bolt' | 'shotgun' | 'grenade-launch' | 'grenade-blast' | 'vehicle-blast' | 'ammo-pickup' | 'repair-pickup' | 'start-tick' | 'start-go' | 'victory' | 'purchase';
export const soundNames: readonly Sound[] = ['engine-idle', 'engine-cruise', 'engine-fast', 'engine-top', 'tyres', 'nitro', 'impact', 'award', 'cue',
    'gunshot', 'sniper-bolt', 'shotgun', 'grenade-launch', 'grenade-blast', 'vehicle-blast', 'ammo-pickup', 'repair-pickup', 'start-tick', 'start-go', 'victory', 'purchase'];
export type SoundGroup = 'engine' | 'start' | 'tyres' | 'gunshot' | 'sniper-bolt' | 'shotgun' | 'grenade-launch' | 'grenade-blast' | 'vehicle-blast' | 'ammo-pickup' | 'repair-pickup' | 'nitro' | 'impact' | 'award' | 'cue' | 'victory' | 'purchase';
export interface SoundOption { id: string; name: string; resource: string; preview?: string; detail: string; source?: string; author?: string; license: string; }
export interface SoundGroupSpec { id: SoundGroup; name: string; section: string; detail: string; options: SoundOption[]; }
const bsb = 'https://bigsoundbank.com/';
const fs = 'https://freesound.org/people/';
const designed = (id: string, name: string, resource: string, detail: string): SoundOption => ({ id, name, resource, detail, license: '项目设计音效' });
const real = (id: string, name: string, resource: string, detail: string, source: string, author: string): SoundOption => ({ id, name, resource, detail, source, author, license: 'CC0' });
export const soundGroups: readonly SoundGroupSpec[] = [
    { id: 'sniper-bolt', name: '狙击枪 · 拉栓上膛', section: '武器', detail: '每次实际击发后稍作间隔播放，突出拉栓、推弹与闭锁的机械咔嚓声。', options: [
        real('clear', '拉栓 · 清晰', 'sniper-bolt', '从项目已有 CC0 录音提取机械动作，增强细节和响度。', fs + 'qubodup/sounds/815879/', 'qubodup / serøtōnin')] },
    { id: 'ammo-pickup', name: '拾取弹药 · 上膛', section: '补给', detail: '成功补充弹药时播放短促上膛声，满弹经过不播放。', options: [
        real('reload', '上膛 · 咔嚓', 'pickup-ammo-reload', '真实步枪换弹录音的短促机械动作，轻量处理。', fs + 'qubodup/sounds/815879/', 'qubodup / serøtōnin'),
        real('soft', '上膛 · 更轻', 'pickup-ammo-reload-soft', '同一上膛动作，进一步降低音量。', fs + 'qubodup/sounds/815879/', 'qubodup / serøtōnin')] },
    { id: 'repair-pickup', name: '拾取扳手 · 升级', section: '补给', detail: '成功修复赛车时播放短促上行升级音，满血经过不播放。', options: [
        designed('upgrade', '升级 · 清亮', 'pickup-repair-upgrade', '三个轻快上行音符，突出修复成功。'),
        designed('soft', '升级 · 更轻', 'pickup-repair-upgrade-soft', '同一升级提示，进一步降低音量。')] },
    { id: 'vehicle-blast', name: '车辆爆炸', section: '反馈', detail: '玩家或近处敌车损毁时播放；同帧多车爆炸只播放最近的一声，远处减弱。', options: [
        real('selected', '爆破 · 低沉', 'blast-field', '低沉的实录爆炸声。', bsb + 'explosion-2-s1808.html', 'Joseph SARDIN'),
        real('soft', '爆破 · 短促', 'blast-m67', '短尾实录爆炸声。', fs + 'qubodup/sounds/67469/', 'qubodup / US Government footage')] },
    { id: 'purchase', name: '购买 / 升级消费', section: '反馈', detail: '成功扣除金币后播放一次轻收银声；选用、免费解锁与购买失败不播放。', options: [
        designed('register', '消费 · 清晰', 'cue-clear', '金币扣除后的短促提示。'),
        designed('soft', '消费 · 柔和', 'cue-soft', '更柔和的金币扣除提示。')] },
    { id: 'engine', name: '引擎', section: '驾驶', detail: 'B 实录处理，跟随油门与实际车速平滑变化；冲线滑行后保留很轻的怠速。', options: [
        { ...real('warm', 'B · 安静低沉', 'engine-idle', '恢复之前的 B 实录音色；极速只用约 0.15 秒短循环，保持稳定。', bsb + 'acceleration-aston-martin-s0600.html', 'Joseph SARDIN'), preview: 'engine-warm-demo' },
        { ...real('clear', 'B · 清晰轻量', 'engine-idle', '同一实录保留更多排气细节；极速不反复拉高、回落。', bsb + 'acceleration-aston-martin-s0600.html', 'Joseph SARDIN'), preview: 'engine-clear-demo' }] },
    { id: 'start', name: '发车四声', section: '发车', detail: '前三声相同的短嘟音；第四声更高、更长，与绿灯同时出现。', options: [
        { ...designed('soft', '柔和发车', 'start-soft-tick', '三声短音对应红灯，起跑长音对应绿灯。'), preview: 'start-soft-sequence' },
        { ...designed('classic', '经典赛车', 'start-classic-tick', '660 Hz 短音三次，990 Hz 起跑长音。'), preview: 'start-classic-sequence' }] },
    { id: 'tyres', name: '刹车 / 漂移', section: '驾驶', detail: '普通刹车只在有速度时轻响，漂移稍强；松开后淡出。', options: [
        real('rubber', '橡胶摩擦 · 柔和', 'tyres-rubber', '真实轮胎摩擦，削弱尖锐高频并处理为循环。', bsb + 'crissement-de-pneus-1-s2368.html', 'Dorian CLAIR'),
        real('track', '赛道摩擦 · 清晰', 'tyres-track', '另一段实录轮胎声，保留更多摩擦细节。', bsb + 'crissement-de-pneus-3-s2370.html', 'Dorian CLAIR')] },
    { id: 'gunshot', name: '机枪', section: '武器', detail: '每次真实发射触发一声，连续射击时不叠加长尾音。', options: [
        real('ak', 'AK 实录 · 短促', 'gunshot-ak', '原站标注 AK47 实录；去掉长尾并降低尖锐感。', fs + 'LeMudCrab/sounds/163457/', 'LeMudCrab'),
        real('m12', 'M12 实录 · 厚实', 'gunshot-m12', '真实 Beretta M12 单发处理，连续发射形成哒哒声。', bsb + 'shot-beretta-m12-9-mm-s0437.html', 'Joseph SARDIN')] },
    { id: 'shotgun', name: '霰弹枪', section: '武器', detail: '低音量的厚重单发，不放大到刺耳。', options: [
        real('xtr', 'XTR · 厚实', 'shotgun-xtr', 'Winchester Magnum XTR 枪声实录。', bsb + 'shot-of-winchester-magnum-xtr-s0397.html', 'Joseph SARDIN'),
        real('field', '靶场 · 干净', 'shotgun-field', '飞碟射击的真实霰弹枪，缩短空旷回声。', bsb + 'rifle-shot-2-s2854.html', 'Joseph SARDIN')] },
    { id: 'grenade-launch', name: '炮弹 / 榴弹发射', section: '武器', detail: '发射与落地爆炸分别触发，不用长爆炸声代替发射声。', options: [
        real('m203', 'M203 · 短促发射', 'grenade-m203', '军事训练公开录音，使用公开 MP3 预览转码并柔化。', fs + 'qubodup/sounds/162402/', 'qubodup / US Government footage'),
        real('m32', '榴弹发射 · 厚实', 'grenade-m32', '训练场榴弹发射实录，保留短促的推进感。', fs + 'qubodup/sounds/162361/', 'qubodup / US Government footage')] },
    { id: 'grenade-blast', name: '炮弹爆炸', section: '武器', detail: '远处更轻，同一时间不堆叠多个爆炸尾音。', options: [
        real('m67', 'M67 · 紧凑爆炸', 'blast-m67', '公开军事影像中的 M67 爆炸实录，做低音量短尾处理。', fs + 'qubodup/sounds/67469/', 'qubodup / US Government footage'),
        real('field', '爆破 · 低沉', 'blast-field', '原声为驱鸟气炮爆破实录，作为另一种爆炸质感候选。', bsb + 'explosion-2-s1808.html', 'Joseph SARDIN')] },
    { id: 'nitro', name: '氮气喷射', section: '驾驶', detail: '仅激活时轻响一次，避免持续尖锐喷气。', options: [designed('soft', '轻柔喷气', 'nitro-soft', '原设计音效削弱高频与尾音。'), designed('air', '气流喷射', 'nitro-air', '保留稍多空气感，同样限制峰值。')] },
    { id: 'impact', name: '碰撞 / 受击', section: '反馈', detail: '保留触碰反馈，限制短时间连续碰撞的声音密度。', options: [designed('soft', '轻柔碰撞', 'impact-soft', '钝感、短促，减少高频杂音。'), designed('metal', '金属触碰', 'impact-metal', '保留车身金属感，使用原设计音效加工。')] },
    { id: 'victory', name: '胜利号角', section: '反馈', detail: '前三名结算展示奖杯时，完整铜管胜利乐句与烟花同时开始，保持较低音量。', options: [
        { id: 'brass', name: '胜利铜管 · 完整', resource: 'victory-fanfare', detail: '清楚的号角起奏与完整胜利收尾；原作者使用 MuseScore 铜管音源创作。', source: fs + 'FunWithSound/sounds/456966/', author: 'FunWithSound', license: 'CC0' },
        { id: 'warm', name: '胜利铜管 · 柔和', resource: 'victory-fanfare-warm', detail: '同一胜利乐句，进一步柔化高频，保留完整收尾。', source: fs + 'FunWithSound/sounds/456966/', author: 'FunWithSound', license: 'CC0' }] },
    { id: 'award', name: '普通完赛 / 金币', section: '反馈', detail: '未进前三的完赛轻提示，不盖过怠速声。', options: [designed('soft', '轻提示', 'award-soft', '更轻、更短的奖励提示。'), designed('bright', '清晰提示', 'award-bright', '保留原设计旋律，限制音量。')] },
    { id: 'cue', name: '物资 / 操作提示', section: '反馈', detail: '拾取维修扳手、弹夹时的轻提示，与比赛发车四声分开。', options: [designed('soft', '柔和提示', 'cue-soft', '短促圆润。'), designed('clear', '清晰提示', 'cue-clear', '略明亮，音量仍保持较低。')] },
];
export const audioProfileKey = 'national-drift/audio-profile-v1';
export interface AudioProfile { version: 1; master: number; engine: number; effects: number; music: number; choices: Record<SoundGroup, string>; }
export function defaultAudioProfile(): AudioProfile {
    const choices = {} as Record<SoundGroup, string>; for (const group of soundGroups) choices[group.id] = group.options[0].id;
    return { version: 1, master: .72, engine: .35, effects: .65, music: .35, choices };
}
export function parseAudioProfile(raw: string | null): AudioProfile {
    const result = defaultAudioProfile();
    try {
        const data = JSON.parse(raw || 'null'); if (!data || data.version !== 1) return result;
        for (const name of ['master', 'engine', 'effects', 'music'] as const) if (typeof data[name] === 'number' && Number.isFinite(data[name])) result[name] = Math.max(0, Math.min(1, data[name]));
        for (const group of soundGroups) if (data.choices?.[group.id] === 'off' || group.options.some(option => option.id === data.choices?.[group.id])) result.choices[group.id] = data.choices[group.id];
    } catch { /* Invalid settings never change the player's game save. */ }
    return result;
}
export function soundGroup(sound: Sound): SoundGroup { return sound.startsWith('engine-') ? 'engine' : sound.startsWith('start-') ? 'start' : sound as SoundGroup; }
export function soundResource(sound: Sound, profile: AudioProfile): string {
    const group = soundGroups.find(group => group.id === soundGroup(sound))!, selected = group.options.find(option => option.id === profile.choices[group.id]) || group.options[0];
    if (group.id === 'engine') return sound;
    if (sound === 'start-go') return selected.resource.replace('-tick', '-go');
    return selected.resource;
}
export const soundLevels: Record<Sound, number> = {
    'engine-idle': 1, 'engine-cruise': 1, 'engine-fast': 1, 'engine-top': 1, tyres: .16, gunshot: .22, 'sniper-bolt': .40, shotgun: .25,
    'grenade-launch': .24, 'grenade-blast': .22, 'vehicle-blast': .28, 'ammo-pickup': .25, 'repair-pickup': .21, nitro: .19, impact: .19, award: .22, cue: .22, 'start-tick': .29, 'start-go': .31, victory: .23, purchase: .24,
};
export function soundLevel(sound: Sound, profile: AudioProfile): number {
    const group = soundGroup(sound); if (profile.choices[group] === 'off') return 0;
    return profile.master * (group === 'engine' ? profile.engine * .78 : profile.effects * soundLevels[sound] * .85);
}

export type MusicId = 'racing-game-menu' | 'hot-roadway' | 'as-fast-as-you-can' | 'chase' | 'pure-raceway';
export const menuMusicId: MusicId = 'racing-game-menu';
export const raceMusicIds: readonly MusicId[] = ['hot-roadway', 'as-fast-as-you-can', 'chase', 'pure-raceway'];
export function musicLevel(profile: AudioProfile): number { return profile.master * profile.music * .55; }
