import { HarborTrack } from './HarborTrack';
import { twilightCourse } from './TwilightCourse';
import { twilightArtLayout,TwilightItem } from './TwilightLayout';
import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry,SceneryPoint } from './SceneryGeometry';

export const twilightPalette={ground:'#202c4d',road:'#344761',grass:'#288754',cyan:'#1cdae9',coral:'#e75c8f'};
interface CityLayer {name:string;geometry:ModelGeometry;}

/** Bright baked twilight colors keep the road readable without expensive dynamic lights. */
export function twilightScenery(track:HarborTrack):CityLayer[]{
    const layers:CityLayer[]=[],items=twilightArtLayout(track),u=track.layoutScale;
    const layer=(name:string):SceneryGeometry=>{const geometry=new ModelGeometry(.88,.12);layers.push({name,geometry});return new SceneryGeometry(geometry);};
    const land=layer('Twilight ground and planted park'),paving=layer('Twilight sidewalks and urban block paving');
    const shops=Array.from({length:6},(_,i)=>layer('Twilight illuminated shops and apartments '+i));
    const trees=Array.from({length:4},(_,i)=>layer('Twilight park and street trees '+i));
    const furniture=Array.from({length:4},(_,i)=>layer('Twilight bus shelters cafes lamps and planters '+i));
    const stadium=layer('Twilight open oval stadium and floodlights'),fountain=layer('Twilight park fountain and raised opaque water');
    const viaduct=layer('Twilight peripheral viaduct and piers'),skyline=layer('Twilight distant lit skyline');
    const arrows=layer('Twilight forward curve warning chevrons'),shadows=layer('Twilight soft contact shadows');
    const quad=(g:SceneryGeometry,x0:number,x1:number,z0:number,z1:number,y:number,c:string):void=>g.face([[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]],c);
    land.box('#384d67',[0,-2.1,0],[470,2.4,470]);quad(land,-235,235,-235,235,-.17,twilightPalette.ground);
    // Shared disjoint paving cells join shops into blocks; no overlapping courtyard planes.
    const compounds=items.filter(p=>p.kind==='shop'||p.kind==='block'||p.kind==='stadium');
    for(let x=-149;x<151;x+=3)for(let z=-135;z<145;z+=3){
        const cx=x+1.5,cz=z+1.5,park=Math.hypot((cx-twilightCourse.park.x)/37,(cz-twilightCourse.park.z)/25)<1;
        if(!park&&!compounds.some(p=>Math.abs(cx-p.x)<p.w/2+3&&Math.abs(cz-p.z)<p.d/2+3))continue;
        if([[x,z],[x+3,z],[x,z+3],[x+3,z+3]].some(([xx,zz])=>{const p=track.project(xx*u,zz*u);return Math.hypot(xx*u-p.x,zz*u-p.z)<track.widthAt(p.distance)+1.9;}))continue;
        quad(park?land:paving,x,x+3,z,z+3,-.12,park?twilightPalette.grass:'#64779a');
    }
    quad(paving,-31,31,.3,1.7,-.065,'#a2a4b5');
    quad(paving,-.7,.7,-22,24,-.065,'#a2a4b5');
    for(let d=0;d<track.length;d+=2){
        const a=track.at(d),b=track.at(d+2);
        for(const side of [-1,1]){
            const at=(p:typeof a,l:number):SceneryPoint=>[(p.x-p.tz*l*side)/u,-.055,(p.z+p.tx*l*side)/u];
            paving.face([at(a,track.widthAt(a.distance)+.55),at(b,track.widthAt(b.distance)+.55),at(b,track.widthAt(b.distance)+2.0),at(a,track.widthAt(a.distance)+2.0)],'#7f94b1');
        }
    }
    function shop(g:SceneryGeometry,p:TwilightItem):void{
        const w=p.w-.6,d=p.d-3.0,h=p.h-.8,color=['#2b3c75','#6b4286','#a45465','#2d7586'][p.variant%4];
        g.box(color,[0,h/2,0],[w,h,d]);g.box('#bbc0d0',[0,.24,0],[w+.14,.48,d+.14]);
        g.box('#7e90b2',[0,h+.13,0],[w+.4,.30,d+.4]);g.box(['#13c4d8','#d7429e','#ed9d32'][p.variant%3],[0,h+.32,0],[w+.45,.13,d+.45]);
        for(const side of [-1,1])for(let row=0;row<Math.max(1,Math.floor(h/2.7));row++)for(const x of [-w*.27,w*.27]){
            const y=1.6+row*2.5;g.box('#405875',[x,y,side*(d/2+.05)],[1.55,1.55,.10]);
            g.box((p.variant+row)%3?'#ffab35':'#2bd5e1',[x,y,side*(d/2+.13)],[1.23,1.25,.06]);g.box('#7184a1',[x,y,side*(d/2+.18)],[.075,1.27,.04]);
        }
        if(p.kind==='shop'){
            g.box('#50718b',[0,1.65,d/2+.10],[w*.65,2.8,.15]);g.box('#ffb242',[0,1.65,d/2+.20],[w*.57,2.5,.05]);
            g.box('#536a86',[0,1.65,d/2+.25],[.12,2.5,.04]);
            for(let i=0;i<8;i++)g.face([[-w/2+i*w/8,3.3,d/2],[-w/2+i*w/8,2.8,d/2+1.2],[-w/2+(i+1)*w/8,2.8,d/2+1.2],[-w/2+(i+1)*w/8,3.3,d/2]],i%2?'#e8d6bc':['#e34d9c','#16becd','#f1924d'][p.variant%3]);
            g.box('#465f79',[0,3.8,d/2+.11],[w*.78,.53,.12]);g.box('#66d6de',[0,3.8,d/2+.19],[w*.59,.10,.06]);
        }
    }
    function tree(g:SceneryGeometry,p:TwilightItem):void{
        g.cylinder('#867154',[0,1.7,0],.18,3.4,'y',7);
        const colors=p.variant%4===0?['#9d53b6','#c562b8','#774398']:['#1d8d59','#43ae6b','#267c5c'];
        for(let i=0;i<5;i++){const a=i*Math.PI*2/5;g.beam([0,2.3,0],[Math.cos(a)*1.1,3.7,Math.sin(a)*1.1],.12,.12,'#867154');g.boulder(Math.cos(a)*.85,3.9,Math.sin(a)*.85,1.50,1.56,1.45,colors[i%3],a,7);}
    }
    function bench(g:SceneryGeometry):void{
        g.box('#bb8b6a',[0,.75,0],[3.8,.18,1.1]);g.box('#caa278',[0,1.25,-.45],[3.8,.95,.14]);for(const x of [-1.3,1.3])g.box('#536f7a',[x,.35,0],[.16,.7,.85]);
    }
    function minor(g:SceneryGeometry,p:TwilightItem):void{
        if(p.kind==='bench')bench(g);
        else if(p.kind==='planter'){
            g.box('#9daabd',[0,.25,0],[1.6,.5,1.6]);g.box('#c0c1c8',[0,.54,0],[1.8,.14,1.8]);
            for(let i=0;i<4;i++){const a=i*Math.PI/2;g.boulder(Math.cos(a)*.35,.80,Math.sin(a)*.35,.42,.35,.40,'#5ba87c',a,6);g.boulder(Math.cos(a)*.45,1.05,Math.sin(a)*.45,.16,.13,.16,p.variant%2?'#edb776':'#e889b7',a,6);}
        }else if(p.kind==='lamp'){
            g.cylinder('#698b9c',[0,1.65,0],.065,3.3,'y',7);g.box('#516d88',[0,3.30,0],[.80,.12,.80]);g.box('#f1cc85',[0,3.55,0],[.58,.46,.58]);g.box('#7391a7',[0,3.84,0],[.85,.12,.85]);
        }else if(p.kind==='cafe'){
            g.cylinder('#9d7e6a',[0,.58,0],.075,1.16,'y',7);g.cylinder('#d0aa80',[0,1.17,0],1.2,.12,'y',12);g.cylinder('#927c71',[0,2.13,0],.055,1.85,'y',7);
            for(let i=0;i<8;i++){const a=i*Math.PI/4,b=(i+1)*Math.PI/4;g.face([[Math.cos(a)*2.7,2.55,Math.sin(a)*2.2],[0,3.35,0],[Math.cos(b)*2.7,2.55,Math.sin(b)*2.2]],i%2?'#ecc3be':'#d744a4');}
            for(const x of [-1.9,1.9])g.box('#75b2bd',[x,.55,0],[.55,.7,.65]);
        }else if(p.kind==='bus'){
            g.box('#7eafc2',[0,.20,0],[7.3,.4,3.1]);g.box('#4886a7',[0,3.35,0],[7.4,.24,3.4]);
            for(const x of [-3.3,3.3])for(const z of [-1.3,1.3])g.box('#7ba8bc',[x,1.7,z],[.12,3.4,.12]);
            g.box('#5596af',[0,1.75,-1.3],[6.5,2.8,.10]);g.box('#8ed4d7',[-1.7,1.8,-1.22],[2.4,1.9,.05]);g.box('#eac17e',[1.7,1.8,-1.22],[2.4,1.9,.05]);bench(g);
        }
    }
    function fountainScene(g:SceneryGeometry):void{
        g.patch(0,0,10.6,9.4,.16,'#a0b1c3',0,32);
        const ring=(r:number,y:number):SceneryPoint[]=>Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12)*r,y,Math.sin(i*Math.PI/12)*r]);
        const outer=ring(7,.65),inner=ring(6.3,.65),low=ring(7,.18);g.band(outer,inner,['#abc0ce']);
        for(let i=0;i<24;i++){const j=(i+1)%24;g.face([low[i],outer[i],outer[j],low[j]],'#6e8fa8');}
        g.cylinder('#40c5d5',[0,.45,0],6.28,.12,'y',24);g.cylinder('#83cbd8',[0,1.05,0],1.35,1.4,'y',12);g.cylinder('#e1d6bf',[0,1.84,0],1.75,.20,'y',16);
        g.cylinder('#64cddc',[0,2.40,0],.18,1.0,'y',9);
        for(let i=0;i<10;i++){const a=i*Math.PI/5,c=Math.cos(a),s=Math.sin(a);g.beam([c*.4,2.8,s*.4],[c*1.8,3.0,s*1.8],.055,.065,'#96e4e7');g.beam([c*1.8,3.0,s*1.8],[c*3.7,.57,s*3.7],.055,.065,'#64d6df');}
    }
    function stadiumScene(g:SceneryGeometry,p:TwilightItem):void{
        const rx=p.w/2-.4,rz=p.d/2-.4,n=32;
        const ring=(x:number,z:number,y:number):SceneryPoint[]=>Array.from({length:n},(_,i)=>[Math.cos(i*Math.PI*2/n)*x,y,Math.sin(i*Math.PI*2/n)*z]);
        const outside=ring(rx,rz,2.4),ground=ring(rx,rz,.08);
        for(let i=0;i<n;i++){const j=(i+1)%n;g.face([ground[i],outside[i],outside[j],ground[j]],'#7892ad');}
        for(let row=0;row<3;row++)g.band(ring(rx-.8-row*1.3,rz-.8-row*.85,2.9+row*.45),ring(rx-1.8-row*1.3,rz-1.55-row*.85,2.9+row*.45),['#7b92bd','#5cb3c5','#cc8ea9']);
        g.patch(0,0,9.3,5.4,.21,'#5baf77',0,32);
        for(const z of [-4.2,4.2])g.beam([-7.6,.24,z],[7.6,.24,z],.08,.025,'#e7f0cf');for(const x of [-7.6,7.6,0])g.beam([x,.24,-4.2],[x,.24,4.2],.08,.025,'#e7f0cf');
        const roof=ring(rx+.10,rz+.10,5.5),opening=ring(rx*.65,rz*.62,4.8);g.band(roof,opening,['#d5d8e8','#b4c3df','#c8b8db','#dfe7e9']);
        for(let i=0;i<n;i+=4){g.beam(ground[i],roof[i],.15,.15,'#e2dde7');g.beam(roof[i],opening[i],.14,.12,'#edf0ed');}
        for(const x of [-14,14])for(const z of [-8,8]){g.box('#9db8ca',[x,3.2,z],[.16,6.4,.16]);g.box('#f2daa0',[x,6.65,z],[1.5,.50,.45]);}
    }
    function viaductScene(g:SceneryGeometry):void{
        g.box('#859bb7',[0,8.6,0],[17,.65,76]);g.box('#586e90',[0,8.98,0],[14.8,.13,76]);
        for(const side of [-1,1]){g.box('#adbbce',[side*8.0,9.5,0],[.28,1.2,76]);g.box('#c1d5df',[side*8.0,10.15,0],[.44,.16,76]);}
        for(const z of [-29,-10,10,29])for(const x of [-5.5,5.5]){g.box('#8296ae',[x,4.0,z],[1.1,8.0,1.3]);g.box('#acb8cb',[x,7.85,z],[3.2,.5,2]);}
        for(let z=-34;z<36;z+=10)g.box('#d5cda7',[0,9.08,z],[.12,.03,3.5]);
    }
    items.forEach((p,i)=>{
        const parent=p.kind==='stadium'?stadium:p.kind==='fountain'?fountain:p.kind==='viaduct'?viaduct:p.kind==='tower'?skyline:p.kind==='shop'||p.kind==='block'?shops[i%6]:p.kind==='tree'?trees[i%4]:p.kind==='arrow'?arrows:furniture[i%4];
        const g=new SceneryGeometry(parent.geometry,[p.x,-.12,p.z],p.yaw);
        if(p.kind==='stadium')stadiumScene(g,p);
        else if(p.kind==='fountain')fountainScene(g);
        else if(p.kind==='viaduct')viaductScene(g);
        else if(p.kind==='shop'||p.kind==='block'||p.kind==='tower')shop(g,p);
        else if(p.kind==='tree')tree(g,p);
        else if(p.kind==='arrow'){
            for(const x of [-1,1])g.box('#71849b',[x,.65,0],[.10,1.3,.10]);g.box('#4a617f',[0,1.4,0],[2.9,.44,1.2]);
            for(const x of [-.65,.55]){g.beam([x-.30,1.66,-.34],[x+.25,1.66,0],.15,.035,'#f4d58d');g.beam([x+.25,1.66,0],[x-.30,1.66,.34],.15,.035,'#f4d58d');}
        }else minor(g,p);
        const green=Math.hypot((p.x-twilightCourse.park.x)/37,(p.z-twilightCourse.park.z)/25)<1;
        const courtyard=compounds.some(q=>Math.abs(p.x-q.x)<q.w/2+3&&Math.abs(p.z-q.z)<q.d/2+3),surface=green?twilightPalette.grass:courtyard?'#64779a':twilightPalette.ground;
        if(p.kind!=='fountain'&&p.kind!=='viaduct'&&p.kind!=='tower')shadows.softPatch(p.x+.35,p.z+.4,p.w*.49,p.d*.40,-.085,green?'#236a44':'#182341',surface);
        if(p.kind==='lamp')shadows.softPatch(p.x,p.z,1.9,1.6,-.075,'#b2a052',surface);
    });
    return layers;
}
