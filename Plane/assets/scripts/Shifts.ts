import type { Shift } from './DockRules';

const C = 'coral';
const M = 'mint';
const B = 'blue';
const G = 'gold';

export const shifts: readonly Shift[] = [
    {
        name: '晨潮首航', nameEn: 'Morning Tide', capacity: 4,
        lanes: [[C, M, M], [M, C, C], [B, B]],
        orders: [[[C, 2], [M, 2]], [[B, 2], [C, 1], [M, 1]]],
    },
    {
        name: '窄湾会船', nameEn: 'Narrow Bay', capacity: 3,
        lanes: [[G, B, M], [C, M, C], [B, G, M, M, C, C]],
        orders: [[[C, 2], [B, 2], [M, 2]], [[M, 2], [G, 2], [C, 2]]],
    },
    {
        name: '双线接驳', nameEn: 'Twin Berths', capacity: 3,
        lanes: [[G, G, C, M], [C, B, G, C, M, G, C], [B, M, B]],
        orders: [[[B, 2], [C, 2], [G, 2], [B, 1]], [[M, 2], [G, 2], [C, 2], [M, 1]]],
    },
    {
        name: '深水航道', nameEn: 'Deepwater Channel', capacity: 3,
        lanes: [[C, G, G, B, M, C, G, B], [B, M, C, C], [G, B, M, M]],
        orders: [[[G, 2], [B, 2], [C, 2], [M, 2]], [[B, 2], [M, 2], [G, 2], [C, 2]]],
    },
    {
        name: '风起外港', nameEn: 'Windward Harbor', capacity: 3,
        lanes: [[M, G, B, C, G], [G, C, B, M, B, B, C, M, G], [C, M, G, C]],
        orders: [[[C, 3], [B, 2], [G, 2], [M, 2]], [[B, 2], [M, 2], [C, 2], [G, 3]]],
    },
    {
        name: '灯塔夜班', nameEn: 'Lighthouse Watch', capacity: 4,
        lanes: [[G, G, C, B, M], [B, C, M, C, G], [C, M, B, G, B, M, B, G, M, C]],
        orders: [[[M, 2], [C, 3], [G, 3], [B, 2]], [[C, 2], [G, 2], [B, 3], [M, 3]]],
    },
    // Harbor dispatch
    {
        name: '南堤调车', nameEn: 'South Quay', capacity: 4,
        lanes: [[C, M, C], [G, G, M, G], [G, C, C, M, M]],
        orders: [[[C, 1], [G, 3], [M, 1]], [[C, 2], [G, 1], [M, 3], [C, 1]]],
    },
    {
        name: '双船接班', nameEn: 'Ferry Relay', capacity: 4,
        lanes: [[G, B, B, G, B, C], [G, G, B], [B, C, B, B, B]],
        orders: [[[G, 3], [B, 1], [C, 2], [B, 2]], [[B, 2], [G, 1], [B, 3]]],
    },
    {
        name: '回环留位', nameEn: 'Room to Turn', capacity: 3,
        lanes: [[M, C, M, C, B], [C, M, C, B, M, M], [C, M, C]],
        orders: [[[M, 1], [B, 1], [M, 3], [C, 3]], [[C, 3], [M, 2], [B, 1]]],
    },
    {
        name: '三道交汇', nameEn: 'Three Lanes', capacity: 4,
        lanes: [[B, B, G, G, C, M, M], [B, B, C], [M, B, B, B, M]],
        orders: [[[M, 3], [C, 2], [B, 2], [M, 1]], [[B, 3], [G, 2], [B, 2]]],
    },
    {
        name: '木栈长队', nameEn: 'Timber Queue', capacity: 4,
        lanes: [[C, B, M, B, B, B, M], [B, M, C, G, G], [G, C, G, C]],
        orders: [[[B, 2], [G, 2], [M, 2], [C, 2]], [[G, 2], [M, 1], [C, 2], [B, 3]]],
    },
    {
        name: '海风换班', nameEn: 'Sea Breeze', capacity: 3,
        lanes: [[C, C, B, M, M], [B, C, C, B, G, B, G], [B, C, G, G]],
        orders: [[[C, 2], [B, 2], [M, 2], [G, 2]], [[B, 2], [C, 3], [G, 2], [B, 1]]],
    },
    // Outer harbor
    {
        name: '外港联运', nameEn: 'Outer Harbor', capacity: 4,
        lanes: [[M, M, B, G, M], [G, G, C, C], [G, B, B, C, C, M, M]],
        orders: [[[M, 2], [G, 1], [M, 1], [C, 3]], [[C, 1], [G, 3], [M, 2], [B, 3]]],
    },
    {
        name: '四色排班', nameEn: 'Four Colors', capacity: 3,
        lanes: [[B, M, C, G, B, C, G], [B, M, C, B], [M, M, B, B, M]],
        orders: [[[B, 3], [M, 2], [G, 1], [C, 1]], [[M, 3], [G, 1], [B, 3], [C, 2]]],
    },
    {
        name: '交错船期', nameEn: 'Ferry Stagger', capacity: 4,
        lanes: [[B, B, G, G], [G, C, M, G, B, G, B, G], [M, C, B, C, C, B]],
        orders: [[[C, 1], [B, 2], [G, 3], [B, 3], [M, 1]], [[G, 3], [M, 1], [B, 1], [C, 3]]],
    },
    {
        name: '双泊抢位', nameEn: 'Berth Juggle', capacity: 3,
        lanes: [[C, B, B, B, G, C], [B, C, C, B], [C, B, G, C, M, G, M, M]],
        orders: [[[C, 2], [B, 3], [G, 2], [C, 1], [M, 2]], [[B, 3], [G, 1], [C, 3], [M, 1]]],
    },
    {
        name: '远航接力', nameEn: 'Offshore Relay', capacity: 4,
        lanes: [[B, B, B, G, C, C, G], [B, B, M, B, M], [M, B, B, M, B, C, M, C]],
        orders: [[[M, 3], [C, 2], [G, 1], [B, 2], [C, 2]], [[B, 3], [G, 1], [B, 2], [M, 2], [B, 2]]],
    },
    {
        name: '窄环调度', nameEn: 'Tight Circuit', capacity: 3,
        lanes: [[G, C, B, B, G, G, M], [M, B, B, B, B, G, C, C], [M, B, M, M, M]],
        orders: [[[M, 3], [C, 3], [B, 2], [G, 2], [M, 1]], [[B, 2], [M, 1], [B, 3], [G, 2], [M, 1]]],
    },
    // Tide windows
    {
        name: '初探潮窗', nameEn: 'First Window', capacity: 4,
        lanes: [[B, C, B, B, C, B], [B, B, G, C, C], [G, C, G]],
        orders: [[[G, 2], [C, 3], [B, 1]], [[B, 3], [G, 1], [C, 2], [B, 2]]],
        tideWindows: [null, [4, 5, 10, 14]],
    },
    {
        name: '涨潮有约', nameEn: 'Rising Tide', capacity: 4,
        lanes: [[G, C, G, C], [M, G, G, M, C, G, G], [G, G, G, C, M]],
        orders: [[[C, 2], [G, 2], [C, 2], [G, 2]], [[M, 1], [G, 3], [M, 2], [G, 2]]],
        tideWindows: [null, [3, 7, 12, 16]],
    },
    {
        name: '间潮接驳', nameEn: 'Slackwater', capacity: 4,
        lanes: [[C, B, G, G, B, G, B], [M, B, C, G], [C, M, C, G, B]],
        orders: [[[M, 2], [C, 3], [G, 2]], [[C, 1], [B, 2], [G, 3], [B, 3]]],
        tideWindows: [null, [4, 7, 12, 16]],
    },
    {
        name: '交班等潮', nameEn: 'Tide Relay', capacity: 4,
        lanes: [[B, C, M, C, M, C], [M, C, C, G], [B, B, M, M, G, G, B]],
        orders: [[[C, 2], [M, 2], [C, 2], [B, 1]], [[B, 3], [M, 3], [C, 1], [G, 3]]],
        tideWindows: [null, [4, 8, 13, 17]],
    },
    {
        name: '外堤潮门', nameEn: 'Seawall Gate', capacity: 4,
        lanes: [[G, G, G, C], [B, M, M, C, C, M, G, M], [G, B, B, G, M, G]],
        orders: [[[G, 3], [B, 1], [M, 2], [G, 3]], [[G, 1], [B, 2], [C, 3], [M, 3]]],
        tideWindows: [null, [4, 7, 13, 18]],
    },
    {
        name: '低潮过港', nameEn: 'Low Water', capacity: 3,
        lanes: [[C, C, B, M, G, M], [C, C, C, B, M, G, C, G], [M, M, M, C]],
        orders: [[[C, 2], [M, 3], [G, 1], [C, 2]], [[C, 3], [B, 2], [M, 3], [G, 2]]],
        tideWindows: [null, [5, 8, 12, 18]],
    },
    // Deepwater watch
    {
        name: '深港长班', nameEn: 'Long Watch', capacity: 3,
        lanes: [[M, M, B, G, C], [C, G, G, C, C, M, B], [M, C, B, M, B, C, C, C]],
        orders: [[[C, 1], [G, 3], [C, 2], [M, 3], [C, 1]], [[B, 1], [M, 2], [C, 2], [B, 3], [C, 2]]],
    },
    {
        name: '风口换船', nameEn: 'Windward Swap', capacity: 3,
        lanes: [[M, M, G, C, C, G, B, C, C], [G, B, M, M, M, C, M], [G, B, G, C, C]],
        orders: [[[G, 3], [M, 1], [C, 1], [B, 2], [C, 3]], [[M, 1], [B, 1], [G, 2], [M, 2], [C, 3], [M, 2]]],
    },
    {
        name: '夜泊潮窗', nameEn: 'Night Window', capacity: 4,
        lanes: [[G, M, M, B, M, C, B, C, M, B], [M, B, B, C, B], [B, G, C, C, B, M, M]],
        orders: [[[B, 1], [G, 2], [C, 3], [B, 2], [M, 2], [B, 2]], [[M, 3], [B, 3], [M, 2], [C, 2]]],
        tideWindows: [null, [5, 11, 17, 22]],
    },
    {
        name: '双线竞泊', nameEn: 'Twin Rush', capacity: 3,
        lanes: [[C, B, M, B, B], [M, B, B, G, G, B, B, G, M, M], [M, B, B, M, C, B, B]],
        orders: [[[G, 1], [M, 3], [B, 3], [C, 1], [G, 2], [M, 1]], [[B, 3], [M, 1], [C, 1], [B, 3], [M, 1], [B, 2]]],
    },
    {
        name: '月潮调度', nameEn: 'Moon Tide', capacity: 4,
        lanes: [[G, G, G, C, G, B, M, G, G, G], [M, G, M, B, C, M, G, G], [M, G, M, M, G]],
        orders: [[[G, 3], [C, 2], [M, 1], [B, 2], [G, 3]], [[M, 3], [G, 3], [M, 3], [G, 3]]],
        tideWindows: [null, [5, 10, 17, 23]],
    },
    {
        name: '满港收航', nameEn: 'Harbor Finale', capacity: 4,
        lanes: [[B, B, C, M, B, G], [G, G, C, C, G, B, M, G], [G, B, B, B, M, G, M, M, M, M]],
        orders: [[[B, 3], [G, 2], [M, 2], [B, 1], [G, 2], [M, 2]], [[G, 3], [C, 3], [B, 3], [M, 3]]],
        tideWindows: [null, [5, 10, 18, 24]],
    },
];

export const tideTrial: Shift = {
    name: '潮汐试航', nameEn: 'Tide Trial', capacity: 3,
    lanes: [[B, C, G], [C, G, M], [B, M, C]],
    orders: [[[C, 2], [M, 2], [C, 1]], [[B, 2], [G, 2]]],
    tideWindows: [null, [3, 6, 9]],
};

export const tutorialShift: Shift = {
    name: '新手港湾', nameEn: 'First Ferry', capacity: 4,
    lanes: [[C, C], [B, B], []],
    orders: [[[C, 2]], [[B, 2]]],
};
