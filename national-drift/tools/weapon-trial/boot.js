(() => {
    'use strict';
    const status = window.DriftWeaponTrial;
    function banner(error) {
        if (!document.body) { document.addEventListener('DOMContentLoaded', () => banner(error), { once: true }); return; }
        let panel = document.getElementById('weapon-trial-banner');
        if (!panel) {
            const style = document.createElement('style');
            style.textContent = '#weapon-trial-banner{position:fixed;z-index:15000;top:5px;left:50%;transform:translateX(-50%);padding:4px 10px;background:#092537ed;border:1px solid #67bacd;color:#e4f7fc;font:12px/18px system-ui,sans-serif;max-width:calc(100vw - 24px);text-align:center}#weapon-trial-banner a{color:#9ad7f5;margin-left:10px}@media(max-height:450px){#weapon-trial-banner{top:2px;padding:1px 7px;font-size:10px}}';
            document.head.append(style);panel=document.createElement('div');panel.id='weapon-trial-banner';panel.setAttribute('role','status');document.body.append(panel);
        }
        panel.replaceChildren();
        const text=document.createElement('span');text.textContent=error||'武器测试版 · 13款已拥有 · 独立存档';panel.append(text);
        if(!error){const link=document.createElement('a');link.textContent='正式版';link.href='./';link.target='_blank';link.rel='noopener';panel.append(link);}
    }
    if (!status?.isolationReady) { banner(status?.error || '测试存档隔离未启动，请允许浏览器存储后重试。'); return; }
    const timer=setInterval(()=>{
        const app=window.cc?.director?.getScene()?.getChildByName('Race Controller')?.getComponent('RacePrototype');
        if(!app?.front?.active||!app.progression.available)return;
        const ids=app.homeState().equipment?.items;
        status.ready=true;clearInterval(timer);banner();
    },100);
})();
