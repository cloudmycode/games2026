const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function nativeService(isNative) {
    const listeners = new Map();
    const timers = new Set();
    const requests = [];
    const bridge = {
        addNativeEventListener: (event, handler) => listeners.set(event, handler),
        removeAllListenersForEvent: event => listeners.delete(event),
        dispatchEventToNative: (event, id) => requests.push({ event, id }),
    };
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync('assets/scripts/NativeServices.ts', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    vm.runInNewContext(code, {
        exports, Date, Promise,
        require: () => ({ sys: { isNative }, native: { jsbBridgeWrapper: bridge } }),
        setTimeout: handler => { timers.add(handler); return handler; },
        clearTimeout: handler => timers.delete(handler),
    });
    return { ...exports, listeners, timers, requests };
}

async function main() {
    const browser = nativeService(false);
    assert.equal(await browser.requestNativeService('reward'), 'unavailable');
    assert.equal(browser.requests.length, 0, 'A browser cannot silently substitute a simulated AdMob ad');

    const service = nativeService(true);
    let result;
    const pending = service.requestNativeService('reward').then(value => { result = value; });
    const handler = service.listeners.get(`TideDock.result.${service.requests[0].id}`);
    handler('shown');
    await Promise.resolve();
    assert.equal(result, undefined, 'Showing the video does not earn the reward');
    assert.equal(service.timers.size, 0, 'A playing video cannot be interrupted by the load timeout');
    handler('rewarded');
    handler('closed');
    await pending;
    assert.equal(result, 'rewarded');
    assert.equal(service.listeners.size, 0, 'A reward callback is consumed once');

    const cancelled = service.requestNativeService('reward');
    service.listeners.get(`TideDock.result.${service.requests[1].id}`)('closed');
    assert.equal(await cancelled, 'closed', 'Closing early cannot grant a reward');

    const unavailable = service.requestNativeService('reward');
    [...service.timers][0]();
    assert.equal(await unavailable, 'unavailable');
    assert.equal(service.listeners.size, 0, 'A failed load releases the pending request');

    const review = service.requestNativeService('review');
    assert.equal(service.requests[3].event, 'TideDock.review');
    service.listeners.get(`TideDock.result.${service.requests[3].id}`)('done');
    assert.equal(await review, 'done');
    console.log('Native reward completion, early close, duplicate callback, load timeout and review request passed.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
