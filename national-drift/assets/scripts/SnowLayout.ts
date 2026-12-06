import type { HarborTrack } from './HarborTrack';
import { snowWaterSpan } from './SnowCourse';

export interface SnowItem {kind:string;x:number;z:number;w:number;d:number;h:number;yaw:number;variant:number;}

/** Clear both the physical road and the full tree/building silhouette in the driving view. */
export function snowArtLayout(track:HarborTrack):SnowItem[]{
    const items:SnowItem[]=[],u=track.layoutScale;
    function place(kind:string,x:number,z:number,w:number,d:number,h:number,yaw=0,variant=0,wet=false):boolean{
        const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),ww=w*c+d*s,dd=w*s+d*c;
        if(items.some(p=>{const a=Math.abs(Math.cos(p.yaw)),b=Math.abs(Math.sin(p.yaw));return Math.abs(p.x-x)<(ww+p.w*a+p.d*b)/2+.5&&Math.abs(p.z-z)<(dd+p.w*b+p.d*a)/2+.5;}))return false;
        const nx=Math.ceil(ww/2),nz=Math.ceil(dd/2),shift=h*26/43/u;
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2+dd*iz/nz,water=snowWaterSpan(xx);
            if(!wet&&water&&zz>water[0]-1.7&&zz<water[1]+1.7)return false;
        }
        const projected=Math.ceil((dd+shift)/2);
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=projected;iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2-shift+(dd+shift)*iz/projected,p=track.project(xx*u,zz*u);
            if(Math.hypot(xx*u-p.x,zz*u-p.z)-track.widthAt(p.distance)<(h<2?1.4:2.6))return false;
        }
        items.push({kind,x,z,w,d,h,yaw,variant});return true;
    }
    place('lodge',8,82,24,19,10.5);
    for(const [x,z]of [[-64,-88],[-71,-104],[-66,-74]])if(place('yard',x,z,20,17,6.4))break;
    place('dock',17,26,11,8,1.5,0,0,true);
    let index=0;
    for(const [x,z]of [[-157,-145],[147,-147],[-157,144],[153,146],[0,-161],[56,160]])place('mountain',x,z,36,32,19,0,index++);
    const bridge=track.snowBridge!;
    for(const along of [bridge.start-25,bridge.start-14])for(const side of [-1,1]){
        const p=track.at(along),off=track.halfWidth/u+5.0;
        place('sign',p.x/u-p.tz*off*side,p.z/u+p.tx*off*side,2.7,1.8,2.2,Math.atan2(-p.tz,p.tx),index++);
    }
    for(let d=12;d<track.length;d+=15.1)for(const side of [-1,1]){
        const p=track.at(d),v=index++,kind=v%9===0?'cabin':v%7===0?'logs':v%3===0?'berries':'cedar';
        const w=kind==='cabin'?11:kind==='logs'?6:kind==='cedar'?6.5:2.8,h=kind==='cabin'?8.6:kind==='logs'?2.2:kind==='cedar'?8.8:1.1;
        const off=track.halfWidth/u+(kind==='cabin'?13:kind==='cedar'?10:7);
        place(kind,p.x/u-p.tz*off*side,p.z/u+p.tx*off*side,w,kind==='cabin'?10:w,h,kind==='cabin'?Math.atan2(-p.tz*side,p.tx*side):0,v);
    }
    for(let z=-144;z<=146;z+=10.9)for(let x=-146;x<=148;x+=11.5){
        const v=index++,kind=v%13===0?'rocks':v%17===0?'logs':'cedar',w=kind==='cedar'?6.1:kind==='logs'?6:4.5,h=kind==='cedar'?7.5+(v%3)*.6:kind==='logs'?2.2:1.6;
        place(kind,x+2.8*Math.sin(v*12.37),z+2.7*Math.sin(v*3.71),w,w,h,0,v);
    }
    return items;
}
