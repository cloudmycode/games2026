import type { HarborTrack } from './HarborTrack';
import { townCourse,townRiverZ } from './TownCourse';
import { farmModels } from './FarmModelData';

export interface TownItem {kind:string;x:number;z:number;w:number;d:number;h:number;yaw:number;variant:number;clearance:number;}
export function townArtLayout(track:HarborTrack):TownItem[]{
    const items:TownItem[]=[],unit=track.layoutScale;
    const clear=(x:number,z:number):number=>{const p=track.project(x*unit,z*unit);return (Math.hypot(x*unit-p.x,z*unit-p.z)-track.halfWidth)/unit;};
    function place(kind:string,x:number,z:number,w:number,d:number,h:number,yaw=0,variant=0,water=false):boolean{
        const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),ww=w*c+d*s,dd=w*s+d*c;
        if(items.some(p=>{
            const pc=Math.abs(Math.cos(p.yaw)),ps=Math.abs(Math.sin(p.yaw));
            return Math.abs(p.x-x)<(ww+p.w*pc+p.d*ps)/2+.5&&Math.abs(p.z-z)<(dd+p.w*ps+p.d*pc)/2+.5;
        }))return false;
        const shift=h*26/43/unit,nx=Math.max(1,Math.ceil(ww/2)),nz=Math.max(1,Math.ceil((dd+shift)/2));let clearance=Infinity;
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
            const xx=x-ww/2+ww*ix/nx,zz=z-dd/2-shift+(dd+shift)*iz/nz;
            if(!water&&Math.abs(zz-townRiverZ(xx))<townCourse.riverHalfWidth+1.6)return false;
            const free=clear(xx,zz);clearance=Math.min(clearance,free);if(free<(h<2?2.6:kind==='lamp'?3.0:3.7))return false;
        }
        items.push({kind,x,z,w,d,h,yaw,variant,clearance});return true;
    }
    place('clock',townCourse.clock.x,townCourse.clock.z,9,9,15,0,0);
    place('banyan',townCourse.banyan.x,townCourse.banyan.z,15,12,11,0,0,true);
    let index=0;
    // Riverside willows, ornamental planters and lamps, all outside the camera silhouettes.
    for(let x=-100;x<=105;x+=12.5)for(const side of [-1,1]){
        const z=townRiverZ(x)+side*(townCourse.riverHalfWidth+4.8);
        place('willow',x,z,6.2,5.8,6.3,0,Math.round(x),true);
    }
    for(let along=10;along<track.length;along+=9.3)for(const side of [-1,1]){
        const variant=Math.round(along/9.3)+(side>0?1:0),kind=variant%6===0?'stall':variant%3===0?'lamp':'planter';
        const p=track.at(along),offset=track.halfWidth/unit+(kind==='stall'?7.6:4.2),x=p.x/unit-p.tz*offset*side,z=p.z/unit+p.tx*offset*side;
        if(Math.abs(x)>110||z>122||z<-108)continue;
        const yaw=Math.atan2(-p.tz*side,p.tx*side);
        if(kind==='stall')place(kind,x,z,4.8,3.2,3.2,yaw,variant);
        else if(kind==='lamp')place(kind,x,z,.8,.8,3.6,0,variant);
        else place(kind,x,z,1.5,1.5,1.2,0,variant);
    }
    const extras:[string,number,number,number][]=[
        ['Bench',54,-65,3],['Bench',71,-66,3],['Bench',53,-83,3],['Crate',75,-82,1.8],
        ['Bench',-58,20,3],['Bench',-68,20,3],['Barrow',-51,7,2.6],['Barrel',-58,-4,1.6],
        ['Crate',39,-102,1.7],['Pumpkins',-8,96,2.2],['Bucket',-95,82,1.1],
    ];
    for(const [kind,x,z,size]of extras){const source=farmModels[kind],s=size/Math.max(...source.size);place(kind,x,z,source.size[0]*s,source.size[2]*s,source.size[1]*s,0,0);}
    for(let z=-103;z<120;z+=15.8)for(let x=-105;x<108;x+=16.5){
        if(Math.hypot(x-townCourse.clock.x,z-townCourse.clock.z)<19||Math.hypot(x-townCourse.banyan.x,z-townCourse.banyan.z)<14)continue;
        const p=track.project(x*unit,z*unit),yaw=Math.atan2(p.x/unit-x,p.z/unit-z),variant=index++;
        place('home',x,z,7.5+(variant%3)*.7,7.4,variant%4===0?7.3:6.0,yaw,variant);
    }
    for(const x of [-49,-4,47]){
        const slope=8/36*Math.cos(x/36)+.035;
        place('boat',x,townRiverZ(x)+1.2,5.2,1.7,1.5,-Math.atan(slope),Math.round(x),true);
    }
    return items;
}
