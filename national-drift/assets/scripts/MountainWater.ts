import { Camera, Color, Layers, Material, Mesh, MeshRenderer, Node, utils, Vec3 } from 'cc';
import { HarborTrack } from './HarborTrack';
import { mountainWatercourse, WatercoursePath } from './MountainWatercourse';

const TAU=Math.PI*2, FLOW_COUNT=74, SPRAY_COUNT=60, MIST_COUNT=12, RING_SIDES=16;
const IMPACTS=new Float32Array([0,-3.70,-19.15,-1.5,-9.23,-14.45,.3,-12.88,-11.55]);
const RIPPLE_LIVES=[1.2,1.5,2];

/** Fixed topology and stable upload views: no particle, mesh or material creation during update. */
class WaterMesh {
    readonly positions:Float32Array;
    readonly colors:Float32Array;
    readonly indices:Uint16Array;
    readonly mesh:Mesh;
    readonly renderer:MeshRenderer;
    private readonly upload:{positions:Float32Array;colors:Float32Array;indices16:Uint16Array};

    constructor(parent:Node,name:string,vertices:number,indices:number,material:Material,fan=false) {
        this.positions=new Float32Array(vertices*3);
        this.colors=new Float32Array(vertices*4);
        this.indices=new Uint16Array(indices);
        for(let i=0;i<vertices;i++) {
            this.colors[i*4]=.84;this.colors[i*4+1]=.96;this.colors[i*4+2]=.91;
        }
        if(fan) {
            for(let i=0;i<MIST_COUNT;i++)for(let j=0;j<12;j++) {
                const offset=(i*12+j)*3,base=i*13;
                this.indices[offset]=base;this.indices[offset+1]=base+1+j;this.indices[offset+2]=base+1+(j+1)%12;
            }
        } else for(let i=0;i<vertices/4;i++) {
            const v=i*4,k=i*6;
            this.indices[k]=v;this.indices[k+1]=v+1;this.indices[k+2]=v+2;
            this.indices[k+3]=v;this.indices[k+4]=v+2;this.indices[k+5]=v+3;
        }
        this.upload={positions:this.positions,colors:this.colors,indices16:this.indices};
        this.mesh=utils.MeshUtils.createDynamicMesh(0,{
            ...this.upload,minPos:new Vec3(-17,-14,-34),maxPos:new Vec3(7,3,19),
        },undefined,{maxSubMeshes:1,maxSubMeshVertices:vertices,maxSubMeshIndices:indices});
        const node=new Node(name);node.layer=Layers.Enum.DEFAULT;parent.addChild(node);
        this.renderer=node.addComponent(MeshRenderer);this.renderer.mesh=this.mesh;
        this.renderer.setMaterial(material,0);
    }

    vertex(i:number,x:number,y:number,z:number,alpha:number):void {
        const p=i*3;this.positions[p]=x;this.positions[p+1]=y;this.positions[p+2]=z;this.colors[i*4+3]=alpha;
    }

    flush():void {
        // Bounds/topology stay fixed. Omitting bounds avoids rebuilding AABBs in the engine each frame.
        this.mesh.updateSubMesh(0,this.upload);
    }

    destroy():void {
        this.renderer.mesh=null;this.renderer.setMaterial(null,0);this.mesh.destroy();
    }
}

class WaterPath {
    readonly lengths:Float32Array;
    readonly length:number;
    constructor(readonly course:WatercoursePath) {
        this.lengths=new Float32Array(course.points.length);
        for(let i=1;i<this.lengths.length;i++) {
            const a=course.points[i-1],b=course.points[i];
            this.lengths[i]=this.lengths[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        }
        this.length=this.lengths[this.lengths.length-1];
    }

    sample(distance:number,out:Float64Array):void {
        const d=Math.max(0,Math.min(this.length-.00001,distance));
        let lo=0,hi=this.lengths.length-1;
        while(hi-lo>1) {const mid=(lo+hi)>>>1;if(this.lengths[mid]>d)hi=mid;else lo=mid;}
        const a=this.course.points[lo],b=this.course.points[hi],t=(d-this.lengths[lo])/(this.lengths[hi]-this.lengths[lo]);
        const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1;
        out[0]=a[0]+dx*t;out[1]=a[1]+(b[1]-a[1])*t;out[2]=a[2]+dz*t;
        out[3]=-dz/len;out[4]=dx/len;out[5]=this.course.widths[lo]+(this.course.widths[hi]-this.course.widths[lo])*t;
    }
}

/** Chapter-three ambient water, owned and ticked exclusively by HarborView. */
export class MountainWater {
    private readonly root=new Node('Mountain animated water');
    private readonly material=new Material();
    private readonly paths:WaterPath[];
    private readonly flow:WaterMesh;
    private readonly spray:WaterMesh;
    private readonly mist:WaterMesh;
    private readonly sampleA=new Float64Array(6);
    private readonly sampleB=new Float64Array(6);
    private readonly flows=new Float32Array(FLOW_COUNT*5);
    private readonly drops=new Float32Array(SPRAY_COUNT*7);
    private readonly wisps=new Float32Array(MIST_COUNT*5);
    private readonly right=new Vec3(1,0,0);
    private readonly up=new Vec3(0,1,0);
    private readonly forward=new Vec3(0,0,-1);
    private readonly cameraPosition=new Vec3();
    private readonly cx:number;
    private readonly cz:number;
    private clock=0;
    private uploadClock=1;
    private disposed=false;
    private camera:Camera|null=null;
    private readonly counters={meshes:3,materials:1,vertices:0,indices:0,bufferBytes:0,
        flowSlots:FLOW_COUNT,spraySlots:SPRAY_COUNT,mistSlots:MIST_COUNT,updates:0,uploads:0,culledFrames:0,disposed:false};

    constructor(parent:Node,track:HarborTrack) {
        const road=track.mountain!;
        this.cx=(track.at(road.bridgeStart).x+track.at(road.bridgeEnd).x)/2;
        this.cz=track.at(road.bridgeStart).z;
        parent.addChild(this.root);this.root.setPosition(this.cx,0,this.cz);
        this.material.initialize({effectName:'builtin-unlit',technique:3,defines:{USE_VERTEX_COLOR:true}});
        this.material.setProperty('mainColor',new Color('#ffffff'));
        const course=mountainWatercourse();
        this.paths=[new WaterPath(course.cascade),new WaterPath(course.inlet),new WaterPath(course.stream)];
        const quads=(course.cascade.points.length-1)*2+FLOW_COUNT*3+9*RING_SIDES;
        this.flow=new WaterMesh(this.root,'Mountain moving waterfall, creek currents and ripples',quads*4,quads*6,this.material);
        this.spray=new WaterMesh(this.root,'Mountain ballistic impact droplets',SPRAY_COUNT*4,SPRAY_COUNT*6,this.material);
        this.mist=new WaterMesh(this.root,'Mountain drifting soft spray mist',MIST_COUNT*13,MIST_COUNT*36,this.material,true);
        for(const mesh of [this.flow,this.spray,this.mist]) {
            this.counters.vertices+=mesh.positions.length/3;this.counters.indices+=mesh.indices.length;
            this.counters.bufferBytes+=mesh.positions.byteLength+mesh.colors.byteLength+mesh.indices.byteLength;
        }
        let seed=927137;
        const random=():number=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        for(let i=0;i<FLOW_COUNT;i++) {
            const k=i*5,kind=i<30?0:i<42?1:2;
            this.flows[k]=random();this.flows[k+1]=(random()-.5)*(kind===0?1.15:1.4);
            this.flows[k+2]=kind===0?[2,2.4,3][i%3]:kind===1?[3,4,5][i%3]:[8,10,12][i%3];
            this.flows[k+3]=(kind===0?.45:.55)+random()*.65;this.flows[k+4]=.024+random()*(kind===0?.055:.025);
        }
        for(let i=0;i<SPRAY_COUNT;i++) {
            const k=i*7;this.drops[k]=random();this.drops[k+1]=[.6,.75,.8,1,1.2][i%5];
            this.drops[k+2]=(random()-.5)*1.35;this.drops[k+3]=(random()-.5)*.35;
            this.drops[k+4]=(random()-.5)*1.5;this.drops[k+5]=.2+random()*.9;this.drops[k+6]=.021+random()*.025;
        }
        for(let i=0;i<MIST_COUNT;i++) {
            const k=i*5;this.wisps[k]=random();this.wisps[k+1]=[3,4,5,6][i%4];
            this.wisps[k+2]=(random()-.5)*1.6;this.wisps[k+3]=random()*.3;this.wisps[k+4]=.7+random()*.5;
        }
    }

    get stats():Readonly<typeof this.counters> {return this.counters;}

    update(dt:number,cameraNode:Node):void {
        if(this.disposed||!this.root.activeInHierarchy||!Number.isFinite(dt)||dt<=0)return;
        // No catch-up loops after a suspended tab or a slow frame; all lifetimes wrap in a bounded clock.
        const step=Math.min(dt,.1);this.clock=(this.clock+step)%120;this.counters.updates++;
        this.uploadClock+=step;
        if(this.uploadClock<1/30)return;
        if(!this.camera)this.camera=cameraNode.getComponent(Camera);
        cameraNode.getWorldPosition(this.cameraPosition);
        // Node.right/up/forward allocate Vec3s in Cocos 3.8; transform into our persistent vectors instead.
        const rotation=cameraNode.worldRotation;
        Vec3.transformQuat(this.right,Vec3.RIGHT,rotation);Vec3.transformQuat(this.up,Vec3.UP,rotation);
        Vec3.transformQuat(this.forward,Vec3.FORWARD,rotation);
        const dx=this.cx-4-this.cameraPosition.x,dy=-6-this.cameraPosition.y,dz=this.cz-8-this.cameraPosition.z;
        const screenX=dx*this.right.x+dy*this.right.y+dz*this.right.z;
        const screenY=dx*this.up.x+dy*this.up.y+dz*this.up.z;
        const depth=dx*this.forward.x+dy*this.forward.y+dz*this.forward.z;
        const cam=this.camera;
        const visible=!!cam&&Math.abs(screenX)<cam.orthoHeight*cam.camera.aspect+31
            &&Math.abs(screenY)<cam.orthoHeight+31&&depth>-31&&depth<cam.far+31;
        this.root.children[0].active=visible;this.root.children[1].active=visible;this.root.children[2].active=visible;
        if(!visible){this.uploadClock=1;this.counters.culledFrames++;return;}
        this.uploadClock%=1/30;
        this.writeFlow();this.writeSpray();this.writeMist();
        this.flow.flush();this.spray.flush();this.mist.flush();this.counters.uploads++;
    }

    private sheetVertex(vertex:number,row:number,side:number):void {
        const path=this.paths[0].course,p=path.points[row];
        const a=path.points[Math.max(0,row-1)],b=path.points[Math.min(path.points.length-1,row+1)];
        const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
        const wave=Math.sin(this.clock*TAU/1.5-row*.69),w=path.widths[row]*side*.8;
        this.flow.vertex(vertex,p[0]-dz/length*w+wave*.028,p[1]+.033+wave*.010,p[2]+dx/length*w+.06,
            (side===0?.57:.09)*(.88+wave*.12));
    }

    private writeFlow():void {
        let v=0;
        const rows=this.paths[0].course.points.length;
        for(let row=0;row<rows-1;row++)for(let side=-1;side<1;side++) {
            this.sheetVertex(v++,row,side);this.sheetVertex(v++,row+1,side);
            this.sheetVertex(v++,row+1,side+1);this.sheetVertex(v++,row,side+1);
        }
        for(let i=0;i<FLOW_COUNT;i++) {
            const kind=i<30?0:i<42?1:2,path=this.paths[kind],k=i*5;
            const phase=(this.clock/this.flows[k+2]+this.flows[k])%1;
            const head=phase*path.length,span=this.flows[k+3],offset=this.flows[k+1];
            const opacity=Math.min(1,phase*15,(1-phase)*15)*(kind===0?.73:kind===1?.49:.35);
            for(let j=0;j<3;j++) {
                path.sample(head-span+j*span/3,this.sampleA);path.sample(head-span+(j+1)*span/3,this.sampleB);
                const a=this.sampleA,b=this.sampleB,w=this.flows[k+4];
                const ax=a[0]+a[3]*offset*a[5],az=a[2]+a[4]*offset*a[5]+(kind===0?.09:0);
                const bx=b[0]+b[3]*offset*b[5],bz=b[2]+b[4]*offset*b[5]+(kind===0?.09:0);
                const alpha=opacity*Math.sin((j+.5)*Math.PI/3),height=kind===0?.06:.035;
                this.flow.vertex(v++,ax-a[3]*w,a[1]+height,az-a[4]*w,alpha*.7);
                this.flow.vertex(v++,bx-b[3]*w,b[1]+height,bz-b[4]*w,alpha);
                this.flow.vertex(v++,bx+b[3]*w,b[1]+height,bz+b[4]*w,alpha);
                this.flow.vertex(v++,ax+a[3]*w,a[1]+height,az+a[4]*w,alpha*.7);
            }
        }
        for(let i=0;i<9;i++) {
            const pool=Math.floor(i/3),k=pool*3,phase=(this.clock/RIPPLE_LIVES[i%3]+i*.371)%1;
            const r=.16+phase*(pool===2?2.0:1.15),width=.025+.025*(1-phase),alpha=(1-phase)**2*.48;
            for(let j=0;j<RING_SIDES;j++) {
                const a=j*TAU/RING_SIDES,b=(j+1)*TAU/RING_SIDES;
                const x=IMPACTS[k],y=IMPACTS[k+1]+.04,z=IMPACTS[k+2]+.10;
                this.flow.vertex(v++,x+Math.cos(a)*(r-width),y,z+Math.sin(a)*(r-width)*.55,alpha);
                this.flow.vertex(v++,x+Math.cos(b)*(r-width),y,z+Math.sin(b)*(r-width)*.55,alpha);
                this.flow.vertex(v++,x+Math.cos(b)*(r+width),y,z+Math.sin(b)*(r+width)*.55,0);
                this.flow.vertex(v++,x+Math.cos(a)*(r+width),y,z+Math.sin(a)*(r+width)*.55,0);
            }
        }
    }

    private writeSpray():void {
        const right=this.right,up=this.up;
        for(let i=0;i<SPRAY_COUNT;i++) {
            const k=i*7,pool=Math.floor(i/20)*3,life=this.drops[k+1],phase=(this.clock/life+this.drops[k])%1,t=phase*life;
            const x=IMPACTS[pool]+this.drops[k+2]+this.drops[k+4]*t;
            const y=IMPACTS[pool+1]+4*life*t-4*t*t;
            const z=IMPACTS[pool+2]+this.drops[k+3]+this.drops[k+5]*t;
            const r=this.drops[k+6],h=r*(1.7+Math.abs(4*life-8*t)*.22);
            const alpha=Math.min(1,phase*8,(1-phase)*6)*.62;
            this.spray.vertex(i*4,x-right.x*r-up.x*h,y-right.y*r-up.y*h,z-right.z*r-up.z*h,alpha*.5);
            this.spray.vertex(i*4+1,x-right.x*r+up.x*h,y-right.y*r+up.y*h,z-right.z*r+up.z*h,alpha);
            this.spray.vertex(i*4+2,x+right.x*r+up.x*h,y+right.y*r+up.y*h,z+right.z*r+up.z*h,alpha);
            this.spray.vertex(i*4+3,x+right.x*r-up.x*h,y+right.y*r-up.y*h,z+right.z*r-up.z*h,alpha*.5);
        }
    }

    private writeMist():void {
        const right=this.right,up=this.up;
        for(let i=0;i<MIST_COUNT;i++) {
            const k=i*5,pool=Math.floor(i/4)*3,phase=(this.clock/this.wisps[k+1]+this.wisps[k])%1;
            const x=IMPACTS[pool]+this.wisps[k+2]+phase*.65,y=IMPACTS[pool+1]+.24+this.wisps[k+3]+phase*.85;
            const z=IMPACTS[pool+2]+.20+phase*.5,rx=this.wisps[k+4]*(.55+phase*.8),ry=rx*.40;
            const alpha=Math.sin(Math.PI*phase)**2*(pool===6?.09:.065),base=i*13;
            this.mist.vertex(base,x,y,z,alpha);
            for(let j=0;j<12;j++) {
                const a=j*TAU/12,dx=Math.cos(a)*rx,dy=Math.sin(a)*ry;
                this.mist.vertex(base+1+j,x+right.x*dx+up.x*dy,y+right.y*dx+up.y*dy,z+right.z*dx+up.z*dy,0);
            }
        }
    }

    destroy():void {
        if(this.disposed)return;
        this.disposed=true;this.counters.disposed=true;this.root.active=false;
        this.flow.destroy();this.spray.destroy();this.mist.destroy();this.material.destroy();this.root.destroy();
        this.camera=null;
    }
}
