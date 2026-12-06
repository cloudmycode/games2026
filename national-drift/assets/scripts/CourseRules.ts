import type { TrackId } from './HarborTrack';

/** Geometry and lap format share a version so short-course records cannot block new personal bests. */
export const courseVersion = 2;
export const courseRules: Record<TrackId, { scale: number; laps: number }> = {
    harbor: { scale: 1.5, laps: 2 },
    quarry: { scale: 1.65, laps: 3 },
    mountain: { scale: 1.7, laps: 3 },
    windmill: { scale: 1, laps: 3 },
    town: { scale: 1, laps: 3 },
    oasis: { scale: 1, laps: 3 },
    snow: { scale:1,laps:3 },
    twilight:{scale:1,laps:3},
};
export interface CourseRecords { version: number; best: Record<TrackId, number>; }
export const freshCourseRecords = (): CourseRecords => ({ version: courseVersion, best: { harbor: 0, quarry: 0, mountain: 0, windmill: 0, town:0, oasis:0, snow:0, twilight:0 } });
export function validCourseRecords(records: CourseRecords): boolean {
    return !!records && records.version === courseVersion && !!records.best
        && (['harbor', 'quarry', 'mountain', 'windmill', 'town', 'oasis', 'snow', 'twilight'] as TrackId[]).every(id => Number.isFinite(records.best[id]) && records.best[id] >= 0);
}
