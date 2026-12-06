import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';
import { mountainWatercourse } from './MountainWatercourse';

export interface GorgeLayer { name:string; geometry:ModelGeometry; transparent?:boolean; }
export interface GorgeArt {
    lip:SceneryPoint[];
    layers:GorgeLayer[];
    contains(x:number,z:number,margin?:number):boolean;
}

/** An asymmetric eroded ravine: independently fractured banks, scree and a rock-ledged cascade. */
export function mountainGorge(cx:number,cz:number):GorgeArt {
    const layers:GorgeLayer[]=[];
    const layer=(name:string,transparent=false):SceneryGeometry=>{
        const geometry=new ModelGeometry(.64,.36);layers.push({name,geometry,transparent});return new SceneryGeometry(geometry);
    };
    const cliff=layer('Mountain naturally fractured gorge walls');
    const talus=layer('Mountain wet talus, moss and shoreline debris');
    const water=layer('Mountain turquoise gorge stream and waterfall');
    const foam=layer('Mountain cascade foam, rivulets and rock-pool ripples',true);
    let seed=310753;
    const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const pick=(colors:string[]):string=>colors[Math.floor(random()*colors.length)];
    const controls:[number,number][]=[[17.4,0],[14.2,4],[15.4,8],[10.6,12.4],[5.2,16.4],[-1,19.3],
        [-7.5,18.4],[-12,20.5],[-19,18.2],[-22.7,13],[-20.9,9],[-19,4],[-17.4,0],
        [-18.6,-5],[-15.7,-10],[-13.8,-15],[-9.2,-17.8],[-4.8,-20.6],[1,-22],
        [6.2,-18.5],[11,-17],[13.2,-12],[17.3,-7],[15.8,-2.9]];
    const knots=controls.map(([x,z],i)=>({x,z,a:i===0?0:(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2)}));
    knots.push({...knots[0],a:Math.PI*2});
    const n=96;
    const lip:SceneryPoint[]=Array.from({length:n},(_,i)=>{
        const a=i*Math.PI*2/n,j=knots.findIndex(k=>k.a>a),p=knots[j-1],q=knots[j],t=(a-p.a)/(q.a-p.a);
        return [cx+p.x+(q.x-p.x)*t,-.28,cz+p.z+(q.z-p.z)*t];
    });
    function contains(x:number,z:number,margin=0):boolean {
        let inside=false;
        for(let i=0,j=n-1;i<n;j=i++) {
            const a=lip[i],b=lip[j];
            if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;
            if(margin>0) {
                const dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz)));
                if(Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t)<margin)return true;
            }
        }
        return inside;
    }
    const depths=[0,.085,.205,.34,.465,.61,.76,.89,1];
    const scales=[1,1.005,.95,.94,.86,.81,.80,.745,.70];
    const rings=depths.map((d,row)=>lip.map((p,i):SceneryPoint=>{
        if(row===0)return p;
        const a=i*Math.PI*2/n,fracture=Math.sin(i*1.74+row*1.8)*.025+Math.cos(i*.61-row*.9)*.023;
        const bank=Math.cos(a-.7)*.035*d, f=scales[row]+fracture*Math.sin(d*Math.PI)+bank;
        return [cx+(p[0]-cx)*f-1.5*d*Math.sin(a*.5),
            -.28-13.1*d+Math.sin(i*.48+row*1.4)*.72*Math.sin(Math.PI*d),
            cz+(p[2]-cz)*(f+.05*d)+.5*d*Math.cos(a*2)];
    }));
    function rockColor(i:number,d:number):string {
        const wave=Math.sin(i*.39)*5+Math.cos(i*.14+1.1)*4;
        const channels=[165-49*d+wave,178-35*d+wave*.7,154-25*d+wave*.6];
        return '#'+channels.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
    }
    for(let row=1;row<rings.length;row++)for(let i=0;i<n;i++) {
        const j=(i+1)%n,a=rings[row-1][i],b=rings[row][i],c=rings[row][j],d=rings[row-1][j];
        const ca=rockColor(i,depths[row-1]),cb=rockColor(i,depths[row]),cc=rockColor(j,depths[row]),cd=rockColor(j,depths[row-1]);
        if((i+row)%2) {
            cliff.geometry.gradientPolygon([a,b,d],[ca,cb,cd]);
            cliff.geometry.gradientPolygon([b,c,d],[cb,cc,cd]);
        } else {
            cliff.geometry.gradientPolygon([a,b,c],[ca,cb,cc]);
            cliff.geometry.gradientPolygon([a,c,d],[ca,cc,cd]);
        }
    }
    // A dry, uneven stone bed remains visible beside the narrower winding watercourse.
    const floor=rings[rings.length-1].map((p):SceneryPoint=>[p[0],-13.43,p[2]]);
    const innerBed=floor.map((p,i):SceneryPoint=>[cx+(p[0]-cx)*.65,-13.30+Math.sin(i*.73)*.11,cz+(p[2]-cz)*.65]);
    for(let i=0;i<n;i++) {
        const j=(i+1)%n,color=['#839685','#8c9c87','#879a86'][Math.floor(i/9)%3];
        cliff.geometry.gradientPolygon([floor[i],innerBed[i],innerBed[j],floor[j]],[color,'#8b9c87','#8b9c87',color]);
        cliff.face([[cx-1,-13.43,cz],innerBed[j],innerBed[i]],'#8b9c87');
    }
    function inwardFace(points:SceneryPoint[],color:string):void {
        const [a,b,c]=points,u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);
        const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
        const px=points.reduce((s,p)=>s+p[0],0)/points.length,pz=points.reduce((s,p)=>s+p[2],0)/points.length;
        talus.face(nx*(cx-px)+nz*(cz-pz)+ny*.9<0?[...points].reverse():points,color);
    }
    // Angular slabs share their back corners with the cliff. There are no floating ledge props.
    for(let i=3;i<n;i+=5) {
        const row=2+(i%4),j=(i+2)%n,a=rings[row-1][i],b=rings[row-1][j],c=rings[row+1][j],d=rings[row+1][i];
        const x=(a[0]+b[0]+c[0]+d[0])/4,z=(a[2]+b[2]+c[2]+d[2])/4,normal=Math.hypot(cx-x,cz-z);
        const tip:SceneryPoint=[x+(cx-x)/normal*(.7+random()*1.3),(a[1]+c[1])*.5+.1,z+(cz-z)/normal*(.7+random()*1.3)];
        inwardFace([a,b,tip],pick(['#a7b39c','#94a88f','#9faf99']));
        inwardFace([b,c,tip],'#80988a');inwardFace([c,d,tip],'#748e82');inwardFace([d,a,tip],'#8ba28f');
        if(i%3===0) {
            const q:SceneryPoint=[tip[0],tip[1]+.02,tip[2]],r:SceneryPoint=[(a[0]+q[0])*.5,(a[1]+q[1])*.5+.02,(a[2]+q[2])*.5];
            inwardFace([a,r,q],'#819f7d');
        }
    }
    for(let i=0;i<140;i++) {
        const index=Math.floor(random()*n),p=floor[index],r=.26+random()*.70,t=.06+random()*.16;
        const x=p[0]+(cx-p[0])*t,z=p[2]+(cz-p[2])*t;
        talus.boulder(x,-13.20+random()*.15,z,r,.28+random()*.65,r*.81,
            pick(['#9ead96','#889e8d','#a9b39b','#839b8a']),i,7);
    }
    for(let i=0;i<14;i++) {
        const p=rings[1][(i*7+3)%n],q=rings[4][(i*7+3)%n];
        const t=.25+random()*.4,x=p[0]+(q[0]-p[0])*t,z=p[2]+(q[2]-p[2])*t,y=p[1]+(q[1]-p[1])*t;
        talus.boulder(x+(cx-x)*.005,y,z+(cz-z)*.005,.32+random()*.36,.16,.31+random()*.3,'#779a78',i,7);
    }

    function riverSurface(path:SceneryPoint[],widths:number[],edge:string,center:string,target=water):void {
        const banks=path.map((p,i)=>{
            const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
            const nx=-dz/length,nz=dx/length,w=widths[i];
            return {left:[p[0]+nx*w,p[1],p[2]+nz*w] as SceneryPoint,right:[p[0]-nx*w,p[1],p[2]-nz*w] as SceneryPoint};
        });
        for(let i=0;i<path.length-1;i++) {
            target.geometry.gradientPolygon([banks[i].left,banks[i+1].left,path[i+1],path[i]],[edge,edge,center,center]);
            target.geometry.gradientPolygon([path[i],path[i+1],banks[i+1].right,banks[i].right],[center,center,edge,edge]);
        }
    }
    const world=(p:SceneryPoint):SceneryPoint=>[cx+p[0],p[1],cz+p[2]];
    const course=mountainWatercourse();
    const stream=course.stream.points.map(world),widths=course.stream.widths;
    riverSurface(stream.map(p=>[p[0],-13.22,p[2]]),widths.map(w=>w+1.25),'#92b5a1','#71afa5');
    riverSurface(stream,widths,'#65b3ac','#3e9ea6');
    for(let i=2;i<stream.length-1;i+=3) {
        const p=stream[i],side=i%2?1:-1;
        talus.boulder(p[0]+side*(widths[i]+.25),-13.03,p[2],.36+random()*.4,.40,.42+random()*.5,'#7d9c8f',i,8);
    }
    // A wider impact pool is irregular and partly broken up by talus, rather than filling the entire gorge.
    water.patch(cx+.7,cz-12.0,3.75,2.7,-13.08,'#6ab5ad',.6,23);
    water.patch(cx+.2,cz-12.2,2.6,1.85,-13.06,'#73c0b4',.6,23);

    const inlet=course.inlet.points.map(world);
    riverSurface(inlet.map(p=>[p[0],-.23,p[2]]),inlet.map((_,i)=>1.45+Math.sin(i*.7)*.19),'#8da88b','#9cbaa0');
    riverSurface(inlet,course.inlet.widths,'#79b8ab','#4ba5a3');
    for(let i=2;i<inlet.length;i+=4)for(const side of [-1,1]) {
        const p=inlet[i];talus.boulder(p[0]+side*(1.05+random()*.13),-.01,p[2],.22+random()*.26,.26,.25+random()*.23,'#a4b39b',i,7);
    }
    // Wet ledges physically back the short runs and the two intermediate pools.
    const wetRocks:Array<[number,number,number,number,number,number]>=[
        [-.1,-5.35,-19.7,3.25,1.60,2.15],[-4.4,-8.6,-19.5,2.8,2.45,2.5],
        [-1.8,-10.6,-15.7,3.0,1.20,2.1],[2.0,-11.7,-14.1,1.55,1.35,1.7],
        [-4.1,-12.4,-12.7,1.75,.95,1.6],[3.2,-2.7,-22.0,1.8,1.6,2.6]];
    function wetSlab(x:number,y:number,z:number,rx:number,ry:number,rz:number,phase:number):void {
        const outline=[[-1,-.8],[-.3,-1],[.7,-.85],[1,.05],[.55,.9],[-.65,.7],[-.95,.1]];
        const rings=[[-.75,.90],[.20,1],[.85,.66]].map(([h,f])=>outline.map(([px,pz],i):SceneryPoint=>[
            x+px*rx*f,y+ry*(h+Math.sin(i*2.2+phase)*.10),z+pz*rz*f-.18*rz*(h+.75)]));
        for(let row=1;row<3;row++)for(let i=0;i<outline.length;i++) {
            const j=(i+1)%outline.length;talus.face([rings[row-1][i],rings[row][i],rings[row][j],rings[row-1][j]],
                row===1?'#6b887b':'#819a87');
        }
        talus.face([...rings[2]].reverse(),'#8ba18b');
    }
    for(let i=0;i<wetRocks.length;i++) {
        const [x,y,z,rx,ry,rz]=wetRocks[i];wetSlab(cx+x,y,cz+z,rx,ry,rz,i*.7);
    }
    // Moving sheets, foam streaks, expanding rings and mist are owned by MountainWater.
    for(const [x,y,z,rx,rz] of [[.0,-3.78,-19.3,1.4,.55],[-1.5,-9.32,-14.6,1.6,.58],[.3,-12.96,-11.7,2.3,1.3]]) {
        foam.softPatch(cx+x,cz+z,rx*.86,rz*.83,y+.035,'#e6f5e9ae','#9fd3c000');
    }
    for(let i=0;i<16;i++) {
        const p=floor[(i*7+3)%n],a=random()*6.28;
        talus.boulder(p[0]+Math.cos(a)*.5,-13.08,p[2]+Math.sin(a)*.5,.35,.24,.32,'#7da185',i,7);
    }
    return {lip,layers,contains};
}
