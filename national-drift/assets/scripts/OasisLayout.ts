import type { HarborTrack } from './HarborTrack';
import { oasisCourse } from './OasisCourse';

export interface OasisItem {kind:string;x:number;z:number;w:number;d:number;h:number;yaw:number;variant:number;}

/** Footprints include the full projected silhouette of the fixed driving camera. */
export function oasisArtLayout(track:HarborTrack):OasisItem[]{
    const items:OasisItem[]=[],u=track.layoutScale,lake=oasisCourse.lake;
    function place(kind:string,x:number,z:number,w:number,d:number,h:number,yaw=0,variant=0):boolean{
        const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),ww=w*c+d*s,dd=w*s+d*c;
        if(items.some(p=>{
            const pc=Math.abs(Math.cos(p.yaw)),ps=Math.abs(Math.sin(p.yaw));
            return Math.abs(p.x-x)<(ww+p.w*pc+p.d*ps)/2+.5&&Math.abs(p.z-z)<(dd+p.w*ps+p.d*pc)/2+.5;
        }))return false;
        const shift=h*26/43/u,nx=Math.ceil(ww/2),nz=Math.ceil((dd+shift)/2);
        // Only the physical footprint must be on land; leaf shadows may cross water.
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=Math.ceil(dd/2);iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2+dd*iz/Math.ceil(dd/2);
            if(Math.hypot((xx-lake.x)/(lake.rx+2),(zz-lake.z)/(lake.rz+2))<1.04)return false;
        }
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2-shift+(dd+shift)*iz/nz;
            const p=track.project(xx*u,zz*u),margin=Math.hypot(xx*u-p.x,zz*u-p.z)-track.halfWidth;
            if(margin<(h<2?1.3:2.6))return false;
        }
        items.push({kind,x,z,w,d,h,yaw,variant});return true;
    }
    // A clear start-line landmark with shop, fuel canopy and roadside pylon.
    place('station',4,88,28,24,8.8);
    let index=0;
    for(let i=0;i<28;i++){
        const a=i*Math.PI/14,x=lake.x+Math.cos(a)*(lake.rx+8.5),z=lake.z+Math.sin(a)*(lake.rz+8.5);
        place('palm',x,z,8.8,8.8,8.0,0,index++);
    }
    // Reserve the repeated turn warnings before filling nearby scenery slots.
    for(let f=.805;f<=.946;f+=.023){
        const p=track.at(track.length*f),offset=track.halfWidth/u+5.1;
        place('arrow',p.x/u+p.tz*offset,p.z/u-p.tx*offset,3.0,1.4,1.6,Math.atan2(-p.tz,p.tx),index++);
    }
    for(let along=14;along<track.length;along+=13.8)for(const side of [-1,1]){
        const p=track.at(along),v=index++,kind=v%7===0?'tent':v%5===0?'home':v%3===0?'palm':v%2?'cactus':'scrub';
        const w=kind==='tent'?8:kind==='home'?9:kind==='palm'?8.8:kind==='cactus'?3.5:3.2;
        const h=kind==='tent'?4:kind==='home'?5.5:kind==='palm'?8:kind==='cactus'?3.7:1.0;
        const offset=track.halfWidth/u+(kind==='home'||kind==='palm'?12:kind==='tent'?9:kind==='cactus'?9:5.4);
        const x=p.x/u-p.tz*offset*side,z=p.z/u+p.tx*offset*side;
        if(x<-139||x>135||z<-136||z>135)continue;
        place(kind,x,z,w,kind==='home'?10:kind==='tent'?9:w,h,Math.atan2(-p.tz*side,p.tx*side),v);
    }
    for(let z=-122;z<130;z+=24)for(let x=-128;x<132;x+=25){
        const v=index++;
        if(v%3===0)place('cactus',x+(v%5),z,3.5,3.5,3.7,0,v);
    }
    // Layered red mesas flank the passage without covering its road in projection.
    for(let z=-127;z<=126;z+=26)for(let x=-132;x<=132;x+=28){
        const v=index++,nearPass=x<-50&&z>-15&&z<65,kind=nearPass||v%4===0?'mesa':'dune';
        const w=kind==='mesa'?12+(v%3)*2:19+(v%3)*2,h=kind==='mesa'?7+(v%3)*1.5:3.6+(v%3)*.7;
        place(kind,x+(v%3)*2,z,w,kind==='mesa'?w:17,h,0,v);
    }
    for(let z=-130;z<134;z+=12)for(let x=-135;x<136;x+=13){
        const v=index++;
        if(v%9===0)place('palm',x,z,8.8,8.8,8,0,v);
        else if(v%3===0)place('rocks',x+(v%5),z,4.2,3.8,1.6,0,v);
        else if(v%4===0)place('scrub',x,z,3,3,1,0,v);
    }
    return items;
}
