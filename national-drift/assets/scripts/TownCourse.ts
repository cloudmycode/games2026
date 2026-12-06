import type { Point } from './HarborTrack';

/** River promenade, two broad bridges, and closer-spaced town corners. */
export const townLayout: Point[] = [
    { x:-20,z:30 },{ x:2,z:30 },{ x:20,z:35 },{ x:44,z:30 },{ x:68,z:25 },
    { x:82,z:12 },{ x:83,z:-8 },{ x:83,z:-31 },{ x:68,z:-46 },
    { x:44,z:-47 },{ x:29,z:-60 },{ x:29,z:-79 },{ x:8,z:-89 },
    { x:-17,z:-89 },{ x:-34,z:-76 },{ x:-34,z:-57 },{ x:-49,z:-44 },
    { x:-72,z:-44 },{ x:-84,z:-30 },{ x:-85,z:-8 },{ x:-85,z:15 },
    { x:-85,z:44 },{ x:-85,z:78 },{ x:-75,z:105 },{ x:-52,z:119 },
    { x:-34,z:121 },{ x:-16,z:108 },{ x:5,z:124 },{ x:25,z:120 },{ x:46,z:111 },{ x:57,z:92 },
    { x:48,z:71 },{ x:31,z:66 },{ x:7,z:66 },
    { x:-18,z:66 },{ x:-40,z:66 },{ x:-54,z:61 },{ x:-61,z:49 },{ x:-57,z:36 },{ x:-44,z:30 },
];
export const townCourse={targetLength:710,riverHalfWidth:7.2,clock:{x:62,z:-75},banyan:{x:-62,z:8}};
export const townRiverZ=(x:number):number=>-4+8*Math.sin(x/36)+.035*x;
