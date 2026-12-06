/* Native vector redraw of the user's high-resolution menu reference. The
   housing owns the thick edge; rows have thin outlines and straight upper-left / lower-right bevels. */
(()=>{
window.MenuReference={
 frame(id,parameters=false){return `<svg class="reference-menu-frame" viewBox="0 0 430 510" preserveAspectRatio="none" aria-hidden="true"><defs>
 <linearGradient id="${id}-housing" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8cd6e5"/><stop offset=".16" stop-color="#2c739e"/><stop offset=".54" stop-color="#31688b"/><stop offset=".83" stop-color="#3c8ca8"/><stop offset="1" stop-color="#194673"/></linearGradient>
 <linearGradient id="${id}-rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e0fbfa"/><stop offset=".25" stop-color="#9cdded"/><stop offset=".6" stop-color="#458cad"/><stop offset=".86" stop-color="#d4f7f5"/><stop offset="1" stop-color="#6bb2cf"/></linearGradient>
 <radialGradient id="${id}-light" cx=".67" cy="0" r="1"><stop stop-color="#70d3e9" stop-opacity=".3"/><stop offset=".8" stop-color="#112b4c" stop-opacity="0"/></radialGradient></defs>
 <path d="M32 8H418L430 20V488L411 510H20L0 486V46Z" fill="#0b2948" stroke="#143a58" stroke-width="4"/>
 <path d="M32 8H418L430 20V488L411 510H20L0 486V46Z" fill="url(#${id}-housing)" stroke="url(#${id}-rim)" stroke-width="2.2"/>
 <path d="M32 23H416V483L402 498H26L12 480V49Z" fill="${parameters?'#071c31d9':'#0c3152cc'}" stroke="#79b9d3" stroke-opacity=".65" stroke-width="1.2"/>
 <path d="M32 23H416V483L402 498H26L12 480V49Z" fill="url(#${id}-light)"/>
 <g fill="#dcfbfa"><path d="M31 7H93L102 14H174L185 7H239L249 17H284L277 24H35L23 17Z"/><path d="M358 7H390L403 0H430L418 20H350Z"/>
 <path d="M284 7H290L297 20H291ZM296 7H302L309 20H303ZM309 7H315L322 20H316ZM323 7H329L336 20H330Z"/>
 <path d="M20 493H89L99 501H171L181 493H241L251 502H285L278 510H173L163 503H104L95 510H29Z"/><path d="M334 493H372L382 501H413L405 510H369L357 503H330Z"/>
 <path d="M290 493H296L303 507H297ZM303 493H309L316 507H310ZM316 493H322L329 507H323Z"/>
 <path d="M1 57 7 62V104L1 112ZM1 145 7 151V214L1 224ZM1 306 7 312V372L1 382Z" opacity=".9"/></g>
 <path d="M3 118 8 124V138L3 134ZM3 231 8 236V292L3 287ZM3 392 8 399V445L3 439Z" fill="#b9eff1" opacity=".4"/>
 </svg>`;},
 row(i){return `<svg class="reference-menu-surface" viewBox="0 0 380 100" preserveAspectRatio="none" aria-hidden="true"><defs>
 <linearGradient id="row-base-${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#174a73"/><stop offset=".52" stop-color="#0c2c4d"/><stop offset="1" stop-color="#05182e"/></linearGradient>
 <radialGradient id="row-glow-${i}" cx=".62" cy=".03" r=".84"><stop stop-color="#77e3f7" stop-opacity=".68"/><stop offset=".32" stop-color="#43b7db" stop-opacity=".31"/><stop offset=".8" stop-color="#154f7a" stop-opacity="0"/></radialGradient>
 <clipPath id="ref-row-clip-${i}" clipPathUnits="objectBoundingBox"><path d="M.04 0H1V.76L.94 1H0V.17L.04 0Z"/></clipPath>
 <pattern id="row-grain-${i}" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0h1" stroke="#a5dcf2" stroke-width=".35" opacity=".11"/></pattern></defs>
 <path d="M16 1H379V76L355 99H1V18L16 1Z" fill="url(#row-base-${i})"/>
 <path class="row-glow" d="M16 1H379V76L355 99H1V18L16 1Z" fill="url(#row-glow-${i})"/>
 <path d="M16 1H379V76L355 99H1V18L16 1Z" fill="url(#row-grain-${i})" stroke="#84bad1" stroke-width="1.1"/>
 <path d="M16 2H378M2 97H354L378 75" stroke="#c7f0f7" stroke-width=".65" opacity=".42" fill="none"/>
 </svg>`;}
};
})();
