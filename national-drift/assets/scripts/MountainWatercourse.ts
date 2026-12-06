import { SceneryPoint } from './SceneryGeometry';

export interface WatercoursePath { points:SceneryPoint[]; widths:number[]; }

/** Shared local-space banks keep the animated flow attached to the authored rock ledges. */
export function mountainWatercourse():{stream:WatercoursePath;inlet:WatercoursePath;cascade:WatercoursePath} {
    const streamKnots:SceneryPoint[]=[[.4,-13.04,-13.1],[1.4,-13.03,-10.5],[-.7,-13.04,-7.4],[.4,-13.04,-3.5],
        [-1.2,-13.04,.5],[-4.2,-13.04,4.4],[-7.6,-13.04,8.2],[-8.8,-13.04,11.3],[-11,-13.04,14.5]];
    const stream:SceneryPoint[]=[];
    for(let i=0;i<streamKnots.length-1;i++)for(let j=0;j<5;j++) {
        const t=j/5,a=streamKnots[i],b=streamKnots[i+1];
        stream.push([a[0]+(b[0]-a[0])*t+Math.sin(t*Math.PI)*.3,a[1],a[2]+(b[2]-a[2])*t]);
    }
    stream.push(streamKnots[streamKnots.length-1]);
    const inlet:SceneryPoint[]=Array.from({length:22},(_,i)=>{
        const t=i/21;return [-1.8+2.8*t+Math.sin(t*Math.PI*2)*.45,-.17,-31.5+9.5*t];
    });
    const knots:SceneryPoint[]=[[1,-.17,-22],[.6,-3.8,-19.4],[-1.1,-4.25,-18.35],
        [-2.6,-8.8,-16.1],[-1.7,-9.4,-14.6],[.5,-12.96,-11.7]];
    const widths=[.84,1.10,1.38,.95,1.45,1.65],cascade:SceneryPoint[]=[],fallWidths:number[]=[];
    for(let i=0;i<knots.length-1;i++)for(let j=0;j<9;j++) {
        const t=j/9,a=knots[i],b=knots[i+1];
        cascade.push([a[0]+(b[0]-a[0])*t+Math.sin(t*Math.PI)*Math.sin(i+1)*.14,
            a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
        fallWidths.push((widths[i]+(widths[i+1]-widths[i])*t)*(1+.075*Math.sin(j*1.6+i)));
    }
    cascade.push(knots[knots.length-1]);fallWidths.push(widths[widths.length-1]);
    return {
        stream:{points:stream,widths:stream.map((_,i)=>2.10+Math.sin(i*.37)*.45+Math.sin(i*.72+.4)*.20)},
        inlet:{points:inlet,widths:inlet.map((_,i)=>.90+Math.sin(i*.52)*.12)},
        cascade:{points:cascade,widths:fallWidths},
    };
}
