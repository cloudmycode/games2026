import { sys } from 'cc';

export type GameLanguage = 'zh' | 'en';

const languageKey = 'zuma.language';

function defaultLanguage(): GameLanguage {
    if (!sys.isBrowser || typeof navigator === 'undefined') return 'zh';

    const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const locale of preferences) {
        const language = locale.toLowerCase().split(/[-_]/, 1)[0];
        if (language === 'zh' || language === 'en') return language;
    }
    return 'en';
}

export function gameLanguage(): GameLanguage {
    const savedLanguage = sys.localStorage.getItem(languageKey);
    return savedLanguage === 'zh' || savedLanguage === 'en' ? savedLanguage : defaultLanguage();
}

export function setGameLanguage(language: GameLanguage): void {
    sys.localStorage.setItem(languageKey, language);
}

export function gameText(zh: string, en: string): string {
    return gameLanguage() === 'en' ? en : zh;
}
