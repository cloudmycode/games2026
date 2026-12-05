import { EventTarget, sys } from 'cc';
import { StorageManager } from './storageManager';

export const languagePreferences = ['auto', 'zh', 'en'] as const;
export type LanguagePreference = typeof languagePreferences[number];
type Language = Exclude<LanguagePreference, 'auto'>;

const messages = {
    gameTitle: { zh: '地牢射手', en: 'Dungeon Archer' },
    startGame: { zh: '开始游戏', en: 'Start Game' },
    darkCastle: { zh: '幽暗城堡', en: 'The Dark Castle' },
    bestFloor: { zh: '最高第{count}层', en: 'Best: Floor {count}' },
    loadingGame: { zh: '正在加载', en: 'Loading' },
    enteringFloor: { zh: '正在进入关卡', en: 'Entering the next floor' },
    loadFloorFailed: { zh: '关卡加载失败，请重试', en: 'Could not load the floor. Please try again.' },
    highestFloor: { zh: '{count}层', en: 'Floor {count}' },
    currentFloor: { zh: '第{count}层', en: 'Floor {count}' },
    moveTutorial: { zh: '滑动摇杆控制角色移动', en: 'Drag the joystick to move' },
    settings: { zh: '游戏设置', en: 'Settings' },
    vibration: { zh: '震动', en: 'Vibration' },
    musicAndSound: { zh: '音乐与音效', en: 'Music & Sound' },
    debugInfo: { zh: '调试信息', en: 'Debug Info' },
    language: { zh: '语言', en: 'Language' },
    automaticLanguage: { zh: '自动', en: 'Auto' },
    on: { zh: '开', en: 'On' },
    off: { zh: '关', en: 'Off' },
    paused: { zh: '游戏暂停', en: 'Paused' },
    powersAcquired: { zh: '已获得的超能力', en: 'Powers Acquired' },
    noPowers: { zh: '本局还没有获得超能力', en: 'No powers acquired this run' },
    soundOn: { zh: '声音开启', en: 'Sound On' },
    soundOff: { zh: '声音关闭', en: 'Sound Off' },
    home: { zh: '回主界面', en: 'Home' },
    resume: { zh: '继续战斗', en: 'Resume' },
    returnHome: { zh: '返回主界面？', en: 'Return to the main menu?' },
    leaveBattle: { zh: '返回后将退出本次战斗', en: 'Returning will end this battle.' },
    cancel: { zh: '取消', en: 'Cancel' },
    confirmReturn: { zh: '确认返回', en: 'Return Home' },
    floorReached: { zh: '到达层数', en: 'Floor Reached' },
    skipRevive: { zh: '跳过复活', en: 'Skip Revive' },
    revive: { zh: '复活', en: 'Revive' },
    reviveWithAd: { zh: '看广告复活', en: 'Watch Ad to Revive' },
    reviveAdUnavailable: { zh: '广告暂不可用，请重试或跳过', en: 'Ad unavailable. Try again or skip.' },
    reviveAdIncomplete: { zh: '完整观看广告后即可复活', en: 'Finish the ad to revive.' },
    adPrivacy: { zh: '广告隐私选项', en: 'Ad Privacy Options' },
    privacyPolicy: { zh: '隐私政策', en: 'Privacy Policy' },
    continueRun: { zh: '继续挑战', en: 'Continue the Run' },
    victory: { zh: '挑战成功', en: 'Victory' },
    defeat: { zh: '挑战失败', en: 'Defeat' },
    tryAgain: { zh: '再次挑战', en: 'Try Again' },
    choosePower: { zh: '选择超能力', en: 'Choose a Power' },
    rerollPowers: { zh: '刷新选项', en: 'Reroll' },
    skipPower: { zh: '放弃', en: 'Skip' },
    gainGold: { zh: '获得 {count}', en: 'Get {count}' },
    powerShop: { zh: '超能力商店', en: 'Power Shop' },
    refreshShop: { zh: '刷新商品', en: 'Refresh' },
    allPowersUnlocked: { zh: '所有技能均已解锁', en: 'All powers unlocked' },
    debugMenu: { zh: '调试界面', en: 'Debug Menu' },
    selectFloor: { zh: '选择层级', en: 'Select Floor' },
    selectPowers: { zh: '选择玩家技能', en: 'Select Powers' },
    clearPlayerData: { zh: '清除玩家缓存', en: 'Clear Save' },
    setFrameRate: { zh: '设置为{count}帧', en: 'Set {count} FPS' },
    clearPowers: { zh: '清除玩家所有技能', en: 'Clear All Powers' },
    unlockPowers: { zh: '拥有玩家所有技能', en: 'Unlock All Powers' },
    playerDataCleared: { zh: '游戏缓存已清除，请完全关闭游戏并重新打开！', en: 'Save cleared. Close and reopen the game.' },
    frameRateChanged: { zh: '游戏已经切换为{count}帧', en: 'Frame rate set to {count} FPS' },
};

export type MessageKey = keyof typeof messages;
export const LANGUAGE_CHANGED = 'language-changed';
export const languageEvents = new EventTarget();

const preferenceKey = 'languagePreference';
let languagePreference: LanguagePreference = 'auto';
let language: Language = 'en';

export function isLanguagePreference(value: unknown): value is LanguagePreference {
    return languagePreferences.some(preference => preference === value);
}

function browserLanguage(): Language {
    const locales = typeof navigator === 'undefined'
        ? [sys.languageCode]
        : [...(navigator.languages ?? []), navigator.language];

    for (const locale of locales) {
        const primaryLanguage = locale?.toLowerCase().split(/[-_]/)[0];
        if (primaryLanguage === 'zh' || primaryLanguage === 'en') {
            return primaryLanguage;
        }
    }

    return 'en';
}

function applyLanguage() {
    language = languagePreference === 'auto' ? browserLanguage() : languagePreference;

    if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = language === 'zh' ? 'zh-Hans' : 'en';
        const title = text('gameTitle');
        document.title = title;
        const heading = document.getElementById('game-title');
        if (heading) {
            heading.textContent = title;
        }
        document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', title);
    }

    languageEvents.emit(LANGUAGE_CHANGED);
}

export function initializeLanguage() {
    const saved = StorageManager.instance.getGlobalData(preferenceKey);
    languagePreference = isLanguagePreference(saved) ? saved : 'auto';
    applyLanguage();
}

export function getLanguage(): Language {
    return language;
}

export function getLanguagePreference(): LanguagePreference {
    return languagePreference;
}

export function setLanguagePreference(preference: LanguagePreference) {
    if (languagePreference === preference) {
        return;
    }

    languagePreference = preference;
    StorageManager.instance.setGlobalData(preferenceKey, preference);
    applyLanguage();
}

export function text(key: MessageKey, count?: number): string {
    const message = messages[key][language];
    return count === undefined ? message : message.replace('{count}', String(count));
}

export function skillText(skill: { name: string; desc: string; nameEn?: string; descEn?: string }) {
    if (language === 'en') {
        return { name: skill.nameEn || skill.name, desc: skill.descEn || skill.desc };
    }

    return { name: skill.name, desc: skill.desc };
}
