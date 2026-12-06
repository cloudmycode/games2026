import type { Point } from './HarborTrack';

/** Open lake curves and a straight dry bridge after a gentle forest exit. */
export const snowLayout:Point[]=[
    [-25,45],[0,45],[22,45],[35,59],[55,58],[78,38],[83,9],[77,-13],[58,-28],
    [33,-29],[15,-41],[14,-63],[31,-82],[30,-103],[10,-117],[-15,-117],
    [-38,-101],[-40,-78],[-53,-59],[-77,-56],[-97,-37],[-97,-14],
    [-97,9],[-97,32],[-97,55],[-99,78],[-87,101],[-61,114],[-35,108],
    [-18,90],[-25,70],[-44,65],[-67,65],[-75,48],[-65,31],[-47,31],
].map(([x,z])=>({x,z}));
export const snowCourse={targetLength:755,lake:{x:1,z:1,rx:43,rz:23},bridge:{x:-97,z:4,halfWidth:3.9,length:20,transition:13}};
export const snowOutletZ=(x:number):number=>4+2*Math.sin((x+97)/38);
export function snowWaterSpan(x:number):[number,number]|null{
    const l=snowCourse.lake,n=(x-l.x)/l.rx;
    if(x>l.x+l.rx)return null;
    const outlet=snowOutletZ(x),half=Math.abs(n)<=1?l.rz*Math.sqrt(Math.max(0,1-n*n)):0;
    if(x<l.x-l.rx)return [outlet-7,outlet+7];
    return x<=l.x?[Math.min(l.z-half,outlet-7),Math.max(l.z+half,outlet+7)]:[l.z-half,l.z+half];
}
