/* Install before any game code. All browser storage access stays in this trial's namespace. */
(() => {
    'use strict';
    const prefix = 'national-drift-weapon-trial-v1/';
    const status = window.DriftWeaponTrial = { version: 1, namespace: prefix, isolationReady: false, ready: false, error: '' };
    function scoped(area) {
        const get = area.getItem.bind(area), set = area.setItem.bind(area), remove = area.removeItem.bind(area), keyAt = area.key.bind(area);
        const keys = () => {
            const result = [];
            for (let i = 0; i < area.length; i++) { const key = keyAt(i); if (key?.startsWith(prefix)) result.push(key.slice(prefix.length)); }
            return result;
        };
        const methods = Object.assign(Object.create(null), {
            getItem: key => get(prefix + String(key)),
            setItem: (key, value) => set(prefix + String(key), String(value)),
            removeItem: key => remove(prefix + String(key)),
            clear: () => { for (const key of keys()) remove(prefix + key); },
            key: index => keys()[Number(index) >>> 0] ?? null,
        });
        return new Proxy(Object.create(Storage.prototype), {
            get(target, key, receiver) {
                if (key === 'length') return keys().length;
                if (Object.prototype.hasOwnProperty.call(methods, key)) return methods[key];
                if (Reflect.has(target, key) || typeof key === 'symbol') return Reflect.get(target, key, receiver);
                return methods.getItem(key) ?? undefined;
            },
            set(_target, key, value) { methods.setItem(key, value); return true; },
            deleteProperty(_target, key) { methods.removeItem(key); return true; },
            ownKeys: keys,
            has(target, key) { return key === 'length' || Reflect.has(target, key) || methods.getItem(key) !== null; },
            getOwnPropertyDescriptor(_target, key) {
                const value = typeof key === 'string' ? methods.getItem(key) : null;
                return value === null ? undefined : { value, writable: true, enumerable: true, configurable: true };
            },
            defineProperty(_target, key, descriptor) {
                if (!('value' in descriptor)) return false;
                methods.setItem(key, descriptor.value); return true;
            },
        });
    }
    try {
        const local = scoped(window.localStorage), session = scoped(window.sessionStorage);
        Object.defineProperty(window, 'localStorage', { configurable: true, get: () => local });
        Object.defineProperty(window, 'sessionStorage', { configurable: true, get: () => session });
        // Ignore changes from production tabs. Trial keys cannot match production audio keys.
        window.addEventListener('storage', event => {
            if (event.key === null || !event.key.startsWith(prefix)) event.stopImmediatePropagation();
        }, true);
        status.isolationReady = true;
    } catch (error) {
        status.error = '无法创建独立试玩存档，请允许浏览器存储后重试。';
        console.error('Weapon trial storage isolation failed', error);
    }
})();
