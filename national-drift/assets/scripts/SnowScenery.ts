import { HarborTrack } from './HarborTrack';
import { snowCourse,snowWaterSpan } from './SnowCourse';
import { snowArtLayout,SnowItem } from './SnowLayout';
import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry,SceneryPoint } from './SceneryGeometry';

export const snowPalette={snow:'#dceef3',water:'#209fd0',cedar:'#2a7158',roof:'#e76b4a'};
interface SnowLayer {name:string;geometry:ModelGeometry;}

/** An open blue lake, snowy cedar forest and a dry, physically narrower outlet bridge. */
export function snowScenery(track:HarborTrack):SnowLayer[]{
    const layers:SnowLayer[]=[],items=snowArtLayout(track),u=track.layoutScale;
    const layer=(name:string):SceneryGeometry=>{const geometry=new ModelGeometry(.82,.18);layers.push({name,geometry});return new SceneryGeometry(geometry);};
    const land=layer('Snow split lake terrain and forest floor'),water=layer('Snow single blue lake and outlet water');
    const shore=layer('Snow sloped white lake banks'),ripples=layer('Snow opaque lake ripples');
    const trees=Array.from({length:8},(_,i)=>layer('Snow cedars with snow-capped foliage '+i));
    const homes=Array.from({length:3},(_,i)=>layer('Snow timber cabins and warm lodges '+i));
    const props=Array.from({length:4},(_,i)=>layer('Snow logs berries rocks and furniture '+i));
    const peaks=layer('Snow distant alpine peaks'),shadow=layer('Snow soft blue contact shadows');
    const bridgeLayer=layer('Snow outlet bridge deck and low red white rails'),markers=layer('Snow roadside reflectors and banks');
    const signs=layer('Snow bridge approach warning signs'),dock=layer('Snow lakeside timber dock');
    const quad=(g:SceneryGeometry,x0:number,x1:number,z0:number,z1:number,y:number,c:string):void=>g.face([[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]],c);
    const extent=230,end=snowCourse.lake.x+snowCourse.lake.rx;
    land.box('#a8bfce',[0,-2.1,0],[extent*2,2.4,extent*2]);
    const xs:number[]=[];for(let x=-extent;x<end;x+=2)xs.push(x);xs.push(end);
    for(let i=0;i<xs.length-1;i++){
        const x=xs[i],xx=xs[i+1],a=snowWaterSpan(x)!,b=snowWaterSpan(xx)!;
        land.face([[x,-.17,-extent],[x,-.17,a[0]-1.5],[xx,-.17,b[0]-1.5],[xx,-.17,-extent]],snowPalette.snow);
        land.face([[x,-.17,a[1]+1.5],[x,-.17,extent],[xx,-.17,extent],[xx,-.17,b[1]+1.5]],snowPalette.snow);
        water.face([[x,-.48,a[0]],[x,-.48,a[1]],[xx,-.48,b[1]],[xx,-.48,b[0]]],snowPalette.water);
        shore.face([[x,-.17,a[0]-1.5],[x,-.48,a[0]],[xx,-.48,b[0]],[xx,-.17,b[0]-1.5]],'#b7d8e5');
        shore.face([[x,-.48,a[1]],[x,-.17,a[1]+1.5],[xx,-.17,b[1]+1.5],[xx,-.48,b[1]]],'#f0f6ef');
    }
    quad(land,end,extent,-extent,extent,-.17,snowPalette.snow);
    for(let x=-40;x<42;x+=8)for(let z=-18;z<25;z+=7){
        const span=snowWaterSpan(x);if(span&&z>span[0]+2&&z<span[1]-2)quad(ripples,x,x+2.2,z,z+.10,-.43,'#83d8e7');
    }
    // Low banks and reflectors emphasize the cleared driving edge without hiding vehicles.
    for(let d=3;d<track.length;d+=6.3)for(const side of [-1,1]){
        const p=track.at(d),b=track.snowBridge!,w=track.widthAt(d)/u;
        if(d>b.start-1&&d<b.end+1)continue;
        const x=p.x/u-p.tz*(w+1.3)*side,z=p.z/u+p.tx*(w+1.3)*side,span=snowWaterSpan(x);
        if(span&&z>span[0]&&z<span[1])continue;
        const g=new SceneryGeometry(markers.geometry,[x,-.12,z],Math.atan2(p.tx,p.tz));
        g.box('#e4f0ef',[0,.43,0],[.14,.86,.14]);g.box('#e25e4d',[0,.73,0],[.18,.30,.18]);
        if(Math.round(d/6.3)%2===0)g.boulder(side*.5,.04,0,.7,.22,1.8,'#eff6f1',d,7);
    }
    const bridge=track.snowBridge!;
    for(let d=bridge.start-1;d<bridge.end+1;d+=2){
        const p=track.at(d),g=new SceneryGeometry(bridgeLayer.geometry,[p.x/u,0,p.z/u],Math.atan2(p.tx,p.tz)),w=track.widthAt(d)/u;
        g.box('#8dabc2',[0,-.15,0],[w*2+.85,.24,2.03/u]);
        for(const side of [-1,1]){
            const x=side*(w+.45);g.box('#dce9ed',[x,.42,0],[.22,.84,.24]);
            g.box('#e46b57',[x,.67,0],[.26,.34,.28]);g.box('#eff8f4',[x,.92,0],[.35,.15,.37]);
            for(const y of [.36,.69])g.box('#6286a4',[x,y,0],[.16,.14,2.05/u]);
            g.box('#64879f',[side*(w+.18),-.40,0],[.40,.55,2.02/u]);
        }
    }
    function cedar(g:SceneryGeometry,p:SnowItem):void{
        const height=p.h,w=p.w*.47;
        g.cylinder('#886848',[0,height*.34,0],.22,height*.68,'y',7);
        for(let row=0;row<3;row++){
            const y=height*(.20+row*.22),r=w*(1-row*.22),tip=height*(.64+row*.17),n=8;
            for(let i=0;i<n;i++){
                const a=i*Math.PI*2/n+p.variant*.19,b=(i+1)*Math.PI*2/n+p.variant*.19;
                const q:SceneryPoint=[Math.cos(a)*r,y,Math.sin(a)*r],s:SceneryPoint=[Math.cos(b)*r,y,Math.sin(b)*r],top:SceneryPoint=[0,tip,0];
                g.face([q,top,s],['#236b52','#2e7d59','#39875c','#25694f'][(i+p.variant)%4]);
                const t=.84,qa:SceneryPoint=[q[0]*t,y+(tip-y)*(1-t)+.045,q[2]*t],sa:SceneryPoint=[s[0]*t,y+(tip-y)*(1-t)+.045,s[2]*t];
                g.face([qa,[0,tip+.045,0],sa],i%2?'#e8f2ef':'#cce3e8');
            }
        }
    }
    function cabin(g:SceneryGeometry,p:SnowItem):void{
        const w=p.w-1.0,d=p.d-(p.kind==='lodge'?5:2),h=p.h*.55,peak=p.h-.4;
        g.box('#a77443',[0,h/2,0],[w,h,d]);g.box('#735640',[0,.24,0],[w+.3,.48,d+.3]);
        for(let y=.7;y<h;y+=.72)for(const side of [-1,1])g.box('#ba8a52',[0,y,side*(d/2+.04)],[w+.15,.14,.12]);
        for(const side of [-1,1]){
            for(const x of [-w*.27,w*.27]){g.box('#624e3c',[x,h*.57,side*(d/2+.10)],[1.8,1.65,.15]);g.box('#f2bf58',[x,h*.57,side*(d/2+.20)],[1.45,1.30,.06]);g.box('#825e3d',[x,h*.57,side*(d/2+.25)],[.10,1.34,.05]);}
            const roof:SceneryPoint[]=side>0?[[-p.w/2,h,d/2+1],[p.w/2,h,d/2+1],[p.w/2,peak,0],[-p.w/2,peak,0]]:[[-p.w/2,peak,0],[p.w/2,peak,0],[p.w/2,h,-d/2-1],[-p.w/2,h,-d/2-1]];
            g.face(roof,snowPalette.roof);
            const zs=side*(d/2-.2),ys=peak-(peak-h)*Math.abs(zs)/(d/2+1)+.06;
            g.face(side>0?[[-p.w/2+1.1,ys,zs],[p.w/2-1.1,ys,zs],[p.w/2-1.1,peak+.06,0],[-p.w/2+1.1,peak+.06,0]]:[[-p.w/2+1.1,peak+.06,0],[p.w/2-1.1,peak+.06,0],[p.w/2-1.1,ys,zs],[-p.w/2+1.1,ys,zs]],'#eff5ed');
            g.face(side>0?[[w/2,h,-d/2],[w/2,h,d/2],[w/2,peak-.2,0]]:[[-w/2,h,d/2],[-w/2,h,-d/2],[-w/2,peak-.2,0]],'#bf8850');
        }
        g.box('#72543b',[0,1.35,d/2+.12],[1.5,2.7,.20]);g.box('#cba46a',[0,.16,d/2+.7],[3.4,.30,1.4]);
        g.box('#69818e',[w*.22,peak-.65,-.8],[.9,2.0,.85]);g.box('#eef5ef',[w*.22,peak+.42,-.8],[1.18,.18,1.08]);
        if(p.kind==='lodge'){
            g.box('#a97a45',[0,.34,d/2+1.4],[w*.8,.6,2.3]);
            for(const x of [-w*.34,w*.34])g.box('#936a44',[x,1.35,d/2+2.2],[.17,2.1,.17]);
            g.box('#c5985b',[0,2.3,d/2+2.2],[w*.75,.16,.16]);
        }
    }
    function logs(g:SceneryGeometry):void{
        for(let row=0;row<2;row++)for(let i=0;i<3-row;i++){
            const x=-1.3+i*1.15+row*.55,y=.5+row*.88;
            g.cylinder('#93663e',[x,y,0],.52,4.0,'z',8);g.cylinder('#d6ac6a',[x,y,2.025],.40,.045,'z',8);
            g.cylinder('#ba8e50',[x,y,2.055],.13,.045,'z',8);
        }
        g.box('#edf5f0',[0,1.99,0],[3.4,.16,3.7]);
    }
    function yard(g:SceneryGeometry):void{
        g.box('#9f7b4b',[0,2.2,-3.5],[11,4.4,7]);g.box('#50929b',[0,4.55,-3.5],[12,.34,8]);g.box('#eef4eb',[0,4.79,-3.5],[11.3,.14,7.3]);
        g.box('#5d6354',[0,1.8,.06],[8.6,3.6,.15]);
    }
    function minor(g:SceneryGeometry,p:SnowItem):void{
        if(p.kind==='logs')logs(g);
        else if(p.kind==='rocks'){
            for(let i=0;i<3;i++){g.boulder(-1.2+i,.4+(i%2)*.22,Math.sin(i)*.5,.85,.68,.8,'#849fad',i,7);g.boulder(-1.2+i,.9+(i%2)*.22,Math.sin(i)*.5,.69,.22,.64,'#eff5f0',i,7);}
        }else{
            for(let i=0;i<4;i++){const a=i*Math.PI/2;g.boulder(Math.cos(a)*.6,.43,Math.sin(a)*.6,.6,.45,.55,'#417e63',a,6);g.boulder(Math.cos(a)*.6,.77,Math.sin(a)*.6,.49,.14,.46,'#eef5ed',a,6);g.boulder(Math.cos(a)*.9,.55,Math.sin(a)*.9,.11,.11,.11,'#e56d55',a,6);}
        }
    }
    function mountain(g:SceneryGeometry,p:SnowItem):void{
        for(let i=0;i<7;i++){
            const a=i*Math.PI*2/7,b=(i+1)*Math.PI*2/7,q:SceneryPoint=[Math.cos(a)*p.w*.48,0,Math.sin(a)*p.d*.48],s:SceneryPoint=[Math.cos(b)*p.w*.48,0,Math.sin(b)*p.d*.48];
            g.face([q,[0,p.h,0],s],i%2?'#7eacbd':'#6394b2');
            g.face([[q[0]*.43,p.h*.57+.08,q[2]*.43],[0,p.h+.08,0],[s[0]*.43,p.h*.57+.08,s[2]*.43]],'#edf6f4');
        }
    }
    items.forEach((p,i)=>{
        const parent=p.kind==='cedar'?trees[i%8]:p.kind==='lodge'||p.kind==='cabin'?homes[i%3]:p.kind==='mountain'?peaks:p.kind==='sign'?signs:p.kind==='dock'?dock:props[i%4];
        const g=new SceneryGeometry(parent.geometry,[p.x,-.12,p.z],p.yaw);
        if(p.kind==='cedar')cedar(g,p);
        else if(p.kind==='lodge'||p.kind==='cabin')cabin(g,p);
        else if(p.kind==='mountain')mountain(g,p);
        else if(p.kind==='yard'){
            yard(g);for(const x of [-6,4])logs(new SceneryGeometry(parent.geometry,[p.x+x,-.12,p.z+4]));
        }else if(p.kind==='dock'){
            for(let j=0;j<9;j++)g.box('#b58b54',[-4.8+j*1.2,.10,0],[1.12,.22,7.4]);
            for(const x of [-4.6,4.6])for(const z of [-3.3,3.3])g.box('#806648',[x,-.1,z],[.16,1.4,.16]);
            g.cylinder('#e87553',[3.7,.46,1.8],.40,.15,'y',12);g.cylinder('#e9e2bc',[3.7,.55,1.8],.23,.06,'y',12);
        }else if(p.kind==='sign'){
            for(const x of [-.9,.9])g.box('#7a8c99',[x,.7,0],[.10,1.4,.10]);g.box('#397eaa',[0,1.6,0],[2.6,.9,1.4]);
            for(const s of [-1,1]){g.beam([-.7,2.08,s*.43],[.3,2.08,s*.18],.10,.04,'#edf7f1');g.beam([.3,2.08,s*.18],[.1,2.08,s*.45],.10,.04,'#edf7f1');}
        }else minor(g,p);
        if(p.kind!=='dock'&&p.kind!=='mountain')shadow.softPatch(p.x+.3,p.z+.4,p.w*.49,p.d*.40,-.095,'#acc7d5',snowPalette.snow);
    });
    return layers;
}
