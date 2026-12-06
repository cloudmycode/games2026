import type { HarborTrack } from './HarborTrack';
import { twilightCourse } from './TwilightCourse';

export interface TwilightItem {kind:string;x:number;z:number;w:number;d:number;h:number;yaw:number;variant:number;}
/** Urban blocks remain clear of both the physical road and the fixed camera's projected view. */
export function twilightArtLayout(track:HarborTrack):TwilightItem[]{
    const items:TwilightItem[]=[],u=track.layoutScale;
    function place(kind:string,x:number,z:number,w:number,d:number,h:number,yaw=0,variant=0):boolean{
        const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),ww=w*c+d*s,dd=w*s+d*c;
        if(items.some(p=>{const a=Math.abs(Math.cos(p.yaw)),b=Math.abs(Math.sin(p.yaw));return Math.abs(p.x-x)<(ww+p.w*a+p.d*b)/2+.6&&Math.abs(p.z-z)<(dd+p.w*b+p.d*a)/2+.6;}))return false;
        const nx=Math.ceil(ww/2),shift=h*26/43/u,nz=Math.ceil((dd+shift)/2);
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2-shift+(dd+shift)*iz/nz,p=track.project(xx*u,zz*u);
            if(Math.hypot(xx*u-p.x,zz*u-p.z)-track.widthAt(p.distance)<(h<2?1.5:2.7))return false;
        }
        items.push({kind,x,z,w,d,h,yaw,variant});return true;
    }
    place('stadium',twilightCourse.stadium.x,twilightCourse.stadium.z,32,18,7.4);
    place('fountain',twilightCourse.park.x,twilightCourse.park.z,22,20,3.6);
    place('viaduct',-126,-3,18,78,11.5);
    for(const x of [-18,18])for(const z of [-6,9])place('bench',x,z,4,1.8,1.3);
    for(const x of [-25,25])for(const z of [-12,0,12])place('planter',x,z,1.8,1.8,1.2);
    let index=0;
    const shoppingBend=track.project(99*u,-34*u).distance;
    for(let before=-30;before<=20;before+=10){const p=track.at(shoppingBend+before),off=track.widthAt(p.distance)/u+5.1;place('arrow',p.x/u+p.tz*off,p.z/u-p.tx*off,3.0,1.5,1.7,Math.atan2(-p.tz,p.tx),index++);}
    for(const along of [track.cityPass!.start-25,track.cityPass!.start-13]){
        const p=track.at(along),off=track.halfWidth/u+5.2;place('arrow',p.x/u-p.tz*off,p.z/u+p.tx*off,3,1.5,1.7,Math.atan2(-p.tz,p.tx),index++);
    }
    for(let d=10;d<track.length;d+=10.1)for(const side of [-1,1]){
        const p=track.at(d),v=index++,kind=v%11===0?'bus':v%7===0?'cafe':v%4===0?'lamp':v%3===0?'tree':'planter';
        const w=kind==='bus'?7.5:kind==='cafe'?6.0:kind==='tree'?5.5:kind==='lamp'?1.2:1.8;
        const h=kind==='bus'?3.8:kind==='cafe'?3.5:kind==='tree'?5.8:kind==='lamp'?4.0:1.2;
        const off=track.widthAt(d)/u+(kind==='tree'?10:kind==='bus'||kind==='cafe'?9:kind==='lamp'?6.5:4.6);
        const x=p.x/u-p.tz*off*side,z=p.z/u+p.tx*off*side;
        if(Math.abs(x)>144||Math.abs(z)>144)continue;
        place(kind,x,z,w,kind==='bus'?3.5:kind==='cafe'?5:w,h,kind==='bus'?Math.atan2(p.tx,p.tz):0,v);
    }
    for(let z=-121;z<=130;z+=17)for(let x=-135;x<=137;x+=17.5){
        const v=index++,kind=v%4===0?'block':'shop',h=kind==='block'?10+(v%3)*1.2:5.8+(v%2)*.9;
        if(Math.hypot((x-twilightCourse.park.x)/38,(z-twilightCourse.park.z)/26)<1.18)continue;
        place(kind,x+(v%3)*.7,z,9.2,9.5,h,Math.round(v%4)*Math.PI/2,v);
    }
    for(let i=0;i<27;i++){
        const a=i*Math.PI*2/27,x=Math.cos(a)*29,z=twilightCourse.park.z+Math.sin(a)*22;
        place(i%4===0?'bench':'tree',x,z,i%4===0?4.0:5.5,i%4===0?1.8:5.5,i%4===0?1.3:5.8,Math.atan2(-Math.sin(a),Math.cos(a)),index++);
    }
    for(let z=-152;z<=154;z+=36)for(const side of [-1,1]){
        const v=index++;place('tower',side*(155+(v%2)*4),z,15,14,19+(v%4)*2.0,0,v);
    }
    return items;
}
