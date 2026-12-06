import { HarborTrack } from './HarborTrack';
import { DrivingSimulation } from './DrivingSimulation';
import { SupplyItem } from './SupplyPickups';
export interface CourseHint { zh: string; en: string; warning: boolean; }
export function firstCourseHint(track: HarborTrack, car: DrivingSimulation, supplies: readonly SupplyItem[]): CourseHint | null {
    if (track.id !== 'harbor' || !car.active) return null;
    if (car.onMud) return { zh: '泥浆会减速 · 离开后轮胎仍会带泥', en: 'Mud slows you down and leaves muddy tyres', warning: true };
    if (car.puncture > 0) return { zh: '刺钉损伤轮胎 · 下次从另一侧绕行', en: 'Spikes damage tyres. Pass on the other side', warning: true };
    const look = Math.max(22, car.speed * 2.1);
    let distance = Infinity, result: CourseHint | null = null;
    for (const hazard of track.hazards) {
        const gap = (hazard.start - car.trackDistance + track.length) % track.length;
        if (gap > look || gap > distance) continue;
        distance = gap;
        result = hazard.kind === 'mud' ? { zh: '前方泥浆 · 绕开棕色区域保车速', en: 'Mud ahead. Avoid the brown surface', warning: true }
            : { zh: '前方刺钉 · 从空出的半边绕行', en: 'Spikes ahead. Use the clear half of the road', warning: true };
    }
    for (const item of supplies) {
        const gap = (item.distance - car.trackDistance + track.length) % track.length;
        if (gap > look || gap > distance) continue;
        distance = gap;
        result = item.kind === 'nitro' ? { zh: '蓝色气瓶 · 拾取后立即加速', en: 'Blue bottle. Pick it up for an instant boost', warning: false }
            : item.kind === 'ammo' ? { zh: '弹夹补充弹药 · 吃掉后本场不再刷新', en: 'Magazine refills ammo. Supplies do not respawn', warning: false }
            : { zh: '扳手修复赛车 · 吃掉后本场不再刷新', en: 'Wrench repairs your car. Supplies do not respawn', warning: false };
    }
    return result;
}
