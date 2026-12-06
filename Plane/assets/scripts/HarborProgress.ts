export const harborSaveKey = 'tide-dock.harbor.v1';
export const legacyCoinKey = 'tide-dock.coins.v1';

export interface HarborProgress {
    coins: number;
}

export function readHarborProgress(saved: string | null, legacyCoins: string | null): HarborProgress {
    if (saved) {
        try {
            const progress = JSON.parse(saved) as HarborProgress | null;
            if (progress && Number.isSafeInteger(progress.coins) && progress.coins >= 0) {
                return { coins: progress.coins };
            }
        } catch {
            // An older wallet can still be recovered if the new save is unreadable.
        }
    }
    const coins = Number(legacyCoins);
    return { coins: Number.isSafeInteger(coins) && coins >= 0 ? coins : 0 };
}
