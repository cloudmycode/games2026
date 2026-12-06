/* Export the reviewed vehicle tier data as one offline HTML document. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript');
const root = path.resolve(__dirname, '../..');
const sourceFile = path.join(process.env.USERPROFILE, '.cursor/projects/e-Develop-Game-Develop-National-Drift/canvases/simple-racer-vehicle-tiers.canvas.tsx');
const ast = ts.createSourceFile(sourceFile, fs.readFileSync(sourceFile, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function literal(node) {
    if (ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return ts.isNumericLiteral(node) ? Number(node.text) : node.text;
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
    if (ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.map(p => {
        assert(ts.isPropertyAssignment(p)); return [p.name.text, literal(p.initializer)];
    }));
    throw new Error('Expected literal catalog data');
}
function readConstant(name) {
    for (const statement of ast.statements) if (ts.isVariableStatement(statement)) {
        const declaration = statement.declarationList.declarations.find(d => d.name.getText(ast) === name);
        if (declaration) return literal(declaration.initializer);
    }
    throw new Error('Missing catalog constant: ' + name);
}
const originals = readConstant('cars'), tiers = readConstant('tiers').reverse(), thumbnails = readConstant('thumbnails');
const catalog = require(path.join(root, 'temp/fourteen-cars-unit/VehicleCatalog.js'));
const imported = JSON.parse(fs.readFileSync(path.join(root, 'output/asset-audit/simple-racer/game-import-manifest.json'))).cars;
const cars = catalog.vehicleTiers.map((id,rank) => {
    const family=imported[id].source.replace(/^SR_Veh_/,'').replace(/_[^_]+$/,'');
    return {...originals.find(c=>c.family===family), tier:catalog.vehicles[id].grade, live:catalog.vehicles[id].name, price:catalog.vehicles[id].price, rank};
});
const families = JSON.parse(fs.readFileSync(path.join(root, 'output/asset-audit/simple-racer/family-catalog.json')));
assert.equal(cars.length, 14); assert.equal(new Set(cars.map(c => c.family)).size, 14);
assert.deepEqual(cars.map(c => c.family).sort(), families.filter(f=>f.wheelCounts.includes(4)).map(f => f.family).sort());
assert(families.every(f => f.variants === 10)); assert(cars.every(c => thumbnails[c.family]?.startsWith('data:image/png;base64,')));
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors = [['黑','#282c32'],['蓝','#3169be'],['绿','#3e8c53'],['浅蓝','#76b5d9'],['青柠','#b2cc38'],['橙','#e38a3c'],['紫','#8b60b1'],['红','#c24a48'],['白','#e9ecee'],['黄','#e7c247']];
const card = c => `<article class="car" data-grade="${c.tier}" data-wheels="${c.wheels}" data-live="${Boolean(c.live)}" data-search="${esc([c.name,c.family,c.live||'',c.shape,c.role,c.family==='RalleyCar'?'rally':''].join(' ').toLowerCase())}">
  <div class="model-image"><img src="${thumbnails[c.family]}" alt="${esc(c.name)}原模型预览" width="128" height="128"></div>
  <div class="car-copy"><div class="car-title"><h3>${esc(c.name)}</h3>${c.live?'<span class="live">已接入</span>':''}</div>
    <p class="source-name" lang="en">${esc(c.family)}</p>
    <p class="spec">${c.wheels} 轮载具<span>·</span>10 种配色${c.live?'<span>·</span>'+esc(c.live):''}</p>
    <p class="shape">${esc(c.shape)}</p><p class="role"><span>游戏获取</span>${c.rank?'累计前三 '+c.rank+' 场后开放购买 · '+c.price+' 金币':'初始拥有 · 免费'}</p><p class="role"><span>车型特点</span>${esc(c.role)}</p>
  </div></article>`;
const sections = tiers.map(t => {
    const list = cars.filter(c => c.tier === t.id);
    return `<section class="tier" id="tier-${t.id}" data-tier="${t.id}">
      <header class="tier-heading"><span class="grade">${t.id}</span><div><h2>${esc(t.label)}</h2><p><span class="tier-count" data-total="${list.length}">${list.length}</span> 种车型</p></div></header>
      <div class="models" data-count="${list.length}">${list.map(card).join('\n')}</div></section>`;
}).join('\n');
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light"><link rel="icon" href="data:,"><title>Simple Racer｜14 种四轮车型接入清单</title>
<style>
:root{color-scheme:dark;--bg:#0e131a;--surface:#151d27;--raised:#1c2734;--line:#293645;--text:#e9eff6;--muted:#a7b5c4;--subtle:#76889c;--accent:#86c3ff;--image:#515151}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:146px}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.65 system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif}button,input{font:inherit}button,a,input{-webkit-tap-highlight-color:transparent}button,a{touch-action:manipulation}a{color:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:4px}button{color:var(--text)}[hidden]{display:none!important}.wrap{width:min(1280px,100%);margin:auto;padding:0 36px}
.masthead{padding-top:44px;padding-bottom:30px;border-bottom:1px solid var(--line)}.eyebrow{margin:0 0 13px;font-size:11px;letter-spacing:.17em;color:var(--accent)}.title-line{display:flex;align-items:end;justify-content:space-between;gap:24px}.title-line h1{margin:0;font-size:34px;line-height:1.3;letter-spacing:.02em}.subtitle{margin:12px 0 0;max-width:760px;color:var(--muted)}.total{display:flex;align-items:baseline;gap:10px;white-space:nowrap}.total strong{font-size:42px;line-height:1;letter-spacing:-.04em}.total span{color:var(--muted)}.facts{display:flex;gap:28px;flex-wrap:wrap;margin-top:28px;color:var(--muted);font-size:13px}.facts strong{color:var(--text);font-weight:650;font-size:17px;margin-right:6px}.notice{padding:14px 18px;border-left:2px solid var(--accent);background:var(--surface);margin:24px 0;color:var(--muted);font-size:13px}.notice strong{color:var(--text)}
.toolbar{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:16px 0 12px}.tools{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.filters{display:flex;gap:6px;flex-wrap:wrap}.filters button,.print{border:1px solid var(--line);border-radius:6px;padding:7px 12px;background:var(--surface);white-space:nowrap}.filters button[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--bg);font-weight:650}.search-tools{display:flex;gap:8px;flex:1;justify-content:flex-end}.search{background:var(--surface);border:1px solid var(--line);border-radius:6px;color:var(--text);padding:7px 11px;min-width:100px;width:min(100%,310px)}.search::placeholder{color:var(--subtle)}.nav-line{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px}.tier-nav{display:flex;gap:6px;flex-wrap:wrap}.tier-nav a{color:var(--muted);text-decoration:none;font-size:12px;padding:2px 7px;border-radius:3px}.tier-nav a:hover{background:var(--raised);color:var(--text)}.result-count{margin:0;font-size:12px;color:var(--muted)}
.catalog{padding-bottom:12px}.tier{padding:28px 0;border-bottom:1px solid var(--line);display:grid;grid-template-columns:146px minmax(0,1fr);gap:24px;scroll-margin-top:146px}.tier-heading{display:flex;flex-direction:column;align-items:start;gap:6px}.grade{font-size:35px;line-height:1.2;font-weight:760;letter-spacing:-.05em}.tier:first-child .grade{color:var(--accent)}.tier-heading h2{font-size:15px;font-weight:600;margin:4px 0 0}.tier-heading p{font-size:12px;color:var(--subtle);margin:3px 0}.models{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.models[data-count="1"]{grid-template-columns:1fr}.car{display:flex;align-items:start;gap:16px;background:var(--surface);padding:18px;border:1px solid var(--line);border-radius:8px;min-width:0}.model-image{flex:0 0 112px;aspect-ratio:1;background:var(--image);border-radius:5px;overflow:hidden}.model-image img{width:100%;height:100%;object-fit:contain;display:block}.car-copy{min-width:0;flex:1}.car-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.car h3{font-size:16px;line-height:1.4;margin:0;font-weight:650}.source-name{font-size:11px;letter-spacing:.02em;margin:3px 0 6px;color:var(--subtle);overflow-wrap:anywhere}.spec{font-size:11px;color:var(--muted);margin:0 0 10px}.spec>span{padding:0 6px;color:var(--subtle)}.live{font-size:10px;border:1px solid var(--line);padding:0 5px;border-radius:3px;color:var(--accent);white-space:nowrap}.shape,.role{font-size:12px;line-height:1.75;margin:0}.role{color:var(--muted);margin-top:8px}.role>span{display:block;color:var(--subtle);font-size:10px;letter-spacing:.06em;margin-bottom:2px}.models[data-count="1"] .car{max-width:none;align-items:center;gap:24px;padding:22px}.models[data-count="1"] .model-image{flex-basis:140px}.models[data-count="1"] .car h3{font-size:20px}.models[data-count="1"] .shape,.models[data-count="1"] .role{font-size:13px}.models[data-count="1"] .car-copy{max-width:720px}.empty{padding:48px 0;text-align:center;color:var(--muted)}
footer{padding:30px 0 42px}footer h2{font-size:15px;margin:0 0 10px}footer p{max-width:1000px;font-size:12px;color:var(--muted);margin:7px 0}.swatches{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}.swatch{font-size:12px;color:var(--muted);display:inline-flex;align-items:center;gap:6px}.swatch i{display:inline-block;width:12px;height:12px;border-radius:50%;border:1px solid var(--subtle)}.source-note{color:var(--subtle);font-size:11px}noscript{display:block;margin-top:12px;color:var(--muted)}
@media(min-width:1160px){.models[data-count="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}.models[data-count="3"] .car{display:block}.models[data-count="3"] .model-image{width:112px;margin-bottom:16px}.models[data-count="3"] .car-copy{max-width:none}}
@media(max-width:1000px){.tier{grid-template-columns:110px minmax(0,1fr);gap:18px}.car{display:block}.model-image{width:112px;margin-bottom:14px}.models[data-count="1"] .car{display:flex}.models[data-count="1"] .model-image{margin:0}.title-line h1{font-size:29px}}
@media(max-width:650px){html{scroll-padding-top:185px}.wrap{padding:0 18px}.masthead{padding-top:28px;padding-bottom:24px}.title-line{align-items:start;gap:16px}.title-line h1{font-size:27px}.total{display:block}.total strong{font-size:36px}.total span{display:block;font-size:11px}.facts{gap:12px 22px;margin-top:22px}.facts strong{font-size:15px}.notice{padding:12px 14px;margin:20px 0}.toolbar{padding-top:12px}.tools{gap:10px}.search-tools{flex-basis:100%;justify-content:start}.search{flex:1;width:auto}.filters button,.print{padding:6px 10px;font-size:12px}.nav-line{gap:4px;align-items:start}.tier-nav{gap:0}.tier-nav a{padding:2px 6px}.result-count{font-size:11px;white-space:nowrap}.tier{display:block;padding:22px 0;scroll-margin-top:185px}.tier-heading{flex-direction:row;align-items:center;gap:16px;margin-bottom:14px}.grade{font-size:30px;min-width:60px}.tier-heading h2{margin:0}.tier-heading p{margin:0}.models,.models[data-count="3"]{grid-template-columns:1fr}.car,.models[data-count="1"] .car{display:flex;padding:14px;gap:13px;align-items:start}.model-image,.models[data-count="1"] .model-image{flex:0 0 90px;width:90px;margin:0}.car h3,.models[data-count="1"] .car h3{font-size:15px}.models[data-count="1"] .shape,.models[data-count="1"] .role{font-size:12px}.source-name{font-size:10px}.shape,.role{font-size:12px}.swatches{gap:10px 14px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@page{size:A4 portrait;margin:13mm}
@media print{:root{color-scheme:light;--bg:#fff;--surface:#fff;--raised:#eee;--line:#d3d8de;--text:#111;--muted:#444;--subtle:#666;--accent:#174e80}body{font-size:11px}.wrap{width:100%;padding:0}.masthead{padding-top:0;padding-bottom:16px}.title-line h1{font-size:26px}.total strong{font-size:30px}.toolbar{display:none}.notice{margin:14px 0;padding:10px 12px}.facts{margin-top:14px;gap:20px}.tier{display:block;padding:14px 0;break-inside:auto}.tier-heading{display:flex;flex-direction:row;align-items:center;gap:14px;margin-bottom:10px;break-after:avoid}.grade{font-size:24px;min-width:54px}.tier-heading h2{margin:0}.tier-heading p{margin:0}.models,.models[data-count="3"]{grid-template-columns:repeat(2,minmax(0,1fr))}.models[data-count="1"]{grid-template-columns:1fr}.car,.models[data-count="1"] .car{display:flex;padding:10px;gap:12px;break-inside:avoid}.model-image,.models[data-count="1"] .model-image{width:82px;flex-basis:82px;margin:0}.car h3,.models[data-count="1"] .car h3{font-size:14px}.shape,.role,.models[data-count="1"] .shape,.models[data-count="1"] .role{font-size:10px}.source-name,.spec{font-size:9px}.tier[hidden],.car[hidden]{display:flex!important}.tier[hidden]{display:block!important}.empty{display:none!important}footer{padding:18px 0 0}.swatches{margin:10px 0}.source-note{font-size:9px}}
@media print{.tier-count{font-size:0}.tier-count::after{content:attr(data-total);font-size:12px}}
</style></head><body>
<div class="wrap"><header class="masthead"><p class="eyebrow">NATIONAL DRIFT / SIMPLE RACER / VEHICLE INDEX</p>
<div class="title-line"><div><h1>四轮车型 · 成长顺序</h1><p class="subtitle">移除公路摩托与越野摩托，剩余车型按 C → B → A → S → SS → SSS 接入游戏。由卡丁车起步，逐步解锁方程式赛车。</p></div><div class="total"><strong>14</strong><span>种独立车型</span></div></div>
<div class="facts"><span><strong>14</strong>四轮载具</span><span><strong>6</strong>等级</span><span><strong>10</strong>原包配色 / 车型</span><span><strong>140</strong>原包配色资源</span><span><strong>14</strong>已接入游戏</span></div></header>
<aside class="notice"><strong>等级为本游戏的设计。</strong> 每次有效完赛进入前三，依次开放下一辆车的购买资格；解锁后使用金币购买。旧档已拥有的车辆与余额保留。车型各有特点，等级不等同于单项极速。</aside>
<div class="toolbar"><div class="tools"><div class="filters" role="group" aria-label="车型分类"><button type="button" data-filter="all" aria-pressed="true">全部 14</button>${tiers.map(t=>'<button type="button" data-filter="'+t.id+'" aria-pressed="false">'+t.id+' · '+cars.filter(c=>c.tier===t.id).length+'</button>').join('')}</div><div class="search-tools"><input class="search" type="search" aria-label="搜索车型" placeholder="搜索中文名、英文名或游戏名"><button type="button" class="print">打印 / 保存 PDF</button></div></div>
<div class="nav-line"><nav class="tier-nav" aria-label="跳转等级">${tiers.map(t=>'<a href="#tier-'+t.id+'">'+t.id+'</a>').join('')}</nav><p class="result-count" aria-live="polite">当前显示 14 种车型</p></div></div>
<noscript>车型图片与文字可直接查看；启用 JavaScript 后可使用分类筛选和搜索。</noscript>
<main class="catalog" aria-label="从低到高的车型等级">${sections}<p class="empty" hidden>没有匹配的车型，请清除搜索或切换分类。</p></main>
<footer><h2>统计口径与素材来源</h2><p>14 种四轮载具中包含翼式赛车、卡丁车与四轮摩托；公路摩托与越野摩托已排除。同款的颜色作为皮肤，不重复计算车型。图片统一使用素材原始红色预览，方便比较轮廓；游戏中使用各车型的默认配色。</p>
<div class="swatches" aria-label="每种车型共有十种配色">${colors.map(([name,color])=>'<span class="swatch"><i aria-hidden="true" style="background:'+color+'"></i>'+name+'</span>').join('')}</div>
<p>游戏顺序：${cars.map(c=>esc(c.live)).join(' → ')}。</p>
<p class="source-note">来源：本地 Simple Racer - Cartoon Assets v1.11.unitypackage，已解析的车辆模型、车型目录与 Unity 原始预览。整理日期：2026-11-14。图片与样式均内嵌，可离线打开。</p></footer></div>
<script>
(()=>{let filter='all';const search=document.querySelector('.search'),cards=[...document.querySelectorAll('.car')],sections=[...document.querySelectorAll('.tier')],buttons=[...document.querySelectorAll('[data-filter]')];
function apply(){const q=search.value.trim().normalize('NFKC').toLowerCase();let count=0;for(const c of cards){const category=filter==='all'||filter===c.dataset.grade;c.hidden=!(category&&(!q||c.dataset.search.normalize('NFKC').includes(q)));if(!c.hidden)count++;}for(const s of sections){const n=s.querySelectorAll('.car:not([hidden])').length;s.hidden=!n;s.querySelector('.tier-count').textContent=n;}document.querySelector('.result-count').textContent='当前显示 '+count+' 种车型';document.querySelector('.empty').hidden=count!==0;for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.filter===filter));}
for(const b of buttons)b.addEventListener('click',()=>{filter=b.dataset.filter;apply();});search.addEventListener('input',apply);search.addEventListener('keydown',e=>{if(e.key==='Escape'){search.value='';apply();}});document.querySelector('.print').addEventListener('click',()=>window.print());
for(const link of document.querySelectorAll('.tier-nav a'))link.addEventListener('click',e=>{e.preventDefault();filter='all';search.value='';apply();document.querySelector(link.getAttribute('href')).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
})();
</script></body></html>`;
const output = path.join(root, 'output/simple-racer-vehicle-tiers/index.html');
fs.mkdirSync(path.dirname(output), {recursive:true}); fs.writeFileSync(output, html);
console.log(JSON.stringify({file:output,vehicles:cars.length,fourWheel:cars.filter(c=>c.wheels===4).length,motorcycles:cars.filter(c=>c.wheels===2).length,tiers:tiers.length,embeddedPreviews:cars.length,bytes:Buffer.byteLength(html)}));
