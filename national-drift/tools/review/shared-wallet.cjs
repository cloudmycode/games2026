// One currency specification for every screen in the review, including iframe views.
const fs = require('node:fs');
const path = require('node:path');
const specification = { coinDiameter: 36, amountFontSize: 28, gap: 10, duration: 5.4, mobileScale: .8, mobileBreakpoint: 900 };
const script = () => fs.readFileSync(path.join(__dirname, 'workshop-v4/../../../output/review/workshop-v4/native/wallet-coin.js'), 'utf8');
function css({ scope, wallet, container = scope, font = 'DriftLatin', inverseUiScale = false, centered = false }) {
 const s = specification, target = `${scope} ${wallet}`, scale = inverseUiScale ? 'calc(var(--review-money-unit)/var(--scale,1))' : 'var(--review-money-unit)';
 return `
${container}{container-type:inline-size;container-name:review-wallet-screen}
${target}{--review-money-unit:1;display:flex;align-items:center;gap:${s.gap}px;font-family:${font},Arial,sans-serif;font-size:${s.amountFontSize}px;font-weight:900;font-style:italic;line-height:1;letter-spacing:1px;white-space:nowrap;color:#deeff6;background:none;transform:scale(${scale});transform-origin:${centered ? '50% 50%' : '100% 0'};font-variant-numeric:tabular-nums}
${target}>span:last-child{display:inline-block;min-width:6.6ch;text-align:right;font:inherit;font-variant-numeric:tabular-nums}
${scope} .coin.coin-solid{display:inline-block;position:relative;flex:0 0 ${s.coinDiameter}px;width:${s.coinDiameter}px;height:${s.coinDiameter}px;border:0;border-radius:0;background:transparent;box-shadow:none;transform:none;animation:none;perspective:180px;perspective-origin:50% 50%;transform-style:preserve-3d;overflow:visible;text-shadow:none;line-height:0;letter-spacing:0}
${scope} .coin-rotor{display:block;position:absolute;inset:0;width:${s.coinDiameter}px;height:${s.coinDiameter}px;transform-style:preserve-3d;transform-origin:50% 50% 0;animation:review-wallet-y-axis ${s.duration}s linear infinite}
@keyframes review-wallet-y-axis{from{transform:rotateY(-26deg)}to{transform:rotateY(334deg)}}
@container review-wallet-screen (max-width:${s.mobileBreakpoint}px){${target}{--review-money-unit:${s.mobileScale}}}
html.preview-reduced-motion ${scope} .coin-rotor,${scope}[data-motion=reduced] .coin-rotor,${scope}[data-review-motion=reduced] .coin-rotor{animation:none!important}
`;
}
module.exports = { specification, script, css };
