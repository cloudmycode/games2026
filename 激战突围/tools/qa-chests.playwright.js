async (page) => {
    const browser = await page.context().browser().browserType().launch({ headless: true, channel: 'chrome' });
    try {
        const results = [];
        for (const test of [{ width: 390, height: 640, locale: 'zh-CN' }, { width: 320, height: 568, locale: 'en-US' }]) {
            const context = await browser.newContext({ viewport: { width: test.width, height: test.height }, locale: test.locale, hasTouch: true, isMobile: true });
            const p = await context.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.stack));
            await p.goto('http://localhost:8097/web-release/');
            await p.waitForFunction(() => window.gameReadyAt);
            await p.waitForTimeout(350);
            await p.evaluate(async () => {
                const { UISystem } = await System.import('chunks:///_virtual/UISystem.ts');
                const { EventTypes } = await System.import('chunks:///_virtual/EventTypes.ts');
                const { StorageSystem } = await System.import('chunks:///_virtual/StorageSystem.ts');
                window.chestQA = { UISystem, StorageSystem };
                for (const ui of ['PrivacyUI', 'SignUI', 'HomeUI']) UISystem.hideUI(ui);
                await new Promise(resolve => UISystem.showUI('FinishAwardBoxUI', () => {}, resolve));
                const c = cc.director.getScene().getChildByName('Canvas').getChildByName('UILayer').getChildByName('FinishAwardBoxUI').children[0].getComponent('FinishAwardBoxUI');
                window.chestQA.c = c;
                // Isolated QA stub: validate the successful video reward path
                // without requesting an advertisement or changing a real save.
                const emit = c.emit;
                c.emit = function (type, a, b) { if (type === EventTypes.SDKEvents.ShowVideo) (typeof a === 'function' ? a : a.success)(); else emit.call(this, type, a, b); };
            });
            const snapshot = async () => p.evaluate(() => {
                const c = window.chestQA.c;
                return {
                    keys: c._keyNum, awardsLeft: c._curAwards.length, gold: window.chestQA.StorageSystem.getData().userAssets.asset,
                    items: c.boxes.map(n => { const t = n.getComponent('cc.UITransform'); return { name: n.name, x: n.position.x, y: n.position.y, sx: n.scale.x, sy: n.scale.y, width: t.width, height: t.height, open: n.getChildByName('open').active, video: n.getChildByName('video').active }; }),
                    decorationIsLayoutItem: !!c.boxLayer.getChildByName('__localeImage').getComponent('cc.UITransform')
                };
            });
            const point = async index => p.evaluate(index => {
                const canvas = cc.director.getScene().getChildByName('Canvas'), node = window.chestQA.c.boxes[index];
                const pos = canvas.getChildByName('CameraUI').getComponent('cc.Camera').worldToScreen(node.worldPosition);
                const el = document.querySelector('canvas'), r = el.getBoundingClientRect();
                return { x: r.x + pos.x / el.width * r.width, y: r.y + (1 - pos.y / el.height) * r.height };
            }, index);
            const before = await snapshot();
            if (before.items.length !== 9 || before.decorationIsLayoutItem) throw Error('Decoration entered chest grid');
            for (let i = 0; i < 9; i++) {
                const at = await point(i);
                if (i === 0) {
                    const cdp = await context.newCDPSession(p);
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
                    await p.waitForTimeout(180);
                    if ((await snapshot()).items.some(n => n.sx !== 1 || n.sy !== 1)) throw Error('Chest grows while pressed');
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
                } else await p.touchscreen.tap(at.x, at.y);
                await p.waitForFunction(() => !cc.director.getScene().getChildByName('Canvas').getChildByName('UILayer').getChildByName('PlayerAssetsUI').children[0].getComponent('PlayerAssetsUI').animCmp.mask.active, undefined, { timeout: 4000 });
                const state = await snapshot();
                if (state.items.filter(n => n.open).length !== i + 1 || state.keys !== Math.max(0, 2 - i) || state.awardsLeft !== 8 - i) throw Error('Reward/key state is inconsistent: ' + JSON.stringify({ i, state }));
                if (i === 2 && state.items.filter(n => !n.open).some(n => !n.video)) throw Error('Video slots did not update after keys ran out');
                if (state.items.some((n, j) => n.x !== before.items[j].x || n.y !== before.items[j].y || n.sx !== 1 || n.sy !== 1 || n.width !== before.items[j].width || n.height !== before.items[j].height)) throw Error('Opening changed grid geometry');
                const alreadyOpen = await point(i), gold = state.gold;
                await p.touchscreen.tap(alreadyOpen.x, alreadyOpen.y);
                await p.waitForTimeout(30);
                if ((await snapshot()).gold !== gold) throw Error('Opened chest awarded twice');
            }
            await p.screenshot({ path: 'E:/Develop/Game/Develop/激战突围/build/chests-fixed-' + test.locale + '.png' });
            await p.evaluate(async () => { window.chestQA.UISystem.hideUI('FinishAwardBoxUI'); await new Promise(ok => window.chestQA.UISystem.showUI('FinishAwardBoxUI', () => {}, ok)); });
            await p.waitForTimeout(50);
            const reopened = await snapshot();
            if (reopened.keys !== 3 || reopened.awardsLeft !== 9 || reopened.items.some(n => n.open || n.video || n.sx !== 1 || n.sy !== 1)) throw Error('Reopening did not reset all chest slots');
            if (errors.length) throw Error(errors.join('\n'));
            results.push({ locale: test.locale, viewport: [test.width, test.height], opened: 9, repeatTapAwards: 0, geometryStable: true, reopened: true, errors });
            await context.close();
        }
        return results;
    } finally { await browser.close(); }
}
