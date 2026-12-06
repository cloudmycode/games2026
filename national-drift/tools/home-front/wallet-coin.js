/* Production wallet icon with a separate fixed-axis rotor: two embossed faces and an actual cylindrical edge. */
(()=>{
let serial=0;
function face(id){return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>
 <linearGradient id="${id}-rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff2b6"/><stop offset=".23" stop-color="#f8cf63"/><stop offset=".52" stop-color="#b87319"/><stop offset=".76" stop-color="#f6ce66"/><stop offset="1" stop-color="#9b5d15"/></linearGradient>
 <radialGradient id="${id}-face" cx=".33" cy=".22" r=".86"><stop stop-color="#ffe79a"/><stop offset=".5" stop-color="#eab83e"/><stop offset="1" stop-color="#ba7a1b"/></radialGradient>
 <linearGradient id="${id}-stamp" x1="0" y1="0" x2=".35" y2="1"><stop stop-color="#fff8d6"/><stop offset=".6" stop-color="#ffe39a"/><stop offset="1" stop-color="#e6bb57"/></linearGradient></defs>
 <circle cx="50" cy="50" r="48" fill="url(#${id}-rim)" stroke="#f8da82" stroke-width="2"/>
 <circle cx="50" cy="50" r="42" fill="#9e6419" stroke="#fff0af" stroke-width="1.4"/>
 <circle cx="50" cy="50" r="38.5" fill="url(#${id}-face)" stroke="#e8bb52" stroke-width="1.3"/>
 <circle cx="50" cy="50" r="45" fill="none" stroke="#fff4be" stroke-opacity=".65" stroke-width="1.2" stroke-dasharray="1.4 5.7"/>
 <path d="M19 34A35 35 0 0 1 71 22" fill="none" stroke="#fff4c2" stroke-opacity=".55" stroke-width="2"/>
 <g font-family="Arial,sans-serif" font-size="62" font-weight="900" text-anchor="middle"><text x="51.4" y="73.2" fill="#8d5519">$</text><text x="50" y="71" fill="url(#${id}-stamp)" stroke="#fff3bd" stroke-width=".35">$</text></g></svg>`;}
window.WalletCoinUI={html(){const id='wallet-gold-'+(++serial);return '<span class="coin coin-solid" role="img" aria-label="金币"><span class="coin-rotor">'+Array.from({length:32},(_,i)=>{const angle=i*360/32,light=.72+.22*Math.cos(i*Math.PI/16-.7),r=Math.round(221*light),g=Math.round(162*light),b=Math.round(48*light);return '<i class="coin-rim-strip" aria-hidden="true" style="--rim-angle:'+angle+'deg;--rim-color:rgb('+r+','+g+','+b+')"></i>';}).join('')+'<span class="coin-face coin-front" aria-hidden="true">'+face(id+'-front')+'</span><span class="coin-face coin-back" aria-hidden="true">'+face(id+'-back')+'</span></span></span>';}};
})();
