// From the project directory with sharp installed: node tools/build-theme-tracks.cjs
// Optional ZUMA_TRACK_ORIGINALS points at the original 800 x 480 map JPEGs.
const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const sharp = require('sharp');
const { themes, groups, materials, templePalette } = require('./track-materials.cjs');

const dir = process.env.ZUMA_TRACK_OUTPUT || 'assets/map/theme-tracks';
const placements = process.env.ZUMA_TRACK_PLACEMENTS || 'assets/script/modules/game/TrackArtwork.ts';
const originalDir = process.env.ZUMA_TRACK_ORIGINALS || resolve('../祖玛/assets/map');
const scale = 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smooth = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
const luma = (r, g, b) => 0.25 * r + 0.57 * g + 0.18 * b;
const hash = (x, y, seed) => {
    let p = Math.imul(x ^ (seed * 769), 1597334677) ^ Math.imul(y + seed, 3812015801);
    p = Math.imul(p ^ (p >>> 16), 0x7feb352d);
    p = Math.imul(p ^ (p >>> 15), 0x846ca68b);
    return ((p ^ (p >>> 16)) >>> 0) / 4294967295;
};
function noise(x, y, seed) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const a = smooth(x - i);
    const b = smooth(y - j);
    return lerp(lerp(hash(i, j, seed), hash(i + 1, j, seed), a),
        lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), a), b);
}

async function readRoutes(level) {
    const source = await readFile('assets/script/core/levels/Level' + level + '.ts', 'utf8');
    const routes = [...source.matchAll(/this\.path[123]\s*=\s*\[((?:\s*\[[^\]]+\]\s*,?)*)\]/g)]
        .map(([, route]) => [...route.matchAll(/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g)]
            .map(([, x, y]) => [240 - Number(y), Number(x) - 400]));
    const expected = Number(source.match(/this\.pathCount\s*=\s*(\d+)/)?.[1] || 1);
    if (routes.length !== expected || routes.some(route => route.length < 3)) throw Error('Invalid level ' + level);
    return routes;
}

function visiblePath(controls, firstStep) {
    const samples = [];
    let previous = null;
    let engineSteps = 0;
    let arc = 0;
    for (let i = 1; i < controls.length - 1; i++) {
        const b = controls[i];
        const left = controls[i - 1];
        const right = controls[i + 1];
        const a = i === 1 ? left : [(left[0] + b[0]) * 0.5, (left[1] + b[1]) * 0.5];
        const c = i === controls.length - 2 ? right : [(b[0] + right[0]) * 0.5, (b[1] + right[1]) * 0.5];
        const count = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 0.55));
        const curve = [];
        let length = 0;
        let lastX = a[0], lastY = a[1];
        for (let j = 0; j <= count; j++) {
            const t = j / count;
            const s = 1 - t;
            const x = s * s * a[0] + 2 * s * t * b[0] + t * t * c[0];
            const y = s * s * a[1] + 2 * s * t * b[1] + t * t * c[1];
            const dx = s * (b[0] - a[0]) + t * (c[0] - b[0]);
            const dy = s * (b[1] - a[1]) + t * (c[1] - b[1]);
            const lengthXY = Math.hypot(dx, dy) || 1;
            length += Math.hypot(x - lastX, y - lastY);
            curve.push({ x,y,nx:-dy/lengthXY,ny:dx/lengthXY,length });
            lastX = x;
            lastY = y;
        }
        const steps = Math.round(length);
        if (!steps) continue;
        for (const point of curve) {
            // Gallery paths use the same cumulative, rounded Bézier steps as the game.
            const step = engineSteps + point.length / length * steps;
            if (step >= firstStep) {
                if (!samples.length && previous && step > firstStep) {
                    const t = clamp((firstStep - previous.step) / (step - previous.step), 0, 1);
                    samples.push({
                        x:lerp(previous.x,point.x,t), y:lerp(previous.y,point.y,t),
                        nx:lerp(previous.nx,point.nx,t), ny:lerp(previous.ny,point.ny,t),
                        u:lerp(previous.u,arc + point.length,t),
                    });
                }
                samples.push({ ...point, u:arc + point.length });
            }
            previous = { ...point,step,u:arc+point.length };
        }
        engineSteps += steps;
        arc += length;
    }
    return samples;
}

async function pixels(file, width, height) {
    return sharp(file).resize(width, height, {fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
}
function index(width, height, x, y) {
    return (Math.round(clamp(y,0,height-1)) * width + Math.round(clamp(x,0,width-1))) * 3;
}

function paintRoute(sample, x, y, across, base, original, detail, level) {
    const {family, half, rough, floor, wall, highlight}=base;
    const u=sample.u;
    const vein=noise(u/25,across/5,level+7);
    const granule=noise(x*0.52,y*0.49,level+3);
    const fine=hash(Math.round(x*2),Math.round(y*2),level+19);
    const width=half + (noise(u/39,0,level+8)-0.5)*3.6 + rough*(granule-0.48);
    const d=Math.abs(across);
    const wallT=smooth((d-width*0.56)/(width*0.42));
    const lip=smooth((d-width*0.72)/3)* (1-smooth((d-width+2.6)/3.4));
    const edge=smooth((d-width+1.5)/3);
    const lightSide=clamp(0.73+Math.sign(across)*(-sample.nx*0.21-sample.ny*0.38),0.33,1.12);
    const a=clamp(1.0-(d-width+0.55)/1.6,0,1);
    if(a<=0.002){
        const shadow=(1-smooth((d-width-0.2)/3.8))*(base.pavers?0.08:0.20)*lightSide;
        return base.pavers ? [60,45,34,Math.round(shadow*255)] : [15,14,12,Math.round(shadow*255)];
    }
    if(base.coast){
        // A neutral relief map lets the shore material choose the pigment at render time.
        const ripple=Math.sin(x*0.36+y*0.27+vein*6)*Math.sin(y*0.45-x*0.12+vein*2);
        const grain=(granule-0.5)*0.13+(fine-0.5)*0.055+ripple*0.034;
        const crest=lip*(0.4+granule*0.24)*lightSide;
        const relief=clamp(0.35+wallT*0.15+crest+grain-edge*0.14,0,1);
        const gray=Math.round(relief*255);
        return [gray,gray,gray,Math.round(a*255)];
    }
    if(base.pavers){
        // Lay the cross joints along the route and keep them shallower than the groove.
        const tileLength=34+level%5*2;
        const tile=(u+level*13+across*0.19+(vein-0.5)*1.2)/tileLength;
        const tab=tile-Math.floor(tile);
        const joint=1-smooth(Math.min(tab,1-tab)*tileLength/1.45);
        const grain=(vein-0.5)*11+(granule-0.5)*10+(fine-0.5)*5;
        const tileTone=(hash(Math.floor(tile),0,level)-0.5)*9;
        const acrossTile=d/width;
        const trough=1-smooth((acrossTile-0.13)/0.32);
        const shoulder=smooth((acrossTile-0.23)/0.52);
        const innerWall=smooth((acrossTile-0.48)/0.24)*(1-smooth((acrossTile-0.76)/0.24));
        const lit=clamp((lightSide-0.35)/0.74,0,1);
        const rim=smooth((acrossTile-0.69)/0.18)*(1-smooth((acrossTile-0.91)/0.13));
        const widthTone=clamp((width-half)*1.2,-2.5,2.5);
        const shade=grain+tileTone-joint*9-edge*2.8+widthTone;
        const color=floor.map((value,c)=>{
            const stone=value+shoulder*14-trough*2.5;
            const bevel=lerp(stone,wall[c],innerWall*lerp(0.44,0.17,lit));
            const wornEdge=lerp(bevel,highlight[c],rim*lerp(0.26,0.5,lit));
            return Math.round(clamp(wornEdge+shade,0,255));
        });
        return [...color,Math.round(a*255)];
    }
    const o=index(800,480,y+400,240-x);
    const h=index(1056,1832,(264+x)*2,(458+y)*2);
    const pr=original[o], pg=original[o+1], pb=original[o+2];
    const originalLuma=luma(pr,pg,pb);
    const sourceDifference=Math.hypot(pr-floor[0],pg-floor[1],pb-floor[2]);
    const sourceMix=0.38*(1-smooth((sourceDifference-28)/105)) * (1-wallT*0.42);
    const detailValue=clamp((luma(detail[h],detail[h+1],detail[h+2])-originalLuma)*0.28,-14,15);
    let texture=(vein-0.5)*19+(granule-0.5)*12+(fine-0.5)*9+detailValue;
    let pale=0;
    let seam=0;
    if(family==='earth'||family==='sand'||family==='clay'){
        texture+=(granule-0.45)*(family==='earth'?20:13);
        seam=(1-smooth(Math.abs(across+(vein-0.5)*5)/2.9))*0.38;
        pale+=(fine>0.93?0.24:0)*wallT;
    }
    if(family==='block'||family==='stone'||family==='lava'){
        const gap=Math.abs(((u+level*9+(across+2.5)*(family==='block'?0.16:0.37))%(family==='lava'?36:31))-0.5);
        seam=(1-smooth(gap/(family==='block'?1.2:0.78))) * (family==='stone'?0.22:0.76);
        texture+=(noise(u/16,across/6,level+2)-0.5)*22;
        if(family==='lava')pale+=clamp((pr-pg*1.28-16)/170,0,0.46)*lip;
    }
    if(family==='ice'||family==='snow'){
        const fracture=Math.abs(noise(x/15,y/12,level)-0.52);
        pale+=(1-smooth(fracture/0.035))*0.14 + (family==='snow'?wallT*0.26:lip*0.12);
        texture+=(granule-0.5)*(family==='snow'?27:12);
    }
    const output=[0,0,0,Math.round(a*255)];
    for(let c=0;c<3;c++){
        const bed=lerp(floor[c],[pr,pg,pb][c],sourceMix);
        let color=lerp(bed,wall[c],wallT*0.89);
        color=lerp(color,highlight[c],clamp(lip*0.48*lightSide+pale,0,0.89));
        color=color*(1-0.24*edge-0.32*seam) + texture + lightSide*3.2;
        output[c]=Math.round(clamp(color,0,255));
    }
    return output;
}

function paint(samples, bounds, profile, original, detail, level) {
    const width=bounds.w*scale, height=bounds.h*scale;
    const nearest=new Int32Array(bounds.w*bounds.h).fill(-1);
    const scores=new Float32Array(nearest.length).fill(Infinity);
    const radius=profile.half+8;
    for(let k=0;k<samples.length;k++){
        const p=samples[k];
        const x=p.x-bounds.left, y=p.y-bounds.top;
        const minX=Math.max(0,Math.floor(x-radius)),maxX=Math.min(bounds.w-1,Math.ceil(x+radius));
        const minY=Math.max(0,Math.floor(y-radius)),maxY=Math.min(bounds.h-1,Math.ceil(y+radius));
        for(let j=minY;j<=maxY;j++){
            const y2=(j-y)*(j-y);
            for(let i=minX,o=j*bounds.w+minX;i<=maxX;i++,o++){
                const d=(i-x)*(i-x)+y2;
                if(d<scores[o]){scores[o]=d;nearest[o]=k;}
            }
        }
    }
    const target=Buffer.alloc(width*height*4);
    for(let py=0,o=0;py<height;py++){
        const cellY=Math.min(bounds.h-1,Math.round(py/scale));
        const y=bounds.top+py/scale;
        for(let px=0;px<width;px++,o+=4){
            const cellX=Math.min(bounds.w-1,Math.round(px/scale));
            const key=nearest[cellY*bounds.w+cellX];
            if(key<0)continue;
            const p=samples[key];
            const x=bounds.left+px/scale;
            const dx=x-p.x,dy=y-p.y;
            const distance=Math.hypot(dx,dy);
            if(distance>radius)continue;
            const across=Math.sign(dx*p.nx+dy*p.ny)*distance;
            const pixel=paintRoute(p,x,y,across,profile,original,detail,level);
            target[o]=pixel[0];target[o+1]=pixel[1];target[o+2]=pixel[2];target[o+3]=pixel[3];
        }
    }
    return {target,width,height};
}

async function buildLevel(level, firstStep) {
    const theme=themes[Math.floor((level-1)/12)];
    const name=groups[Math.floor((level-1)/12)][(level-1)%12];
    const [family,half,rough,...palette]=materials[name];
    const pavers=templePalette[level];
    const coast=theme==='coast';
    const [c0,c1,c2]=pavers ?? palette;
    const points=(await readRoutes(level)).flatMap(route=>visiblePath(route,firstStep));
    const pad=Math.ceil(half+10);
    const left=Math.floor(Math.min(...points.map(p=>p.x)))-pad;
    const right=Math.ceil(Math.max(...points.map(p=>p.x)))+pad;
    const top=Math.floor(Math.min(...points.map(p=>p.y)))-pad;
    const bottom=Math.ceil(Math.max(...points.map(p=>p.y)))+pad;
    const w=right-left,h=bottom-top;
    const [src,hd]=pavers||coast ? [] : await Promise.all([
        pixels(join(originalDir,'m'+level+'.jpg'),800,480),
        // Earlier restored paintings are the high-frequency texture reference, not the runtime terrain.
        level === 1
            ? sharp(join(originalDir,'m1.jpg')).rotate(90).resize(960,1600)
                .extend({left:48,right:48,top:116,bottom:116,extendWith:'copy'})
                .removeAlpha().toColourspace('srgb').raw().toBuffer()
            : pixels('design/portrait-map/portrait-maps/m'+level+'.jpg',1056,1832),
    ]);
    const profile={family,half,rough,floor:rgb(c0),wall:rgb(c1),highlight:rgb(c2),pavers:Boolean(pavers),coast};
    const {target,width,height}=paint(points,{left,top,w,h},profile,src,hd,level);
    await sharp(target,{raw:{width,height,channels:4}}).png({palette:true, colours:256, dither:0.35, compressionLevel:8}).toFile(join(dir,'track'+level+'.png'));
    console.log('Rebuilt track '+level+' · '+name);
    return {theme,material:name,x:(left+right)/2,y:-(top+bottom)/2,width:w,height:h};
}

async function run() {
    const truth=await readFile('assets/script/modules/game/TrackPosition.ts','utf8');
    const visibleIndex=Number(truth.match(/MARBLE_ENTRY_INDEX\s*=\s*(\d+)/)?.[1]);
    if (!Number.isInteger(visibleIndex)) throw Error('Missing shared marble entry index');
    await mkdir(dir,{recursive:true});
    const order=process.argv.slice(2).map(Number);
    const levels=order.length?order:Array.from({length:120},(_,i)=>i+1);
    if(levels.some(level=>!Number.isInteger(level)||level<1||level>120))throw Error('Level must be 1–120');
    const rows=Array(120).fill(null);
    for(const level of levels) rows[level-1]=await buildLevel(level,visibleIndex+1);
    await writeFile(placements,'// Generated from the level paths by tools/build-theme-tracks.cjs.\nexport const TRACK_ART = [\n'+
        rows.map(row=>'    '+JSON.stringify(row)+',').join('\n')+'\n];\n');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
