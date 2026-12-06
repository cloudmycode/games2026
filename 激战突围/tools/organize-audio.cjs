// Rebuild the audition/replacement pack without changing the game's clips.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const ts = require(process.env.TYPESCRIPT_PATH || 'E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
const ffmpeg = process.env.FFMPEG_PATH || 'E:/Develop/Game/Tools/font-env/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';
const root = path.resolve(__dirname, '..'), out = path.join(root, 'audio-review');
const descriptions = {
    homeBgm: ['音乐', '主页背景音乐', '优先检查循环接缝、与战斗音乐的音量一致性'],
    lvBgm: ['音乐', '战斗背景音乐', '优先检查循环接缝，避免掩盖枪声与关键反馈'],
    BtnClick: ['界面', '按钮点击', '缩短起音，统一所有按钮的反馈音量'],
    Win: ['结算', '胜利', '突出成功反馈，控制尾音长度'], Lose: ['结算', '失败', '控制响度与尾音，避免突兀'],
    lvupProp: ['界面', '主页属性升级', '与按钮点击声区分，保留清晰升级反馈'],
    addRole: ['战斗', '获得队员', '多人连续增加时避免叠加过响'], boom: ['战斗', '火箭 / 地雷爆炸', '检查低频与重复触发叠加的峰值'],
    Drone: ['武器', '无人机', '检查高频与持续重复播放的疲劳感'], Hammer: ['战斗', '锤子机关', '增强击打辨识度，控制低频峰值'],
    FireGun: ['武器', '火焰枪', '检查持续射击时的重复接缝'], MachineGun: ['武器', '机枪', '优先检查密集重复时的响度与刺耳频段'],
    Pistol: ['武器', '手枪', '作为基础枪声，统一起音与响度'], Shotgun: ['武器', '霰弹枪', '与手枪和机枪拉开音色差异'],
    ShouLiu: ['武器', '手榴弹', '核对与爆炸声的职责和重复触发'],
    enterGame: ['待核对', '进入游戏（当前调用已注释）', '决定是否恢复使用'], loding: ['待核对', '加载（原文件拼写）', '未发现有效调用，保留原名以便替换'],
    FortBarbette: ['待核对', '炮台候选音效', '未发现有效调用，先核对设计用途'], lvup: ['待核对', '升级候选音效', '未发现有效调用，先与 lvupProp 对比'],
    result: ['待核对', '结算候选音效', '未发现有效调用，先与 Win / Lose 对比'],
};
const files = [];
function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f); else files.push(f); } }
walk(path.join(root, 'assets'));
const refs = new Map();
const enumFile = path.join(root, 'assets/Init/SystemAudio/AudioEnum.ts');
const enumAST = ts.createSourceFile(enumFile, fs.readFileSync(enumFile, 'utf8'), ts.ScriptTarget.Latest, true);
const names = {};
function enumVisit(n) { if (ts.isEnumMember(n) && n.initializer && ts.isStringLiteral(n.initializer)) names[n.name.getText(enumAST)] = n.initializer.text; ts.forEachChild(n, enumVisit); }
enumVisit(enumAST);
for (const file of files.filter(f => f.endsWith('.ts') && f !== enumFile)) {
    const ast = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    function visit(n) {
        if (ts.isCallExpression(n) && /AudioSystem\.(playEffect\w*|playBGM)$/.test(n.expression.getText(ast))) {
            const arg = n.arguments[0]; if (arg) {
                const text = arg.getText(ast), key = names[text.replace(/^AudioEnum\./, '')] || (ts.isStringLiteral(arg) ? arg.text : null);
                if (key) { if (!refs.has(key)) refs.set(key, []); refs.get(key).push({ file: path.relative(root, file).replaceAll('\\', '/'), line: ast.getLineAndCharacterOfPosition(n.getStart(ast)).line + 1, method: n.expression.getText(ast) }); }
            }
        }
        ts.forEachChild(n, visit);
    } visit(ast);
}
fs.mkdirSync(path.join(out, 'clips'), { recursive: true });
const clips = files.filter(f => /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f)).map(file => {
    const filename = path.basename(file), name = path.parse(file).name, data = fs.readFileSync(file);
    const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 2e6 });
    if (probe.error || probe.status !== 0) throw new Error('Audio analysis failed: ' + filename + '\n' + probe.stderr);
    const log = probe.stderr, dur = log.match(/Duration:\s*(\d+):(\d+):([\d.]+)/), format = log.match(/Audio: ([^,]+), (\d+) Hz, ([^,]+),/);
    const meta = JSON.parse(fs.readFileSync(file + '.meta', 'utf8'));
    const directReferences = [];
    for (const serialized of files.filter(f => /\.(prefab|scene|anim)$/.test(f))) {
        if (fs.readFileSync(serialized, 'utf8').includes(meta.uuid)) directReferences.push(path.relative(root, serialized).replaceAll('\\', '/'));
    }
    fs.copyFileSync(file, path.join(out, 'clips', filename));
    fs.copyFileSync(file + '.meta', path.join(out, 'clips', filename + '.meta'));
    const desc = descriptions[name] || ['待核对', name, '核对用途'];
    return { filename, category: desc[0], purpose: desc[1], recommendation: desc[2], bytes: data.length, duration: dur ? +(Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3])).toFixed(3) : null,
        codec: format?.[1], sampleRate: Number(format?.[2]), channels: format?.[3], meanDb: Number(log.match(/mean_volume:\s*([\-\d.]+)/)?.[1]), peakDb: Number(log.match(/max_volume:\s*([\-\d.]+)/)?.[1]),
        sha256: crypto.createHash('sha256').update(data).digest('hex'), uuid: meta.uuid, source: path.relative(root, file).replaceAll('\\', '/'), calls: refs.get(name) || [], directReferences,
        status: refs.get(name)?.length || directReferences.length ? '已接入' : '未发现有效调用' };
}).sort((a, b) => a.category.localeCompare(b.category, 'zh') || a.filename.localeCompare(b.filename));
for (const clip of clips) clip.duplicates = clips.filter(c => c.filename !== clip.filename && c.sha256 === clip.sha256).map(c => c.filename);
const manifest = { generatedAt: new Date().toISOString(), count: clips.length, totalBytes: clips.reduce((n, c) => n + c.bytes, 0), missingEnumFiles: Object.values(names).filter(name => !clips.some(c => path.parse(c.filename).name === name)), clips };
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
const cols = ['filename', 'category', 'purpose', 'status', 'duration', 'sampleRate', 'channels', 'meanDb', 'peakDb', 'bytes', 'duplicates', 'source', 'recommendation'];
const csv = [cols, ...clips.map(c => cols.map(k => Array.isArray(c[k]) ? c[k].join('; ') : c[k]))].map(row => row.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
fs.writeFileSync(path.join(out, '音效清单.csv'), '\ufeff' + csv);
const html = fs.readFileSync(path.join(__dirname, 'web/audio-review.html'), 'utf8').replace('/*__MANIFEST__*/', JSON.stringify(manifest).replaceAll('<', '\\u003c'));
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'README.txt'), `火力突围音效整理包\n共 ${clips.length} 个原始音频，文件未做归一化、裁剪或替换。\n\n打开 index.html 可分类搜索、试听、调节试听音量、循环播放及下载单个文件。\nmanifest.json 包含 UUID、SHA256、有效代码调用位置和直接场景引用；音效清单.csv 可用 Excel 打开。\nmeanDb / peakDb 为 FFmpeg volumedetect 测得的平均音量与峰值（dBFS），不是 LUFS；跨音色不可仅凭峰值判断主观响度。\n\n替换流程：\n1. 先试听并按武器、音乐、界面分别调整；原始素材保留在 clips。\n2. 将成品保留相同文件名、扩展名和大小写，替换项目 assets/AudioAssets 中对应的音频。\n3. 保留项目原来的 .meta 文件以维持 UUID，勿用新 UUID 覆盖。\n4. 回 Cocos 刷新资源、重新构建并运行 node tools/prepare-web.cjs；重新发布后在密集战斗场景验证叠加响度。\n\n待核对：AudioEnum.Sandan 没有对应文件，目前未发现有效调用。未发现调用不代表可直接删除，包含历史/候选素材。\n代码优化线索：AudioSystem.playEffectLimit 每次请求均写入时间戳，连续高频请求可能持续被抑制；后续优化应只在实际允许播放时更新时间戳。\n同一循环 AudioSource 会互相替换，音乐与音效目前共用一个开关。此次仅整理素材，未改变听感。\n`);
console.log(JSON.stringify({ count: manifest.count, bytes: manifest.totalBytes, missing: manifest.missingEnumFiles, unused: clips.filter(c => c.status !== '已接入').map(c => c.filename), duplicates: clips.filter(c => c.duplicates.length).map(c => [c.filename, c.duplicates]) }));
