import { HarborTrack } from './HarborTrack';
import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry,SceneryPoint } from './SceneryGeometry';
import { townCourse,townRiverZ } from './TownCourse';
import { townArtLayout,TownItem } from './TownLayout';
import { farmModels } from './FarmModelData';
import { windmillPaint } from './WindmillPalette';

export const townPalette={grass:'#71b44c',water:'#29b5d5',stone:'#c6c5a7',wall:'#e9e5cf',roof:'#405e6d'};
interface TownLayer {name:string;geometry:ModelGeometry;}

/** A colorful river town, with open water geometry and camera-safe street furniture. */
export function townScenery(track:HarborTrack):TownLayer[]{
    const unit=track.layoutScale,layers:TownLayer[]=[],items=townArtLayout(track);
    const layer=(name:string):SceneryGeometry=>{const geometry=new ModelGeometry(.79,.21);layers.push({name,geometry});return new SceneryGeometry(geometry);};
    const land=layer('Town split riverbanks and meadow'),river=layer('Town single opaque river water');
    const banks=layer('Town stone embankments and quay steps'),shine=layer('Town broad river reflections');
    const paving=layer('Town stone sidewalks, squares and courtyard paving');
    const shadow=layer('Town soft courtyard contact shadows');
    const homes=Array.from({length:8},(_,i)=>layer('Town whitewall tiled houses '+i));
    const trees=Array.from({length:4},(_,i)=>layer('Town riverside willows '+i));
    const shops=Array.from({length:3},(_,i)=>layer('Town market stalls and lanterns '+i));
    const small=Array.from({length:4},(_,i)=>layer('Town street furniture and planters '+i));
    const wood=layer('Town river boats and moorings'),bridges=layer('Town two wide stone bridges');
    const quad=(g:SceneryGeometry,x0:number,x1:number,z0:number,z1:number,y:number,color:string):void=>g.face([[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]],color);
    land.box('#79aa50',[0,-2.1,8],[228,2.4,246]);
    // Both terrain caps stop at the river. No coplanar land is left under water.
    for(let x=-114;x<114;x+=3){
        const end=Math.min(114,x+3),a=townRiverZ(x),b=townRiverZ(end),w=townCourse.riverHalfWidth;
        land.face([[x,-.17,-115],[x,-.17,a-w-2],[end,-.17,b-w-2],[end,-.17,-115]],townPalette.grass);
        land.face([[x,-.17,a+w+2],[x,-.17,131],[end,-.17,131],[end,-.17,b+w+2]],townPalette.grass);
        banks.face([[x,-.17,a-w-2],[x,-.50,a-w],[end,-.50,b-w],[end,-.17,b-w-2]],'#a5ad92');
        banks.face([[x,-.50,a+w],[x,-.17,a+w+2],[end,-.17,b+w+2],[end,-.50,b+w]],'#a5ad92');
        river.face([[x,-.50,a-w],[x,-.50,a+w],[end,-.50,b+w],[end,-.50,b-w]],townPalette.water);
        // Distinct raised cap stones run along each quay, avoiding depth conflicts.
        for(const side of [-1,1]){
            const za=a+side*(w+2.3),zb=b+side*(w+2.3);
            const pa=track.project(x*unit,za*unit),pb=track.project(end*unit,zb*unit);
            if(Math.hypot(x*unit-pa.x,za*unit-pa.z)>track.halfWidth+.7&&Math.hypot(end*unit-pb.x,zb*unit-pb.z)>track.halfWidth+.7)
                banks.beam([x,.02,za],[end,.02,zb],.30,.30,'#ded9bc');
        }
        if(Math.round(x/3)%3===0){const z=townRiverZ(x+1.4)+1.7;quad(shine,x+.3,end-.3,z-.09,z+.09,-.45,'#8fe1e9');}
    }
    // A low sidewalk outlines every land section; broad bridge decks carry the road.
    for(let d=0;d<track.length;d+=2){
        const a=track.at(d),b=track.at(d+2),x=a.x/unit,z=a.z/unit;
        const cross=Math.abs(z-townRiverZ(x))<townCourse.riverHalfWidth+2.5;
        if(cross){
            const g=new SceneryGeometry(bridges.geometry,[x,0,z],Math.atan2(a.tx,a.tz)),w=track.halfWidth/unit;
            g.box('#c4c7b1',[0,.018,0],[w*2,.036,2.02/unit]);
            g.box('#8f9f95',[0,.045,.7/unit],[w*2-.9,.018,.06]);
            for(const side of [-1,1]){
                g.box('#b4bca7',[side*(w+.8),.35,0],[.34,.70,.36]);
                g.box('#e4dfc6',[side*(w+.8),.76,0],[.54,.18,.54]);
                g.box('#cbd1ba',[side*(w+.8),.60,0],[.20,.18,2.04/unit]);
                g.box('#879b92',[side*(w+.4),-.27,0],[.50,.55,2.03/unit]);
            }
            continue;
        }
        for(const side of [-1,1]){
            const at=(p:typeof a,l:number):SceneryPoint=>[(p.x-p.tz*l*side)/unit,-.055,(p.z+p.tx*l*side)/unit];
            paving.face([at(a,track.halfWidth+.55),at(b,track.halfWidth+.55),at(b,track.halfWidth+2.1),at(a,track.halfWidth+2.1)],'#c7c7ab');
        }
    }
    // One shared paving grid links the houses into town blocks. Disjoint cells
    // prevent overlapping courtyard planes and stop cleanly at roads and water.
    const compounds=items.filter(p=>p.kind==='home'||p.kind==='clock'||p.kind==='banyan'||p.kind==='stall');
    for(let x=-112;x<112;x+=3)for(let z=-112;z<130;z+=3){
        const cx=x+1.5,cz=z+1.5;
        if(!compounds.some(p=>Math.abs(cx-p.x)<(p.kind==='home'?8:p.kind==='stall'?4:11)&&Math.abs(cz-p.z)<(p.kind==='home'?8:p.kind==='stall'?4:11)))continue;
        if([[x,z],[x+3,z],[x,z+3],[x+3,z+3]].some(([xx,zz])=>{
            const p=track.project(xx*unit,zz*unit);
            return Math.abs(zz-townRiverZ(xx))<townCourse.riverHalfWidth+2.4||Math.hypot(xx*unit-p.x,zz*unit-p.z)<track.halfWidth+.5;
        }))continue;
        quad(paving,x,x+3,z,z+3,-.095,(Math.round(x+z)/3)%3===0?'#c1c3a9':'#d0ceb4');
    }
    function roof(g:SceneryGeometry,w:number,d:number,base:number,top:number,color:string):void{
        const profile:[number,number][]=[[-d/2,base+.40],[-d/2+.35,base+.20],[0,top],[d/2-.35,base+.20],[d/2,base+.40]];
        for(let i=0;i<profile.length-1;i++){
            const [z0,y0]=profile[i],[z1,y1]=profile[i+1];
            g.face([[-w/2,y0,z0],[-w/2,y1,z1],[w/2,y1,z1],[w/2,y0,z0]],color);
        }
        g.beam([-w/2,top+.02,0],[w/2,top+.02,0],.15,.15,'#789099');
        for(let x=-w/2+.25;x<w/2;x+=.57)for(const side of [-1,1])g.beam([x,top+.03,0],[x,base+.24,side*(d/2-.34)],.042,.042,'#71868b');
        for(const side of [-1,1])g.beam([-w/2,base+.41,side*d/2],[w/2,base+.41,side*d/2],.11,.11,'#334f5d');
    }
    function home(g:SceneryGeometry,p:TownItem):void{
        const w=p.w-.8,d=p.d-2.0,h=p.h-1.8,shop=p.variant%3===0;
        const roofColor=['#405e6d','#46566c','#4f796c','#755b68'][p.variant%4];
        g.box(townPalette.wall,[0,h/2,0],[w,h,d]);
        g.box('#a4ac9c',[0,.22,0],[w+.12,.44,d+.12]);
        for(const side of [-1,1]){
            const gable:SceneryPoint[]=[[side*w/2,h,-d/2],[side*w/2,h,d/2],[side*w/2,p.h-.1,0]];
            g.face(side>0?gable.reverse():gable,townPalette.wall);
            for(const z of [-d/2,d/2])g.box('#8d6845',[side*(w/2-.09),h/2,z],[.17,h,.17]);
            g.box('#956b45',[0,h-.32,side*(d/2+.02)],[w,.14,.11]);
            for(const x of [-w*.27,w*.27]){
                g.box('#6a6048',[x,h*.59,side*(d/2+.06)],[1.25,1.35,.10]);
                g.box('#429daf',[x,h*.59,side*(d/2+.13)],[1.05,1.13,.045]);
                g.box('#d5d8b1',[x,h*.59,side*(d/2+.16)],[.065,1.16,.04]);
            }
        }
        g.box('#8a5a35',[0,1.05,d/2+.07],[1.25,2.1,.14]);
        g.box('#d5c28a',[.4,1.0,d/2+.16],[.09,.12,.08]);
        roof(g,p.w,p.d,h-.1,p.h,roofColor);
        for(const x of [-w*.39,w*.39]){
            g.cylinder('#ef6443',[x,h-.64,d/2+.42],.22,.47,'y',8);
            g.beam([x,h-.40,d/2+.42],[x,h-.18,d/2+.42],.035,.035,'#8c6140');
            g.box('#f3ca65',[x,h-.9,d/2+.42],[.045,.18,.045]);
        }
        if(shop){
            const awning=['#db6554','#3d9bb0','#ddad39'][Math.floor(p.variant/3)%3];
            for(let i=0;i<6;i++)g.face([[-w/2+i*w/6,h*.66,d/2],[-w/2+i*w/6,h*.53,p.d/2],[-w/2+(i+1)*w/6,h*.53,p.d/2],[-w/2+(i+1)*w/6,h*.66,d/2]],i%2?'#eee2b7':awning);
            g.box('#826141',[0,.65,d/2+.50],[w*.76,1.2,.6]);
            for(let i=0;i<7;i++)g.boulder(-w*.30+i*w*.10,1.35,d/2+.51,.22,.18,.20,i%2?'#e9ae35':'#df6044',i,6);
        }
    }
    function tree(g:SceneryGeometry,p:TownItem,banyan:boolean):void{
        if(banyan){
            g.cylinder('#806a45',[0,2.6,0],.72,5.2,'y',9);
            for(let i=0;i<7;i++){
                const a=i*Math.PI*2/7,x=Math.cos(a)*3.3,z=Math.sin(a)*2.5;
                g.beam([0,3.8,0],[x,7.8,z],.45,.4,'#806a45');
                g.boulder(x,7.9,z,3.0,2.8,2.6,['#42934c','#50a64b','#69b34e'][i%3],a,8);
                if(i%2===0)g.beam([x,6.0,z],[x+.15,.2,z+.1],.11,.10,'#8a7851');
            }
            for(let i=0;i<8;i++){const a=i*Math.PI/4;g.beam([0,.6,0],[Math.cos(a)*1.9,.05,Math.sin(a)*1.7],.26,.22,'#8a7851');}
        }else{
            g.cylinder('#8b7850',[0,1.8,0],.18,3.6,'y',7);
            for(let i=0;i<5;i++){
                const a=i*Math.PI*2/5,x=Math.cos(a)*1.35,z=Math.sin(a)*1.2;
                g.beam([0,2.6,0],[x,4.7,z],.13,.12,'#8b7850');
                g.boulder(x,4.55,z,1.65,1.65,1.55,i%2?'#78bc49':'#5eac49',a,7);
            }
            for(let i=0;i<20;i++){
                const a=i*Math.PI/10,x=Math.cos(a)*2.65,z=Math.sin(a)*2.40,drop=1.7+(i%4)*.3;
                g.face([[x-.12,4.5,z],[x+.18,4.35,z+.10],[x*.89,drop,z*.91]],i%2?'#8bc451':'#65af4b');
            }
        }
    }
    function clock(g:SceneryGeometry):void{
        g.box('#acb7a3',[0,.38,0],[8,.76,8]);g.box('#e5ddbb',[0,6.4,0],[5.2,12.4,5.2]);
        for(const x of [-2.48,2.48])for(const z of [-2.48,2.48])g.box('#86613c',[x,6.4,z],[.22,12.4,.22]);
        for(const side of [-1,1]){
            g.cylinder('#e5bc57',[0,8.6,side*2.68],1.65,.14,'z',20);
            g.cylinder('#f2e7c6',[0,8.6,side*2.78],1.40,.10,'z',20);
            g.beam([0,8.6,side*2.85],[0,9.6,side*2.85],.08,.08,'#395a5f');
            g.beam([0,8.6,side*2.85],[.72,8.15,side*2.85],.09,.09,'#395a5f');
            for(let i=0;i<12;i++){const a=i*Math.PI/6;g.box('#61726b',[Math.sin(a)*1.2,8.6+Math.cos(a)*1.2,side*2.87],[.10,.10,.035]);}
        }
        roof(g,8.9,8.9,12.2,14.8,'#3e5b66');g.cylinder('#d6b65c',[0,14.9,0],.16,.25,'y',8);
    }
    function furniture(g:SceneryGeometry,p:TownItem):void{
        if(p.kind==='planter'){
            g.cylinder('#b98053',[0,.26,0],.60,.52,'y',8);g.cylinder('#deb473',[0,.53,0],.68,.13,'y',8);
            for(let i=0;i<4;i++){const a=i*Math.PI/2;g.boulder(Math.cos(a)*.28,.80,Math.sin(a)*.28,.35,.32,.33,i%2?'#52a447':'#74bb43',a,6);}
            for(let i=0;i<3;i++)g.boulder((i-1)*.22,1.07,.08,.13,.11,.13,p.variant%2?'#ef8658':'#e7c955',i,6);
        }else if(p.kind==='lamp'){
            g.cylinder('#566f6c',[0,1.5,0],.065,3.0,'y',7);g.box('#546e69',[0,3.0,0],[.58,.12,.58]);
            g.box('#e6c779',[0,3.25,0],[.42,.44,.42]);g.box('#486263',[0,3.53,0],[.64,.13,.64]);
        }else if(p.kind==='stall'){
            g.box('#ab7848',[0,.68,0],[4.4,1.3,2.4]);
            for(const x of [-2.1,2.1])for(const z of [-1.1,1.1])g.box('#846144',[x,1.6,z],[.12,3.1,.12]);
            for(let i=0;i<8;i++)g.box(i%2?'#f3e0aa':['#dd6650','#43a6b4','#e0b74b'][Math.abs(p.variant)%3],[-2.1+i*.6,3.08,0],[.6,.16,3.1]);
            for(let i=0;i<12;i++)g.boulder(-1.7+(i%6)*.62,1.44,-.6+Math.floor(i/6)*.8,.24,.22,.24,i%3===0?'#e68d36':i%2?'#78b44b':'#dc6551',i,6);
        }
    }
    function source(g:SceneryGeometry,p:TownItem):void{
        const mesh=farmModels[p.kind],s=p.w/mesh.size[0];
        for(const part of mesh.parts)for(let i=0;i<part.indices.length;i+=3)g.face(part.indices.slice(i,i+3).map(index=>[part.positions[index*3]*s,part.positions[index*3+1]*s,part.positions[index*3+2]*s] as SceneryPoint),windmillPaint(part.color));
    }
    function boat(g:SceneryGeometry,p:TownItem):void{
        const rim:SceneryPoint[]=[[-2.6,.45,0],[-1.9,.45,-.85],[1.9,.45,-.85],[2.6,.45,0],[1.9,.45,.85],[-1.9,.45,.85]];
        g.face([...rim].reverse(),'#be8c51');quad(g,-1.9,1.9,-.48,.48,.23,'#b78249');
        for(let i=0;i<rim.length;i++){const next=(i+1)%rim.length;g.face([rim[i],rim[next],[rim[next][0]*.8,-.05,rim[next][2]*.6],[rim[i][0]*.8,-.05,rim[i][2]*.6]],'#916441');}
        for(const x of [-.9,.9])g.box('#e0bb7e',[x,.53,0],[.22,.18,1.5]);
        g.box('#54a0ac',[0,1.0,0],[1.7,.14,1.5]);
        for(const x of [-.72,.72])for(const z of [-.6,.6])g.box('#886840',[x,.65,z],[.08,.8,.08]);
    }
    items.forEach((p,i)=>{
        const parent=p.kind==='home'?homes[i%homes.length]:p.kind==='willow'?trees[i%trees.length]:p.kind==='stall'?shops[i%shops.length]:p.kind==='boat'?wood:p.kind==='clock'?layer('Town riverside clock tower'):p.kind==='banyan'?layer('Town ancient bridgehead banyan'):small[i%small.length];
        const g=new SceneryGeometry(parent.geometry,[p.x,p.kind==='boat'?-.53:-.13,p.z],p.yaw);
        if(p.kind==='home')home(g,p);
        else if(p.kind==='willow'||p.kind==='banyan')tree(g,p,p.kind==='banyan');
        else if(p.kind==='clock')clock(g);
        else if(p.kind==='boat')boat(g,p);
        else if(farmModels[p.kind])source(g,p);
        else furniture(g,p);
        if(p.kind!=='boat'&&Math.abs(p.z-townRiverZ(p.x))>townCourse.riverHalfWidth+Math.max(p.w,p.d)*.5+2){
            const court=p.kind==='home'||p.kind==='clock'||p.kind==='banyan';
            shadow.softPatch(p.x+.35,p.z+.3,Math.max(1,p.w*.57),Math.max(.8,p.d*.43),-.07,'#82965e',court?townPalette.stone:townPalette.grass);
        }
    });
    return layers;
}
