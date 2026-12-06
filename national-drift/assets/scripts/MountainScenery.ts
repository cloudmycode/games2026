import { ModelGeometry } from './VehicleModels';
import { HarborTrack } from './HarborTrack';
import { RoadRoute } from './MountainRoad';
import { SceneryGeometry, SceneryPoint } from './SceneryGeometry';
import { mountainBridge, mountainChevron, mountainLookout, mountainTimingHut } from './MountainModels';
import { mountainGorge } from './MountainGorge';

type Layer = { name:string; geometry:ModelGeometry; transparent?:boolean };

/** Fine alpine diorama. Coordinates are already scaled by MountainRoad; never scale this root again. */
export function mountainScenery(track:HarborTrack):Layer[] {
    const road=track.mountain!, layers:Layer[]=[];
    const layer=(name:string):SceneryGeometry=>{
        const geometry=new ModelGeometry(.62,.38);layers.push({name,geometry});return new SceneryGeometry(geometry);
    };
    const terrain=layer('Mountain sculpted alpine terrain and deep gorge');
    const earth=layer('Mountain meadow colors and gravel shoulders');
    const shadows=layer('Mountain soft forest contact shadows');
    const peaks=Array.from({length:4},(_,i)=>layer('Mountain fractured granite ridge '+(i+1)));
    const forest=Array.from({length:8},(_,i)=>layer('Mountain layered pine forest '+(i+1)));
    const scrub=layer('Mountain ferns, shrubs and alpine flowers');
    const shrubGroups=Array.from({length:2},(_,i)=>layer('Mountain rounded alpine shrub clusters '+(i+1)));
    const rocks=layer('Mountain mossy boulders, chips and scree');
    const walls=layer('Mountain masonry retaining walls and curve chevrons');
    const bridge=layer('Mountain riveted steel gorge bridge and stone piers');
    const hut=layer('Mountain timber timing hut and trail furniture');
    const lookout=layer('Mountain timber scenic lookout and viewing telescope');
    const propShadows=layer('Mountain sun shadows for roadside buildings');
    const gorgeX=(track.at(road.bridgeStart).x+track.at(road.bridgeEnd).x)/2,gorgeZ=track.at(road.bridgeStart).z;
    const hutX=-41,hutZ=43.3,deckX=gorgeX-9.2,deckZ=-57.0;
    const gorgeArt=mountainGorge(gorgeX,gorgeZ);layers.push(...gorgeArt.layers);
    const plantings:Array<{x:number;z:number;r:number}>=[];
    let seed=70317,treeId=0,shadowId=0,rockId=0,bushId=0;
    const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const choose=(colors:readonly string[]):string=>colors[Math.floor(random()*colors.length)];
    const clearance=(x:number,z:number):number=>{
        const p=track.project(x,z);return Math.hypot(x-p.x,z-p.z)-track.widthAt(p.distance,p.route);
    };
    const gorge=(x:number,z:number,r=0):boolean=>gorgeArt.contains(x,z,r);
    const reserved=(x:number,z:number,r=0):boolean=>
        Math.abs(x-hutX)<4.7+r&&Math.abs(z-hutZ)<3.0+r
        ||Math.abs(x-deckX)<5.5+r&&Math.abs(z-deckZ)<4.8+r
        ||x>gorgeX-4.4-r&&x<gorgeX+3.0+r&&z>gorgeZ-33-r&&z<gorgeZ-20+r;
    const edge=(factor:number,y:number):SceneryPoint[]=>Array.from({length:96},(_,i):SceneryPoint=>{
        const a=i*Math.PI/48,c=Math.cos(a),s=Math.sin(a),r=1+.018*Math.sin(a*5+.3)+.012*Math.cos(a*9);
        return [Math.sign(c)*Math.abs(c)**.78*102*factor*r,y,-6+Math.sign(s)*Math.abs(s)**.78*91*factor*r];
    });
    const outer=edge(1,-.28);
    function inside(x:number,z:number):boolean {
        let result=false;
        for(let i=0,j=outer.length-1;i<outer.length;j=i++) {
            const a=outer[i],b=outer[j];
            if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])result=!result;
        }
        return result;
    }
    const free=(x:number,z:number,r:number,margin=2.3):boolean=>clearance(x,z)>r+margin&&!gorge(x,z,r+.5)
        &&!reserved(x,z,r)&&terrain.ellipse(x,z,r*1.2,r*1.2,0,0,10).every(p=>inside(p[0],p[2]));
    const lip=gorgeArt.lip;
    terrain.box('#3d6267',[0,-18,-6],[450,1,400]);
    terrain.band(outer,lip,['#80a47a']);
    terrain.band(edge(1.005,-3.4),outer,['#8d9d85','#85977f','#91a38a']);
    terrain.band(edge(.985,-8.8),edge(1.005,-3.4),['#687e76','#75897d','#657c75']);
    terrain.band(edge(.965,-15.5),edge(.985,-8.8),['#4b6b68','#5c7870','#53736b']);

    function shadow(x:number,z:number,r:number):void {
        shadows.softPatch(x+.60,z+.60,r*1.28,r*1.02,-.195+(shadowId++)*.000015,'#547c5e','#80a47a');
    }
    function stone(x:number,z:number,r:number,h=r*.85):void {
        shadow(x,z,r);
        rocks.boulder(x,h*.36-.12,z,r,h*.72,r*.82,choose(['#a9b7a1','#b5bfab','#8fa799','#a1b3a1']),random()*6,8);
        if(r>1.2) {
            const g=peaks[rockId++%peaks.length];
            g.patch(x-r*.12,z-r*.1,r*.35,r*.27,h*.993-.12,'#9dad7d',x,9);
        }
    }
    function bush(x:number,z:number,r:number):void {
        shadow(x,z,r);
        const color=choose(['#75a06b','#85ac71','#6f9a65','#91b475']),g=shrubGroups[bushId++%2];
        for(let i=0;i<3;i++)g.boulder(x+Math.sin(i*2.1)*r*.36,r*.45-.05,z+Math.cos(i*2.1)*r*.30,
            r*.67,r*.60,r*.65,color,i,9);
    }
    function pine(x:number,z:number,h:number):void {
        const r=h*.27;
        if(plantings.some(p=>Math.hypot(p.x-x,p.z-z)<(p.r+r)*.72))return;
        plantings.push({x,z,r});
        const column=Math.min(3,Math.max(0,Math.floor((x+104)/52))),row=z<-8?0:1;
        const g=forest[row*4+column],phase=random()*6;treeId++;
        shadow(x,z,r);
        g.bevelBox('#7f6e51',[x,h*.22,z],[.22,h*.54,.22],.045);
        const colors=['#366e57','#417e5b','#4d8e60','#60a16c','#7ab075'];
        for(let tier=0;tier<5;tier++) {
            const y=.62+tier*h*.17,radius=r*(1-tier*.175);
            const ring=Array.from({length:14},(_,i):SceneryPoint=>{
                const a=i*Math.PI/7+phase+tier*.17,rr=radius*(i%2?.78:1);
                return [x+Math.cos(a)*rr,y+(i%2?.20:.03),z+Math.sin(a)*rr];
            });
            for(let i=0;i<14;i++)g.face([ring[(i+1)%14],ring[i],[x+.04,y+h*.37,z-.04]],colors[tier]);
        }
        if(treeId%4===0) {
            const a=phase;
            g.beam([x,.8,z],[x+Math.cos(a)*r*.7,1.3,z+Math.sin(a)*r*.7],.07,.07,'#746649');
        }
    }
    function crag(x:number,z:number,rx:number,rz:number,h:number,cap=false):void {
        const g=peaks[rockId++%peaks.length],phase=random()*6,n=13;
        shadow(x,z,Math.max(rx,rz));
        const profile=[[-.02,1],[.16,1.02],[.39,.90],[.62,.71],[.81,.53],[.96,.30],[1.08,.10]];
        const rings=profile.map(([y,f])=>Array.from({length:n},(_,i):SceneryPoint=>{
            const a=i*Math.PI*2/n,noise=1+.20*Math.sin(i*2.6+phase)+.09*Math.cos(i*4.8-phase);
            return [x+Math.cos(a)*rx*f*noise+y*rx*.20,
                y<0?-.20:y*h*(1+Math.sin(i*1.7+phase)*.11*Math.min(1,y*1.8)),
                z+Math.sin(a)*rz*f*noise-y*rz*.16];
        }));
        const colors=['#7b9182','#8da18e','#9dad98','#adbaa3','#bcc7ae','#c5cfb8'];
        for(let row=1;row<rings.length;row++)for(let i=0;i<n;i++) {
            const j=(i+1)%n,c=cap&&row>4?'#d3dbca':colors[row-1];
            g.face([rings[row-1][i],rings[row][i],rings[row-1][j]],c);
            g.face([rings[row][i],rings[row][j],rings[row-1][j]],c);
        }
        const center:SceneryPoint=[x+rx*.20,h*1.12,z-rz*.16];
        for(let i=0;i<n;i++)g.face([center,rings[6][(i+1)%n],rings[6][i]],cap?'#dce4d2':'#bdcbb0');
        for(let i=0;i<n;i+=3) {
            const a=rings[1][i],b=rings[5][i];
            const p:SceneryPoint=[x+(a[0]-x)*1.004,a[1],z+(a[2]-z)*1.004];
            const q:SceneryPoint=[x+(b[0]-x)*1.004,b[1],z+(b[2]-z)*1.004];
            const c=rings[4][(i+1)%n];
            g.face([p,q,[q[0]+(c[0]-q[0])*.025,q[1],q[2]+(c[2]-q[2])*.025]],'#6d8677');
        }
    }

    // Broad woodland color patches and narrow gravel shoulders keep the asphalt silhouette clean.
    for(let i=0;i<150;i++) {
        const x=-94+random()*189,z=-89+random()*166,rx=1.3+random()*3.4,rz=1.1+random()*2.4;
        if(gorge(x,z,Math.max(rx,rz)+.8)||!terrain.ellipse(x,z,rx*1.1,rz*1.1,0,0,10).every(p=>inside(p[0],p[2])))continue;
        earth.patch(x,z,rx,rz,-.255+i*.00005,choose(['#84a77a','#7b9f72','#87aa7e','#7da276']),i,16);
    }
    for(const route of ['main','outer'] as RoadRoute[]) {
        const start=route==='main'?0:road.start,end=route==='main'?track.length:road.end;
        for(let d=start;d<end-1;d+=1.6)for(const side of [-1,1]) {
            const p=track.at(d,route),q=track.at(Math.min(end,d+1.6),route),w=track.widthAt(d,route)+.90;
            const a:SceneryPoint=[p.x-p.tz*side*w,-.15,p.z+p.tx*side*w];
            const b:SceneryPoint=[q.x-q.tz*side*w,-.15,q.z+q.tx*side*w];
            if(gorge(a[0],a[2],.9)||gorge(b[0],b[2],.9))continue;
            if(clearance(a[0],a[2])<.35||clearance(b[0],b[2])<.35)continue;
            earth.ribbon([a,b],.82,'#a2ad91');
        }
    }

    // Check the whole footprint of each ridge against both roads; asymmetric groups form natural skyline breaks.
    const ridgeSites:Array<[number,number,number,number,number]>=[[-91,34,8.0,9.0,15],[-89,-38,8.0,9.0,17],
        [-81,-83,9.0,8.0,20],[-59,-87,9.0,6.8,15],[-26,-89,11,6.0,17],[2,-86,8.0,7.0,19],
        [33,-61,10,9,16],[62,-55,11,8,19],[91,-23,7.0,9.0,16],[96,13,6.0,10,14],
        [77,71,10,7,15],[48,73,10,6.8,14],[9,73,11,7,16],[-27,73,10,7,14],[-67,69,9,7,15],
        [30,32,8.0,7.4,9.2],[-54,-13,7.5,8.0,10.5],[35,-47,6,5,8.3]];
    for(const [x,z,rx,rz,h] of ridgeSites) {
        if(!terrain.ellipse(x,z,rx*1.1,rz*1.1,0,0,12).every(p=>clearance(p[0],p[2])>3.4&&!gorge(p[0],p[2],1)
            &&!reserved(p[0],p[2],1)&&inside(p[0],p[2])))continue;
        crag(x-rx*.10,z,rx*.76,rz*.80,h,x<0&&z<-75||x>45&&z<-45);
        crag(x+rx*.50,z+rz*.23,rx*.40,rz*.53,h*.62);
        crag(x-rx*.48,z+rz*.32,rx*.36,rz*.40,h*.45);
    }

    // Forest first follows each verge, then fills selected groves; close-to-road trees stay low.
    for(const route of ['main','outer'] as RoadRoute[]) {
        const start=route==='main'?0:road.start,end=route==='main'?track.length:road.end;
        for(let d=start+2;d<end;d+=6.0+random()*3.7)for(const side of [-1,1]) {
            const p=track.at(d,route),l=side*(track.widthAt(d,route)+4.8+random()*3.4);
            const x=p.x-p.tz*l,z=p.z+p.tx*l;
            let h=4.3+random()*3.5;const c=clearance(x,z);if(c<7.0)h=Math.min(h,5.0);
            if(!free(x,z,h*.27,2.65))continue;
            if(random()<.78)pine(x,z,h);
            else if(free(x,z,.9))bush(x,z,.8+random()*.3);
            const bx=x+(random()-.5)*3.4,bz=z+(random()-.5)*3.4;
            if(free(bx,bz,.9))bush(bx,bz,.62+random()*.4);
        }
    }
    const groves=[[-81,45],[-61,65],[-28,66],[10,65],[56,64],[92,39],[90,0],[61,-47],[31,-57],
        [-4,-84],[-31,-84],[-65,-82],[-88,-51],[-89,-11],[-60,-13],[28,31],[52,30],[21,1],[43,1],[-31,25],[-61,-49]];
    for(const [cx,cz] of groves)for(let i=0;i<13;i++) {
        const a=random()*6.28,r=Math.sqrt(random())*7.7,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
        let h=4.5+random()*4.7;if(clearance(x,z)<7.5)h=Math.min(h,5.0);
        if(free(x,z,h*.27,2.6))pine(x,z,h);
    }
    for(let i=0;i<180;i++) {
        const x=-92+random()*185,z=-87+random()*165,r=.55+random()*.9;
        if(!free(x,z,r))continue;
        if(i%3===0)stone(x,z,r);else bush(x,z,r*.78);
    }
    for(let i=0;i<1100;i++) {
        const x=-91+random()*183,z=-86+random()*164;
        if(!free(x,z,.23,.8))continue;
        if(i%4===0)for(let j=0;j<3;j++)earth.patch(x+random()*.6,z+random()*.6,.07,.055,-.13+i*.000005,
            i%3?'#d6cf98':'#bfd5ac',j,5);
        else if(i%4===1)for(const dx of [-.14,0,.14])scrub.face([[x+dx-.025,-.16,z],[x+dx+.025,-.16,z],
            [x+dx*2,.28+random()*.22,z+.1]],'#689961');
        else earth.patch(x,z,.07+random()*.09,.05+random()*.07,-.13+i*.000005,'#a8b69a',i,5);
    }

    // Low, staggered stonework and double-sided chevrons articulate all three hairpins.
    for(let index=0;index<road.turns.length;index++) {
        const turn=road.turns[index];
        for(let d=turn.start+5;d<turn.end-4;d+=2.5) {
            const p=track.at(d);
            for(const side of [-1,1]) {
                const x=p.x-p.tz*side*7.15,z=p.z+p.tx*side*7.15;
                if(clearance(x,z)<1.45||gorge(x,z,.8))continue;
                const g=new SceneryGeometry(walls.geometry,[x,-.57,z],Math.atan2(-p.tz,p.tx));
                for(let row=0;row<2;row++)g.bevelBox(row?'#a8b49f':'#8fa28e',[row%2?.20:0,.22+row*.41,0],[2.34,.38,.57],.075);
            }
        }
        for(const fraction of [.35,.58,.81]) {
            const p=track.at(turn.start+(turn.end-turn.start)*fraction);
            for(const side of [-1,1]) {
                const x=p.x-p.tz*side*8.4,z=p.z+p.tx*side*8.4;
                if(!free(x,z,1.2,1.3))continue;
                mountainChevron(new SceneryGeometry(walls.geometry,[x,0,z],Math.atan2(-p.tx,-p.tz)),index===1?-1:1);break;
            }
        }
    }

    const cast=(points:SceneryPoint[]):void=>{
        if(points.every(p=>p[1]<.2))return;
        const projected=points.map((p):SceneryPoint=>[p[0]+Math.max(0,p[1])*.32,-.105,p[2]+Math.max(0,p[1])*.22]);
        let area=0;for(let i=0;i<projected.length;i++){const a=projected[i],b=projected[(i+1)%projected.length];area+=a[0]*b[2]-b[0]*a[2];}
        if(Math.abs(area)<.00001)return;propShadows.face(area>0?[...projected].reverse():projected,'#648762');
    };
    const length=road.bridgeEnd-road.bridgeStart;
    mountainBridge(new SceneryGeometry(bridge.geometry,[gorgeX,0,gorgeZ]),length,-13.45);
    mountainTimingHut(new SceneryGeometry(hut.geometry,[hutX,0,hutZ],0,1,cast));
    mountainLookout(new SceneryGeometry(lookout.geometry,[deckX,0,deckZ],0,1,cast));
    const trail:SceneryPoint[]=Array.from({length:14},(_,i)=>[deckX+Math.sin(i*.24)*.8,-.12,-65.7+i*.42]);
    earth.ribbon(trail,1.35,'#b4b28a');
    for(let i=0;i<7;i++)lookout.bevelBox('#a7ad8d',[deckX+.22*Math.sin(i),-.03,-64.8+i*.47],[.91,.15,.31],.055);
    for(const x of [hutX-3.9,hutX+4.2]) {
        hut.bevelBox('#8b9b82',[x,.20,hutZ+2.3],[.78,.40,.78],.08);
        hut.cylinder('#7c9383',[x,2.00,hutZ+2.3],.075,3.5,'y',10);
        hut.bevelBox('#658478',[x,3.68,hutZ+2.3],[.50,.66,.44],.08);
        hut.box('#e1dba8',[x,3.68,hutZ+2.54],[.35,.46,.025]);
    }
    return layers;
}
