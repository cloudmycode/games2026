import { HarborTrack } from './HarborTrack';
import { ModelGeometry } from './VehicleModels';
import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';
import { farmModels } from './FarmModelData';
import { windmillCourse, windmillLayout } from './WindmillCourse';
import { windmillFarmLayout } from './WindmillFarmLayout';
import { windmillPalette as palette, windmillPaint } from './WindmillPalette';

export interface VillageLayer { name: string; geometry: ModelGeometry; }
export const villageScale = (track: HarborTrack): number => track.samples[0].x / windmillLayout[0].x;
export const millRotorPivot: SceneryPoint = [0, .890495, -.28489];
export const millModelScale = 17 / farmModels.Windmill.size[1];
const isSail = (part: { positions: number[]; color: string }, indices: number[]): boolean => part.color === '#ffcfaf'
    || part.color === '#2a404d' && indices.every(i => part.positions[i*3+1] > .50 && part.positions[i*3+2] >= -.294 && part.positions[i*3+2] <= -.275);
export function windmillRotor(): ModelGeometry {
    const geometry=new ModelGeometry(.85,.15),g=new SceneryGeometry(geometry);
    const s=millModelScale;
    for(const part of farmModels.Windmill.parts)for(let i=0;i<part.indices.length;i+=3){
        const ids=part.indices.slice(i,i+3);if(!isSail(part,ids))continue;
        g.face(ids.map(index=>[
        (part.positions[index*3]-millRotorPivot[0])*s,
        (part.positions[index*3+1]-millRotorPivot[1])*s*.90,
        (part.positions[index*3+2]-millRotorPivot[2])*s,
    ] as SceneryPoint),windmillPaint(part.color));}
    return geometry;
}

/** Farm FBX props and a hand-laid landscape. Road coordinates remain authoritative. */
export function windmillScenery(track: HarborTrack): VillageLayer[] {
    const layers: VillageLayer[] = [], scale = villageScale(track);
    const layout=windmillFarmLayout(track);
    const layer = (name: string): SceneryGeometry => {
        const geometry = new ModelGeometry(.79, .21); layers.push({ name, geometry }); return new SceneryGeometry(geometry);
    };
    const ground=layer('Village meadow and bevelled earth'), banks=layer('Irrigation canal sculpted banks and bed');
    const water=layer('Irrigation canal opaque blue water'), glints=layer('Irrigation canal broad water highlights');
    const paths=layer('Farm lanes and field boundaries'), fields=Array.from({length:8},(_,i)=>layer('Golden rice parcels '+i));
    const crops=Array.from({length:10},(_,i)=>layer('Dense rice rows and golden grain '+i));
    const shadows=layer('Farm soft contact shadows');
    let propIndex=0, seed=8147;
    const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const clearance=(x:number,z:number):number=>{const p=track.project(x*scale,z*scale);return (Math.hypot(x*scale-p.x,z*scale-p.z)-track.halfWidth)/scale;};
    const shadow=(x:number,z:number,r:number):void=>{
        if(Math.abs(z-windmillCourse.canalZ)<4+r*.85)return;
        const yard=layout.yards.find(a=>Math.abs(x-a.x)<a.w/2&&Math.abs(z-a.z)<a.d/2);
        const outside=yard?(yard.name==='Orchard'?palette.orchard:palette.yard):palette.grass;
        shadows.softPatch(x+.5,z+.4,r*1.12,r*.75,-.075,yard?'#9b804b':'#477d32',outside);
    };
    function prop(name:string,x:number,z:number,size:number,yaw=0,height=1,group?:SceneryGeometry):void {
        const source=farmModels[name], s=size/Math.max(...source.size), g=group||layer('Farm FBX '+name+' '+propIndex++);
        const geometry=new SceneryGeometry(g.geometry,[x,-.13,z],yaw);
        for(const part of source.parts){
            for(let i=0;i<part.indices.length;i+=3){
            if(name==='Windmill'&&isSail(part,part.indices.slice(i,i+3)))continue;
            const points=part.indices.slice(i,i+3).map(index=>[part.positions[index*3]*s,part.positions[index*3+1]*s*height,part.positions[index*3+2]*s] as SceneryPoint);
            const roof=name==='Granary'&&part.color==='#945626'&&part.indices.slice(i,i+3).every(index=>part.positions[index*3+1]>source.size[1]*.60);
            geometry.face(points,roof?palette.roof:windmillPaint(part.color));
        }}
        if(!group)shadow(x,z,Math.max(source.size[0],source.size[2])*s*.56);
    }
    const edge=(r:number,y:number):SceneryPoint[]=>Array.from({length:48},(_,i)=>{
        const a=i*Math.PI/24,c=Math.cos(a),s=Math.sin(a);
        return [Math.sign(c)*Math.abs(c)**.36*112*r,y,Math.sign(s)*Math.abs(s)**.36*108*r];
    });
    // The solid terrain base is below the canal floor, with two disjoint top caps.
    // Water and banks therefore have no grass plane underneath at the same depth.
    ground.box(palette.grass,[0,-1.9,0],[225,2.4,217]);
    ground.band(edge(1,-.2),edge(.99,-3.1),['#aa9670','#b59e74','#9d8962']);
    const clipTerrain=(points:SceneryPoint[],limit:number,below:boolean):SceneryPoint[]=>{
        const result:SceneryPoint[]=[],inside=(p:SceneryPoint):boolean=>below?p[2]<=limit:p[2]>=limit;
        for(let i=0;i<points.length;i++){
            const a=points[(i+points.length-1)%points.length],b=points[i],aa=inside(a),bb=inside(b);
            if(aa!==bb){const t=(limit-a[2])/(b[2]-a[2]);result.push([a[0]+(b[0]-a[0])*t,-.17,limit]);}
            if(bb)result.push(b);
        }
        return result;
    };
    ground.face(clipTerrain(edge(1,-.17),42,true).reverse(),palette.grass);
    ground.face(clipTerrain(edge(1,-.17),50,false).reverse(),palette.grass);
    for(let i=0;i<20;i++){
        const x=-105+random()*210,z=-100+random()*204;
        const rx=6+random()*7,rz=4+random()*5;
        if(clearance(x,z)>6&&Math.abs(z-windmillCourse.canalZ)>rz+4.5)ground.patch(x,z,rx,rz,-.135,i%2?palette.grassLight:palette.grassDark,i,12);
    }
    // Adjacent, non-overlapping bank faces meet a single opaque water plane.
    const band=(a:number,ay:number,b:number,by:number,color:string):void=>banks.face([[-109,ay,a],[-109,by,b],[109,by,b],[109,ay,a]],color);
    band(42,-.17,43,-.28,'#79ad4a');band(43,-.28,43.4,-.44,'#b19457');
    band(48.6,-.44,49,-.28,'#b19457');band(49,-.28,50,-.17,'#79ad4a');
    banks.face([[-109,-.63,43.4],[-109,-.63,48.6],[109,-.63,48.6],[109,-.63,43.4]],'#227f91');
    water.face([[-109,-.44,43.4],[-109,-.44,48.6],[109,-.44,48.6],[109,-.44,43.4]],palette.water);
    for(let x=-107;x<108;x+=7)glints.box('#89dce6',[x,-.415,45.2],[3.7,.01,.18]);
    for(const z of [41.3,50.7])paths.box('#d0ba7d',[0,-.147,z],[216,.025,1.0]);
    const bridges=layer('Two wide flat timber race bridges over irrigation canal');
    for(let d=0;d<track.length;d+=.7){
        const p=track.at(d);if(Math.abs(p.z/scale-windmillCourse.canalZ)>4.2)continue;
        const bridge=new SceneryGeometry(bridges.geometry,[p.x/scale,0,p.z/scale],Math.atan2(p.tx,p.tz));
        bridge.box('#bda579',[0,.011,0],[track.halfWidth*2/scale,.02,.65/scale]);
        for(const side of [-1,1])bridge.box('#806645',[side*(track.halfWidth/scale+.45),.80,0],[.18,.20,.78/scale]);
        if(Math.round(d/.7)%3===0)for(const side of [-1,1])bridge.box('#d4bd8b',[side*(track.halfWidth/scale+.45),.43,0],[.25,1.05,.25]);
    }

    for(const yard of layout.yards){
        const orchard=yard.name==='Orchard';
        paths.box(orchard?palette.orchard:palette.yard,[yard.x,-.135,yard.z],[yard.w,.035,yard.d]);
        // Narrow cart-wheel tracks and worn strips break up the courtyards.
        if(!orchard)for(const side of [-1,1])paths.box('#aa9c75',[yard.x+side*.65,-.113,yard.z],[.18,.012,yard.d*.86]);
    }
    // Adjacent field cells join into large paddies, trimmed to the curved road edge.
    const reserved=(x:number,z:number):boolean=>Math.abs(z-46)<6.1||layout.yards.some(y=>Math.abs(x-y.x)<y.w/2+1.3&&Math.abs(z-y.z)<y.d/2+1.3)
        ||layout.props.some(p=>p.h>2&&Math.abs(x-p.x)<p.w/2+.8&&Math.abs(z-p.z)<p.d/2+.8);
    let cell=0,parcel=0;
    for(let bx=-107;bx<106;bx+=24)for(let bz=-105;bz<104;bz+=22){
        const soil=['#b08b3e','#bb9745','#a7853e','#c49b4c'][parcel%4];
        const young=parcel%7===0;
        const grain=young?'#80b84b':['#edb63d','#f3c448','#dfaa30','#efbd3a'][parcel%4];
        for(let x=bx+1;x<Math.min(bx+23,108);x+=3.3)for(let z=bz+1;z<Math.min(bz+21,105);z+=3.0){
            const w=Math.min(3.3,bx+23-x,108-x),d=Math.min(3,bz+21-z,105-z),cx=x+w/2,cz=z+d/2;
            if(w<.6||d<.6||[[x,z],[x+w,z],[x,z+d],[x+w,z+d],[cx,cz]].some(([xx,zz])=>clearance(xx,zz)<2.6||reserved(xx,zz)))continue;
            const field=fields[parcel%fields.length],crop=crops[cell%crops.length];
            field.face([[x,-.11,z],[x,-.11,z+d],[x+w,-.11,z+d],[x+w,-.11,z]],soil);
            for(let row=0;row<3;row++){
                const zz=z+.30+row*d/3;
                crop.box(grain,[cx,.10,zz],[w-.10,.34,.30]);
                for(let stalk=0;stalk<2;stalk++){
                    const xx=x+.55+stalk*Math.max(.5,w-1.1),y=.62+random()*.16;
                    crop.face([[xx-.12,.24,zz],[xx+.15,y,zz+.04],[xx+.23,y-.16,zz+.04]],young?'#b4d76a':'#ffd164');
                    crop.face([[xx+.02,.20,zz-.14],[xx+.05,y-.07,zz],[xx+.05,y-.24,zz+.14]],young?'#69a63d':'#d3a632');
                }
            }
            if(cell%29===0)paths.box('#6f9d8c',[cx,-.095,z+d-.18],[w,.025,.20]);
            cell++;
        }
        parcel++;
    }
    // Batch source meshes without exceeding 16-bit mesh index limits.
    const batches=new Map<string,{geometry:SceneryGeometry;triangles:number;index:number}>();
    const triangles=new Map<string,number>();
    for(const [name,mesh]of Object.entries(farmModels))triangles.set(name,mesh.parts.reduce((n,p)=>n+p.indices.length/3,0));
    for(const p of layout.props){
        if(p.model==='Windmill'){prop(p.model,p.x,p.z,p.size,p.yaw,p.height);continue;}
        const key='Farm FBX '+p.zone,n=triangles.get(p.model)!;
        let batch=batches.get(key);
        if(!batch||batch.triangles+n>16000){const index=(batch?.index??-1)+1;batch={geometry:layer(key+' '+index),triangles:0,index};batches.set(key,batch);}
        prop(p.model,p.x,p.z,p.size,p.yaw,p.height,batch.geometry);batch.triangles+=n;
        if(p.w>1.3&&p.model!=='Fence_1'&&p.model!=='Fence_3')shadow(p.x,p.z,Math.max(p.w,p.d)*.46);
        if(p.zone==='Orchard')ground.patch(p.x,p.z,1.6,1.4,-.10,'#8c9c57');
    }
    // Low fences and chevrons guide the return bends without hiding the car.
    const signs=layer('Village curve chevrons and low boundary posts');
    for(let x=-101;x<105;x+=6)for(const z of [42.7,49.2]){
        if(clearance(x,z)<3)continue;
        for(let i=0;i<4;i++){
            const xx=x+i*.28,zz=z+(random()-.5)*.6;
            signs.beam([xx,-.32,zz],[xx+.15,.65+random()*.3,zz],.045,.045,'#689c44');
            signs.beam([xx+.15,.54,zz],[xx+.26,.90,zz],.07,.07,'#d3b24e');
        }
    }
    for(let d=8;d<track.length;d+=9){
        const p=track.at(d),x=p.x/scale,z=p.z/scale;
        for(const side of [-1,1]){
            const offset=(track.halfWidth+1.2)/scale,xx=x-p.tz*side*offset,zz=z+p.tx*side*offset;
            signs.box('#f3e9bf',[xx,.36,zz],[.22,1.0,.22]);signs.box('#c49255',[xx,.77,zz],[.26,.18,.26]);
        }
    }
    return layers;
}
