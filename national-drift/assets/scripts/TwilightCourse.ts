import type { Point } from './HarborTrack';

/** Stadium straight, park S, tightening shopping crescent and an open viaduct corridor. */
export const twilightLayout:Point[]=[
    [-91,98],[-68,112],[-44,111],[-22,95],[-20,74],[-36,63],[-58,66],
    [-74,57],[-75,37],[-56,27],[-37,29],
    [-20,50],[8,50],[28,38],[51,46],[65,32],[62,12],[78,-6],[96,-17],
    [106,-38],[94,-57],[70,-61],[48,-61],[30,-78],[29,-100],[8,-113],
    [-16,-113],[-35,-99],[-48,-85],[-67,-88],[-87,-78],[-99,-56],
    [-99,-30],[-99,-4],[-99,22],[-96,47],[-102,73],
].map(([x,z])=>({x,z}));
export const twilightCourse={targetLength:775,stadium:{x:-58,z:88},park:{x:0,z:1},pass:{x:-99,z:-5,length:18,halfWidth:4.1,transition:13}};
