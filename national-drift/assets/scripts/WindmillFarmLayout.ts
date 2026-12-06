import type { HarborTrack } from './HarborTrack';
import { farmModels } from './FarmModelData';
import { windmillLayout } from './WindmillCourse';

export interface FarmYard { name: string; x: number; z: number; w: number; d: number; }
export interface FarmPlacement {
    model: string; x: number; z: number; size: number; yaw: number; height: number; zone: string;
    w: number; d: number; h: number; clearance: number; screenClearance: number;
}
export interface FarmLayout { yards: FarmYard[]; props: FarmPlacement[]; skipped: string[]; }

/** Real building footprints, plus their silhouettes in the fixed 43:26 game camera. */
export function windmillFarmLayout(track: HarborTrack): FarmLayout {
    const unit=track.samples[0].x/windmillLayout[0].x,props:FarmPlacement[]=[],skipped:string[]=[];
    const yards:FarmYard[]=[
        {name:'Grain farmstead',x:-35,z:87,w:62,d:23},
        {name:'Village cottage gardens',x:47,z:91,w:76,d:24},
        {name:'West dairy farm',x:-98,z:-62,w:23,d:61},
        {name:'East harvesting depot',x:99,z:-51,w:23,d:80},
        {name:'North nursery',x:-12,z:-102,w:76,d:12},
        {name:'Windmill courtyard',x:43,z:-13,w:49,d:24},
        {name:'Field cottage',x:-47,z:-58,w:15,d:17},
        {name:'Orchard',x:-6,z:-61,w:35,d:27},
    ];
    const distance=(x:number,z:number):number=>{const p=track.project(x*unit,z*unit);return (Math.hypot(x*unit-p.x,z*unit-p.z)-track.halfWidth)/unit;};
    function place(model:string,x:number,z:number,size:number,yaw=0,height=1,zone='Roadside',margin=2.0):boolean {
        const source=farmModels[model],s=size/Math.max(...source.size),c=Math.abs(Math.cos(yaw)),a=Math.abs(Math.sin(yaw));
        const w=(source.size[0]*c+source.size[2]*a)*s,d=(source.size[0]*a+source.size[2]*c)*s,h=source.size[1]*s*height;
        if(props.some(p=>Math.abs(x-p.x)<(w+p.w)/2+.3&&Math.abs(z-p.z)<(d+p.d)/2+.3))return false;
        let clearance=Infinity,screenClearance=Infinity;
        const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
        const shadowShift=h*26/43/unit,nx=Math.max(1,Math.ceil(w/1.8)),nz=Math.max(1,Math.ceil((d+shadowShift)/1.8));
        for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
            const xx=x0+(x1-x0)*ix/nx,zz=z0-shadowShift+(d+shadowShift)*iz/nz;
            const free=distance(xx,zz);screenClearance=Math.min(screenClearance,free);
            if(zz>=z0)clearance=Math.min(clearance,free);
            if(free<margin)return false;
        }
        // Sampling intervals leave a conservative half-cell allowance around the road.
        if(screenClearance<margin+1.3)return false;
        props.push({model,x,z,size,yaw,height,zone,w,d,h,clearance,screenClearance});return true;
    }
    const add=(model:string,x:number,z:number,size:number,yaw=0,height=1,zone='Roadside'):void=>{
        for(const [dx,dz]of [[0,0],[2,0],[-2,0],[0,2],[0,-2],[3,3],[-3,-3]])if(place(model,x+dx,z+dz,size,yaw,height,zone))return;
        skipped.push(model+' at '+x+','+z);
    };
    // Primary landmarks and complete farm compounds, rather than isolated buildings.
    add('Windmill',42,-13,17,0,.90,'Windmill courtyard');
    add('Granary',-34,88,19,Math.PI,.70,'Grain farmstead');
    add('Stable_2',-58,88,13,Math.PI/2,.70,'Grain farmstead');
    add('Silo',-10,91,11,0,.85,'Grain farmstead');
    add('Tractor',-19,78,4.8,Math.PI/2,1,'Grain farmstead');
    add('Trailer_1',-25,78,5.3,Math.PI/2,1,'Grain farmstead');
    add('Hay_1',-51,77,3.7,0,1,'Grain farmstead');add('Hay_3',-46,78,3.2,.3,1,'Grain farmstead');
    add('House_3',23,93,12,Math.PI,.70,'Village cottage gardens');
    add('House_4',47,94,12,Math.PI,.76,'Village cottage gardens');
    add('House_5',73,94,12,Math.PI,.76,'Village cottage gardens');
    add('GreenHouse',46,82,9,Math.PI/2,.70,'Village cottage gardens');
    add('Woodshed_001',78,82,6.3,Math.PI,.8,'Village cottage gardens');
    add('House_2',-100,-80,12,Math.PI/2,.65,'West dairy farm');
    add('Stable_2',-99,-46,12,Math.PI/2,.70,'West dairy farm');
    add('Henhouse',-101,-63,6.3,Math.PI/2,.75,'West dairy farm');
    add('Well',-91,-91,3.4,0,.85,'West dairy farm');
    add('House_8',-47,-59,9.5,Math.PI/2,.70,'Field cottage');
    add('Warehouse',99,-76,11,-Math.PI/2,.70,'East harvesting depot');
    add('WaterTower',102,-55,10,0,.8,'East harvesting depot');
    add('Harvester',97,-38,6.4,Math.PI,1,'East harvesting depot');
    add('House_4',101,-17,11,-Math.PI/2,.70,'East harvesting depot');
    add('Watermill',103,46,10,-Math.PI/2,.70,'Canal mill');
    add('House_5',-39,-101,10,0,.70,'North nursery');
    add('GreenHouse',-18,-102,9,Math.PI/2,.72,'North nursery');
    add('House_8',11,-102,9,0,.70,'North nursery');
    add('Warehouse',63,-14,9,Math.PI/2,.70,'Windmill courtyard');
    add('House_5',23,-15,8.5,0,.70,'Windmill courtyard');
    add('Well',32,-23,2.8,0,.85,'Windmill courtyard');
    add('Scarecrow',-21,-61,2.6,.5,1,'Orchard');
    add('Bridge_2',-12,46,8,0,.75,'Canal footbridge');add('Bridge_2',54,46,8,0,.75,'Canal footbridge');

    // Visible farmyard stories: loading grain, tending gardens, and keeping livestock.
    const small:[string,number,number,number,string][]=[
        ['Barrow',-41,77,2.5,'Grain farmstead'],['Crate',-31,78,1.7,'Grain farmstead'],['Crate',-33,80,1.4,'Grain farmstead'],
        ['Bag',-36,78,1.5,'Grain farmstead'],['Bag',-38,79,1.3,'Grain farmstead'],['Barrel',-7,80,1.7,'Grain farmstead'],
        ['Mailbox',20,79,1.9,'Village cottage gardens'],['Bench',27,81,2.6,'Village cottage gardens'],['Bucket',32,83,1.2,'Village cottage gardens'],
        ['Barrow',66,81,2.4,'Village cottage gardens'],['Pumpkins',68,84,2.3,'Village cottage gardens'],['Crate',77,78,1.8,'Village cottage gardens'],
        ['Cow',-93,-53,3.6,'West dairy farm'],['Cow',-99,-55,3.3,'West dairy farm'],
        ['Chicken',-97,-67,1,'West dairy farm'],['Chicken',-94,-64,1,'West dairy farm'],['Chicken',-91,-67,1,'West dairy farm'],
        ['Hay_1',-93,-44,3.1,'West dairy farm'],['Hay_3',-100,-36,2.8,'West dairy farm'],['Bucket',-94,-59,1.1,'West dairy farm'],
        ['Trailer_1',103,-29,5.3,'East harvesting depot'],['Hay_1',97,-85,3.1,'East harvesting depot'],['Hay_3',103,-87,3,'East harvesting depot'],
        ['Barrel',93,-65,1.9,'East harvesting depot'],['Crate',99,-65,1.9,'East harvesting depot'],['Bag',96,-64,1.5,'East harvesting depot'],
        ['Barrow',-29,-102,2.5,'North nursery'],['Pumpkins',-7,-101,2.3,'North nursery'],
        ['Crate',57,-20,1.8,'Windmill courtyard'],['Bag',56,-17,1.5,'Windmill courtyard'],['Bag',59,-18,1.4,'Windmill courtyard'],
        ['Barrel',48,-22,1.6,'Windmill courtyard'],['Bench',32,-6,2.4,'Windmill courtyard'],['Sign_2',51,-3,2.3,'Windmill courtyard'],
        ['Mailbox',-48,-49,1.8,'Field cottage'],['Bench',-44,-51,2.3,'Field cottage'],['Pumpkins',-52,-51,1.9,'Field cottage'],
    ];
    for(const [name,x,z,size,zone]of small)add(name,x,z,size,(x+z)*.11,1,zone);
    for(const z of [-69,-61,-53])for(const x of [-18,-10,-2,6])add('Tree_2_Low',x,z,5.1,(x+z)*.13,1,'Orchard');
    // Low fences keep farm edges legible. Gaps remain at driveways and footbridges.
    for(let x=-61;x<-7;x+=3.5)if(x<-30||x>-16)add('Fence_3',x,75,3.3,Math.PI/2,.52,'Grain farmstead');
    for(let x=15;x<83;x+=3.5)if((x<25||x>34)&&(x<53||x>64))add('Fence_1',x,78,3.2,Math.PI/2,.53,'Village cottage gardens');
    for(let z=-90;z<-34;z+=3.5)if(z<-74||z>-60)add('Fence_3',-87,z,3.3,0,.52,'West dairy farm');
    for(let x=-24;x<14;x+=3.6)add('Fence_3',x,-46,3.4,Math.PI/2,.50,'Orchard');
    // Plant source-model vegetables and flowers in the cottage gardens.
    for(let x=18;x<80;x+=4.2){
        if(x>39&&x<54)continue;
        add('Sunflower',x,79.5,2.0,x*.2,.85,'Village cottage gardens');
        add(x%3>1?'Cabbage':'Corn',x,84,1.6,x*.1,.75,'Village cottage gardens');
    }
    let seed=36841;const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const reserved=(x:number,z:number):boolean=>yards.some(y=>Math.abs(x-y.x)<y.w/2+2&&Math.abs(z-y.z)<y.d/2+2)||Math.abs(z-46)<6;
    // Low source props at alternating roadside pockets; tall objects stay in compounds.
    for(let along=12;along<track.length;along+=9.5)for(const side of [-1,1]){
        const p=track.at(along),offset=track.halfWidth/unit+3.7+random()*2;
        const x=p.x/unit-p.tz*offset*side,z=p.z/unit+p.tx*offset*side;
        if(reserved(x,z)||Math.abs(x)>105||Math.abs(z)>103)continue;
        const names=['Bush1','Wheat_Multiple','Sunflower','Wheat_Multiple','Sign_2','Hay_3'];
        const name=names[Math.floor(random()*names.length)],size=name==='Sign_2'?1.7:name==='Hay_3'?1.7:1.3+random()*.6;
        place(name,x,z,size,random()*6.2,name==='Sunflower'?.75:1,'Roadside pockets',1.5);
    }
    for(let i=0;i<145;i++){
        const x=-106+random()*212,z=-103+random()*206;if(reserved(x,z))continue;
        if(i%3===0)place('Tree_2_Low',x,z,4.2+random()*1.5,random()*6,1,'Field shelterbelts',3);
        else place('Bush1',x,z,1.8+random(),random()*6,1,'Field shelterbelts',2);
    }
    return {yards,props,skipped};
}
