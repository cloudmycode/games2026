import { TrackId, trackOrder } from './HarborTrack';
import { achievements } from './AchievementCatalog';

export type MilestoneId = `master:${TrackId}` | 'career:complete' | 'career:master';
export const milestoneIds: readonly MilestoneId[] = [...trackOrder.map(id => `master:${id}` as MilestoneId), 'career:complete', 'career:master'];
export const milestoneValue = (id: MilestoneId, economyVersion = 4): number => economyVersion < 4
    ? id === 'career:master' ? 8000 : id === 'career:complete' ? 2000 : 400
    : id === 'career:master' ? 800 : id === 'career:complete' ? 300 : 150;
export function validMilestones(value: unknown): value is MilestoneId[] {
    return Array.isArray(value) && new Set(value).size === value.length && value.every(id => milestoneIds.includes(id));
}
export function milestoneCoins(ids: readonly MilestoneId[], economyVersion = 4): number { return ids.reduce((sum, id) => sum + milestoneValue(id, economyVersion), 0); }
export function reachedMilestones(completed: readonly TrackId[], claimed: readonly string[], paid: readonly MilestoneId[]): MilestoneId[] {
    const ids: MilestoneId[] = [];
    for (const track of trackOrder) if (achievements.filter(a => a.track === track).every(a => claimed.includes(a.id))) ids.push(`master:${track}`);
    if (trackOrder.every(id => completed.includes(id))) ids.push('career:complete');
    if (achievements.every(a => claimed.includes(a.id))) ids.push('career:master');
    return ids.filter(id => !paid.includes(id));
}
