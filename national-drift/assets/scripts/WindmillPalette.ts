/** Village-only color grading; road, cars and other stages keep their own palettes. */
export const windmillPalette = {
    grass: '#71b44c', grassLight: '#83c35b', grassDark: '#60a643',
    yard: '#d1b17c', orchard: '#b39b56', roof: '#cf4c3f', water: '#2ab3d2',
};
const sourceColors=new Map<string,string>();
export function windmillPaint(hex:string):string {
    const cached=sourceColors.get(hex);if(cached)return cached;
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
    const gray=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114;
    const saturation=Math.max(...rgb)-Math.min(...rgb)>.07?1.20:1;
    const color='#'+rgb.map(v=>Math.round(Math.max(0,Math.min(1,gray+(v-gray)*saturation+.012))*255).toString(16).padStart(2,'0')).join('');
    sourceColors.set(hex,color);return color;
}
