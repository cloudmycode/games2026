import { HarborTrack } from './HarborTrack';
import { oasisCourse } from './OasisCourse';
import { oasisArtLayout,OasisItem } from './OasisLayout';
import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry,SceneryPoint } from './SceneryGeometry';

export const oasisPalette={sand:'#edbd62',water:'#20bdaf',grass:'#83bb49',rock:'#ce633c'};
interface OasisLayer {name:string;geometry:ModelGeometry;}

/** Baked desert architecture and vegetation; the lake is a real opening in the terrain. */
export function oasisScenery(track:HarborTrack):OasisLayer[]{
    const layers:OasisLayer[]=[],items=oasisArtLayout(track),lake=oasisCourse.lake,u=track.layoutScale;
    const layer=(name:string):SceneryGeometry=>{const geometry=new ModelGeometry(.82,.18);layers.push({name,geometry});return new SceneryGeometry(geometry);};
    const land=layer('Oasis sand terrain with open lake basin'),water=layer('Oasis single turquoise lake water');
    const shore=layer('Oasis sloped shore and green fringe'),detail=layer('Oasis shoreline reeds and ripples');
    const dunes=Array.from({length:4},(_,i)=>layer('Oasis faceted golden dunes '+i));
    const mesas=Array.from({length:4},(_,i)=>layer('Oasis layered red sandstone mesas '+i));
    const palms=Array.from({length:4},(_,i)=>layer('Oasis date palms '+i));
    const homes=Array.from({length:3},(_,i)=>layer('Oasis adobe homes and colorful tents '+i));
    const small=Array.from({length:4},(_,i)=>layer('Oasis cacti rocks and roadside details '+i));
    const shadows=layer('Oasis grounded contact shadows'),signs=layer('Oasis tightening turn warning chevrons');
    const station=layer('Oasis start line fuel station and supplies');
    // Extend the desert beyond every driving-camera edge, including wide screens.
    const extent=215;
    land.box('#c88f48',[0,-2.1,0],[extent*2,2.4,extent*2]);
    const rim=(a:number,extra:number,y:number):SceneryPoint=>{
        const r=1+.035*Math.sin(a*3)+.02*Math.cos(a*5);
        return [lake.x+Math.cos(a)*(lake.rx+extra)*r,y,lake.z+Math.sin(a)*(lake.rz+extra)*r];
    };
    const outer=(a:number):SceneryPoint=>{
        const c=Math.cos(a),s=Math.sin(a);
        const tx=Math.abs(c)<1e-8?Infinity:(c>0?extent-lake.x:-extent-lake.x)/c;
        const tz=Math.abs(s)<1e-8?Infinity:(s>0?extent-lake.z:-extent-lake.z)/s,t=Math.min(tx,tz);
        return [lake.x+c*t,-.17,lake.z+s*t];
    };
    for(let i=0;i<96;i++){
        const a=i*Math.PI/48,b=(i+1)*Math.PI/48,wa=rim(a,0,-.48),wb=rim(b,0,-.48),sa=rim(a,2.8,-.17),sb=rim(b,2.8,-.17);
        water.face([[lake.x,-.48,lake.z],wb,wa],oasisPalette.water);
        shore.face([wa,wb,sb,sa],'#d7c57d');
        land.face([sa,sb,outer(b),outer(a)],oasisPalette.sand);
        const ga=rim(a,9.0,-.145),gb=rim(b,9.0,-.145);
        const nearRoad=[sa,sb,ga,gb].some(([x,,z])=>{const p=track.project(x*u,z*u);return Math.hypot(x*u-p.x,z*u-p.z)<track.halfWidth+1;});
        if(!nearRoad)shore.face([sa,sb,gb,ga],'#87b74d');
        if(i%5===0){
            const p=rim(a,1.3,-.30);
            for(let k=0;k<4;k++)detail.beam([p[0]+k*.12,-.29,p[2]],[p[0]+k*.19,.4+(k%2)*.2,p[2]+.2],.045,.05,'#739647');
        }
    }
    for(let i=0;i<12;i++){
        const x=lake.x-16+(i%4)*10,z=lake.z-10+Math.floor(i/4)*10;
        detail.face([[x,-.435,z],[x,-.435,z+.08],[x+2.0,-.435,z+.08],[x+2.0,-.435,z]],'#8be0bc');
    }
    function dune(g:SceneryGeometry,p:OasisItem):void{
        const n=9,ring:SceneryPoint[]=Array.from({length:n},(_,i)=>{const a=i*Math.PI*2/n;return [Math.cos(a)*p.w*.48,-.14,Math.sin(a)*p.d*.48];});
        const peak:SceneryPoint=[p.w*(.05+.11*Math.sin(p.variant)),p.h,p.d*.10*Math.cos(p.variant*1.7)];
        for(let i=0;i<n;i++)g.face([ring[i],peak,ring[(i+1)%n]],['#f1c967','#edb65b','#e3a752','#f4d77c'][i%4]);
        g.beam([-p.w*.28,.07,-p.d*.20],[p.w*.20,.07,-p.d*.30],.09,.08,'#dcaa54');
    }
    function mesa(g:SceneryGeometry,p:OasisItem):void{
        const n=7;
        for(const [base,height,r,color]of [[0,p.h*.36,p.w*.48,'#bc5034'],[p.h*.32,p.h*.32,p.w*.44,'#db7945'],[p.h*.61,p.h*.24,p.w*.34,'#ba5938'],[p.h*.82,p.h*.18,p.w*.30,'#e69454']] as const){
            g.cylinder(color,[0,base+height/2,0],r,height,'y',n);
        }
        g.boulder(p.w*.28,.5,p.d*.28,1.3,.8,1.0,'#dd8b4b',p.variant,6);
    }
    function palm(g:SceneryGeometry,p:OasisItem):void{
        const h=5.7,lean=.55;
        g.beam([0,0,0],[lean,h,0],.44,.40,'#9c7340');
        for(let i=0;i<7;i++)g.cylinder('#b58d4a',[lean*i/7,.45+i*.74,0],.24,.09,'y',8);
        for(let i=0;i<9;i++){
            const a=i*Math.PI*2/9+p.variant*.4,c=Math.cos(a),s=Math.sin(a),nx=-s*.48,nz=c*.48;
            const start:SceneryPoint=[lean,h,0],mid:SceneryPoint=[lean+c*1.95,h+1.15,s*1.95],end:SceneryPoint=[lean+c*3.9,h-.55,s*3.9];
            g.face([start,[mid[0]+nx,mid[1],mid[2]+nz],mid],i%2?'#5ba749':'#70bb4a');
            g.face([start,mid,[mid[0]-nx,mid[1],mid[2]-nz]],'#468c42');
            g.face([mid,[mid[0]+nx,mid[1],mid[2]+nz],end],i%2?'#72bc48':'#4e9d45');
            g.face([mid,end,[mid[0]-nx,mid[1],mid[2]-nz]],'#4a9642');
        }
        for(let i=0;i<4;i++)g.boulder(lean+Math.cos(i*1.6)*.35,5.35,Math.sin(i*1.6)*.35,.20,.27,.20,'#c49135',i,6);
    }
    function home(g:SceneryGeometry,p:OasisItem):void{
        g.box('#d89962',[0,2.0,0],[7.8,4.0,6.8]);g.box('#f3cc8a',[0,4.0,0],[8.3,.40,7.3]);
        for(const side of [-1,1]){
            g.box('#e5ad6d',[side*3.9,4.45,0],[.30,.6,7.2]);g.box('#e5ad6d',[0,4.45,side*3.4],[7.8,.6,.30]);
            for(const x of [-2.4,2.4]){g.box('#5e7476',[x,2.15,side*3.45],[1.1,1.2,.10]);g.box('#36a8a4',[x,2.15,side*3.53],[.82,1.0,.04]);}
        }
        g.box('#765c42',[0,1.3,3.46],[1.3,2.6,.12]);
        for(let i=0;i<6;i++)g.box(i%2?'#f4dfa0':p.variant%2?'#dc6e4b':'#31a7ad',[-3.5+i*1.4,3.05,4.25],[1.4,.15,1.7]);
        g.cylinder('#d99758',[2.3,.65,4.6],.42,1.3,'y',8);g.cylinder('#e2b36a',[-2.5,.52,4.5],.46,1.04,'y',8);
    }
    function tent(g:SceneryGeometry,p:OasisItem):void{
        const c=['#d76248','#369eaa','#bf6681'][p.variant%3];
        g.face([[-4,0,-3.5],[-4,0,3.5],[0,3.7,3.5],[0,3.7,-3.5]],c);
        g.face([[0,3.7,-3.5],[0,3.7,3.5],[4,0,3.5],[4,0,-3.5]],'#efc47a');
        for(const z of [-3.45,3.45]){
            g.beam([0,0,z],[0,3.75,z],.12,.12,'#8b6848');
            g.face([[-4,0,z],[-.9,.1,z],[0,3.5,z]],c);g.face([[.9,.1,z],[4,0,z],[0,3.5,z]],c);
        }
        for(const side of [-1,1])g.beam([side*3.8,.15,3.5],[side*4,.05,-3.5],.10,.10,'#f1dba4');
        g.box('#b78751',[2.6,.42,4.0],[1.0,.84,.85]);
    }
    function smallProp(g:SceneryGeometry,p:OasisItem):void{
        if(p.kind==='cactus'){
            g.cylinder('#4c9e62',[0,1.65,0],.34,3.3,'y',8);g.boulder(0,3.25,0,.35,.38,.35,'#60b36a',0,7);
            for(const s of [-1,1]){g.beam([0,1.5,0],[s*.9,1.5,0],.31,.31,'#4b9f5f');g.cylinder('#5dad67',[s*.9,2.0,0],.20,1.0,'y',7);}
            g.boulder(.07,3.62,0,.14,.11,.14,'#e58b83',0,6);
        }else if(p.kind==='rocks'){
            for(let i=0;i<3;i++)g.boulder(-1+i, .4+(i%2)*.2,Math.sin(i*2.3)*.6,.75,.6,.7,i%2?'#d38c4b':'#cb7644',i,6);
        }else{
            for(let i=0;i<7;i++){const a=i*Math.PI*2/7;g.face([[0,0,0],[Math.cos(a)*.65,.85,Math.sin(a)*.65],[Math.cos(a+.2)*1.2,.1,Math.sin(a+.2)*1.2]],i%2?'#9aaa50':'#b5b75a');}
        }
    }
    function fuelStation(g:SceneryGeometry):void{
        g.box('#cba46e',[0,-.03,1],[27,.15,23]);
        g.box('#e4ae71',[-3,2.15,-6],[17,4.3,8]);g.box('#d97948',[-3,4.45,-6],[17.8,.6,8.8]);
        g.box('#edb963',[-3,4.79,-6],[15.8,.08,6.8]);
        g.box('#37a8af',[-3,2.1,-1.92],[11,2.0,.10]);g.box('#f2d797',[2,2.1,-1.83],[.18,2.0,.06]);
        for(const x of [-8,-2,4])g.box('#dc7750',[x,4.0,-1.15],[5.8,.22,2.1]);
        g.box('#e86f4b',[0,4.85,5.4],[21,.48,9.4]);g.box('#da6849',[0,4.60,10.13],[21,.52,.18]);
        for(const z of [2.8,8.0])g.box('#f1d18a',[0,5.14,z],[21,.08,.55]);
        g.box('#f5d777',[0,4.86,10.25],[21,.14,.08]);
        for(const x of [-9,9])for(const z of [2.0,8.8])g.box('#edcf94',[x,2.35,z],[.22,4.7,.22]);
        for(const x of [-5,3]){
            g.box('#d97151',[x,1.12,10.8],[1.25,2.25,1.0]);g.box('#f0deac',[x,1.73,11.33],[1.1,.75,.08]);
            g.box('#385660',[x,1.82,11.40],[.7,.35,.06]);g.beam([x+.70,1.8,10.8],[x+.90,.5,11.3],.09,.09,'#495d5c');
        }
        g.box('#976b42',[11.5,3.0,-4],[.26,6,.26]);g.box('#dc6e49',[11.5,6.4,-4],[3.2,2.6,.4]);
        g.box('#f2d586',[11.5,6.4,-3.76],[2.6,1.9,.08]);g.stencil('P',[10.8,6.95,-3.70],.35,'front','#36979d');
        for(let i=0;i<4;i++)g.box(i%2?'#b18250':'#c4955b',[-10+i*1.2,.5,-.2],[1.0,1.0,.9]);
        for(const x of [-7,0,7])g.box('#edcf8d',[x,.075,9.7],[.14,.035,3.5]);
    }
    items.forEach((p,i)=>{
        const parent=p.kind==='station'?station:p.kind==='dune'?dunes[i%4]:p.kind==='mesa'?mesas[i%4]:p.kind==='palm'?palms[i%4]:p.kind==='home'||p.kind==='tent'?homes[i%3]:p.kind==='arrow'?signs:small[i%4];
        const g=new SceneryGeometry(parent.geometry,[p.x,-.12,p.z],p.yaw);
        if(p.kind==='station')fuelStation(g);
        else if(p.kind==='dune')dune(g,p);
        else if(p.kind==='mesa')mesa(g,p);
        else if(p.kind==='palm')palm(g,p);
        else if(p.kind==='home')home(g,p);
        else if(p.kind==='tent')tent(g,p);
        else if(p.kind==='arrow'){
            for(const x of [-1.0,1.0])g.box('#856b45',[x,.55,0],[.10,1.1,.10]);
            g.box('#48595b',[0,1.30,0],[2.9,.55,1.1]);
            for(const x of [-.65,.55]){
                g.beam([x-.30,1.59,-.32],[x+.25,1.59,0],.16,.04,'#f5d45e');
                g.beam([x+.25,1.59,0],[x-.30,1.59,.32],.16,.04,'#f5d45e');
            }
        }else smallProp(g,p);
        if(p.kind!=='dune'&&p.kind!=='station'){
            const green=Math.hypot((p.x-lake.x)/(lake.rx+9),(p.z-lake.z)/(lake.rz+9))<1.02;
            shadows.softPatch(p.x+.25,p.z+.4,p.w*.50,p.d*.43,-.10,green?'#779a4b':'#c5a45c',green?'#87b74d':oasisPalette.sand);
        }
    });
    return layers;
}
