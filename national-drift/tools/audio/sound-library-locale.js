(() => {
    const chinese = /^zh(?:[-_]|$)/i.test(navigator.language || 'en');
    document.documentElement.lang = chinese ? 'zh-CN' : 'en';
    document.title = chinese ? '极速漂移 · 音效库' : 'VELOCITY DRIFT · Sounds';
    if (chinese) return;
    const copy = {
        purchase: ['Purchases / Upgrades', 'A quiet sound after coins are successfully spent. Free actions and failed purchases are silent.', ['009 Spend Money · Original', '009 Spend Money · Quieter'], ['The selected 0.59-second preview, with its full rhythm and restrained in-game volume.', 'The same selected sound at a lower volume.']],
        engine: ['Engine', 'Recorded engine layers follow the accelerator and speed, with quiet idle after finishing.', ['B · Warm & Quiet', 'B · Clear & Light'], ['Restored B recording with a steady 0.15-second loop at top speed.', 'The same recording with more exhaust detail and a steady top-speed loop.']],
        start: ['Starting Lights', 'Three low beeps with the red lights, then a higher tone as the lights turn green.', ['F1 Start · Selected', 'Classic Racing'], ['The selected F1 preview, split into red-light and green-light cues at one-second intervals.', 'Three 660 Hz beeps, then a 990 Hz start tone.']],
        tyres: ['Braking / Drift', 'Tyre noise responds to braking and speed, then fades on release.', ['Soft Rubber', 'Clear Track'], ['Recorded tyre friction, softened and looped.', 'Another recorded tyre texture with more detail.']],
        gunshot: ['Rifle', 'A short sound for every actual shot, with trimmed tails.', ['AK · Short', 'M12 · Deep'], ['AK47 recording, trimmed and softened.', 'Recorded Beretta M12 shots form a burst during automatic fire.']],
        shotgun: ['Shotgun', 'A deep single shot at a restrained volume.', ['XTR · Deep', 'Range · Clean'], ['Recorded Winchester Magnum XTR.', 'Recorded clay-target shotgun with shortened echo.']],
        'grenade-launch': ['Grenade Launch', 'Launch and explosion trigger separately.', ['M203 · Short', 'Launcher · Deep'], ['Public military training MP3 preview, converted and softened.', 'Recorded training-range launch with a short propulsion sound.']],
        'ammo-pickup': ['Ammo Pickup', 'A short reload clack on a successful refill.', ['Reload · Clack', 'Reload · Softer'], ['CC0 assault-rifle reload recording by qubodup, cut to a short mechanical action.', 'The same recorded reload at a lower level.']],
        'repair-pickup': ['Repair Pickup', 'A short rising upgrade cue on a successful repair.', ['Upgrade · Clear', 'Upgrade · Softer'], ['Three quiet ascending notes designed for repair feedback.', 'The same upgrade cue at a lower level.']],
        'vehicle-blast': ['Vehicle Explosion', 'Your car and nearby opponents. Distant wrecks are quieter.', ['Short-tail Blast · Selected', 'Short-tail Blast · Softer'], ['User-selected public Aigei preview, material 62319622; commercial permission not established.', 'The same selected blast at a lower level.']],
        'grenade-blast': ['Grenade Explosion', 'Distant blasts are quieter; tails do not stack excessively.', ['M67 · Compact', 'Blast · Low'], ['Recorded M67 explosion from public military footage, trimmed and quietened.', 'Recorded bird-scarer cannon as an alternative explosion texture.']],
        nitro: ['Nitro', 'A quiet cue on activation, without a continuous harsh hiss.', ['Soft Jet', 'Air Jet'], ['Designed sound with softer treble and a shorter tail.', 'More air texture with a limited peak.']],
        impact: ['Impact / Damage', 'Short feedback with limited repetition during collisions.', ['Soft Impact', 'Metal Tap'], ['Dull, short and softened.', 'Designed metallic body-impact texture.']],
        victory: ['Victory Fanfare', 'A complete brass phrase and fireworks when a top-three trophy is shown.', ['Brass · Full', 'Brass · Warm'], ['Complete victory cadence composed by the author using MuseScore brass sounds.', 'The same full phrase with softer treble.']],
        award: ['Finish / Coins', 'A quiet finish cue for positions outside the top three.', ['Soft Reward', 'Clear Reward'], ['A lighter, shorter reward cue.', 'The original designed melody at a restrained volume.']],
        cue: ['Supplies / Controls', 'A quiet wrench or ammunition pickup cue, separate from the start tones.', ['Soft Cue', 'Clear Cue'], ['Short and rounded.', 'A little brighter, still quiet.']],
    };
    for (const group of window.NationalDriftAudioCatalog.soundGroups) {
        const values = copy[group.id]; group.name = values[0]; group.detail = values[1];
        group.options.forEach((option, i) => { option.name = values[2][i]; option.detail = values[3][i]; if (option.license === '项目设计音效') option.license = 'Project-designed sound'; if (option.license === '试听预览 · 商用授权待核实') option.license = 'Audition preview · commercial license unverified'; if (option.license === '版权试听 · 商用授权待取得') option.license = 'Copyrighted preview · commercial license not obtained'; });
    }
    const terms = {
        '菜单固定播放D曲，比赛从其余四首中随机轮换。背景音乐可以单独调低或关闭，倒计时和胜利号角响起时音乐会自动降低。': 'D is the fixed menu theme. The other four tracks shuffle across races. Music has a separate volume control and lowers automatically for starting cues and the victory fanfare.',
        '背景乐试听': 'Music Preview', '音效库': 'Sound Library', '返回游戏': 'Back to Game', '总音量 ': 'Master ', '背景音乐 ': 'Music ', '引擎音量 ': 'Engine ', '其他音效 ': 'Effects ',
        '先用较低音量试听，再选择喜欢的声音。点击“应用到本机游戏”后，返回同一浏览器的比赛即可生效。引擎已恢复之前的 B 实录音色；极速使用更短的稳定循环，避免持续拉高、回落。': 'Preview at a low volume, choose your sounds, then apply them to this browser. The restored B engine uses a short, steady loop at top speed.',
        '本地页面可以试听；应用到游戏请使用': 'This local page supports previews. To apply settings, use the ', '网页版音效库': 'online sound library', '。': '.',
        '应用到本机游戏': 'Apply to This Browser', '恢复推荐设置': 'Recommended Settings', '已加载当前设置': 'Current settings loaded',
        '每次仅播放一段，关闭页面或切换标签会停止试听。武器与轮胎素材已缩短尾音、削弱尖锐高频并限制峰值；枪声和刹车使用真实录音，号角采用原作者创作的铜管胜利乐句，发车采用选定的F1音源，其他反馈按各自来源注明。每组都可单独关闭。设置只保存在本机，不影响金币、车辆和比赛记录。': 'One preview plays at a time and stops when this page is hidden. Guns and tyres use edited recordings; the fanfare is an authored brass composition. The starting cue uses the selected F1 preview; other sources are credited individually. Each category can be disabled. Settings stay in this browser and do not change your progress.',
        '选择一段音效试听': 'Choose a Sound to Preview', '有未应用的设置': 'Unapplied changes', '已关闭': 'Off', '暂停': 'Pause', '试听': 'Preview',
        '正在加载…': 'Loading…', '请点播放器中的播放按钮重试': 'Press Play in the player to retry', '请在播放器中重试': 'Retry in the player',
        '来源与授权': 'Source & License', '关闭此类声音': 'Disable This Category', '全部': 'All', '驾驶': 'Driving', '发车': 'Start', '武器': 'Weapons', '反馈': 'Feedback',
        '已应用，返回游戏继续驾驶即可': 'Applied. Return to the game to continue.', '保存失败，游戏设置未改变': 'Save failed. Game settings are unchanged.',
        '已暂停': 'Paused', '正在播放': 'Playing', '播放结束': 'Finished', '录音加载失败，请刷新页面': 'Audio failed to load. Please refresh.',
    };
    function translate() {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node; (node = walker.nextNode());) {
            if (/^(SCRIPT|STYLE)$/.test(node.parentElement.tagName)) continue;
            const value = terms[node.nodeValue]; if (value) node.nodeValue = value;
        }
    }
    translate();
    new MutationObserver(translate).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
