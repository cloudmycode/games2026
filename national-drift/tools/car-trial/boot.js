/* Uses only the isolated storage installed by storage.js. Production rules and assets stay unchanged. */
(() => {
    'use strict';
    const status = window.DriftCarTrial;
    let applying = false, timer;
    function banner(error) {
        if (!document.body) { document.addEventListener('DOMContentLoaded', () => banner(error), { once: true }); return; }
        let panel = document.getElementById('car-trial-banner');
        if (!panel) {
            const style = document.createElement('style');
            style.textContent = '#car-trial-banner{position:fixed;z-index:15000;top:7px;left:50%;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;max-width:calc(100vw - 24px);padding:5px 10px;background:#092537ed;border:1px solid #67bacd;color:#e4f7fc;font:12px/18px system-ui,sans-serif;white-space:nowrap;border-radius:5px}#car-trial-banner a{color:#9ad7f5;text-decoration:underline}#car-trial-banner[data-error=true]{top:35%;white-space:normal;width:min(520px,90vw);padding:20px}#car-trial-banner button{padding:0 7px;min-height:20px;background:transparent;color:#e4f7fc;border:1px solid #5b899e;border-radius:3px;font:inherit;cursor:pointer}@media(max-height:450px){#car-trial-banner{top:4px;padding:2px 8px;font-size:10px;gap:8px}}';
            document.head.append(style); panel = document.createElement('div'); panel.id = 'car-trial-banner'; panel.setAttribute('role', 'status'); document.body.append(panel);
        }
        panel.replaceChildren(); panel.dataset.error = String(!!error);
        const label = document.createElement('span'); label.textContent = error || '14车全解锁 · 独立试玩'; panel.append(label);
        if (!error) {
            const toggle = document.createElement('button'); toggle.id = 'car-trial-shadow-toggle';
            toggle.textContent = '车型投影：' + (status.planarShadows ? '开' : '关'); toggle.setAttribute('aria-pressed', String(status.planarShadows));
            toggle.title = '切换真实车型轮廓的平面投影，对比效果';
            toggle.onclick = event => {
                event.preventDefault(); event.stopPropagation();
                status.setPlanarShadows(!status.planarShadows);
                banner();
            };
            panel.append(toggle);
            const link = document.createElement('a'); link.textContent = '正式版'; link.href = './'; link.target = '_blank'; link.rel = 'noopener'; panel.append(link);
        } else if (status?.isolationReady) {
            const reset = document.createElement('button'); reset.textContent = '重置试玩'; reset.onclick = () => { localStorage.clear(); sessionStorage.clear(); location.reload(); }; panel.append(reset);
        }
    }
    function initialize() {
        if (!status?.isolationReady) { clearInterval(timer); banner(status?.error || '试玩存档隔离未启动。'); return; }
        if (status.ready || applying) return;
        const app = window.cc?.director?.getScene()?.getChildByName('Race Controller')?.getComponent('RacePrototype');
        if (!app?.front?.active || !app?.hud) return;
        applying = true;
        try {
            const p = app.progression, ids = app.homeState().cars.map(car => car.id);
            if (ids.length !== 14 || !p.available) throw new Error('试玩车型或存档未就绪。');
            if (!ids.every(id => p.ownsCar(id))) {
                // Validated game APIs generate the disposable trial profile; no save schema is duplicated here.
                for (const track of ['harbor', 'quarry', ...Array(48).fill('mountain')]) {
                    if (!p.settle(p.nextRaceId(), 1, 80, track)) throw new Error('试玩初始化失败，请重置试玩后重试。');
                    while (p.pendingUnlock) if (!p.acknowledgeUnlock()) throw new Error('试玩存档写入失败。');
                }
                for (const id of ids) {
                    const result = p.purchaseCar(id, false);
                    if (result !== 'bought' && result !== 'owned') throw new Error('试玩车辆解锁失败：' + id);
                }
            }
            if (!ids.every(id => p.ownsCar(id))) throw new Error('试玩车辆未全部就绪。');
            window.installDriftPlanarPreview(app, status);
            p.suggestedTrack = () => 'harbor'; app.tutorial.dismiss();
            app.resultFlow.close(); app.results?.hide();
            app.applyVehicle(); app.previewCar = p.selectedCar; app.garageOpen = true; app.frontNextPage = 'garage';
            app.front.open('garage'); app.syncShowroom(); app.draw();
            status.cars = ids; status.ready = true; clearInterval(timer); banner();
        } catch (error) {
            clearInterval(timer); status.error = error.message || String(error); banner(status.error); console.error('Car trial initialization failed', error);
        }
    }
    window.addEventListener('national-drift:ready', initialize, { once: true });
    timer = setInterval(initialize, 100);
})();
