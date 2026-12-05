import { DEBUG } from 'cc/env';

export const allLevelsUnlocked = DEBUG && typeof window !== 'undefined'
    && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    && new URLSearchParams(window.location.search).get('unlock') === '1';
