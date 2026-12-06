/** Trial access is enabled only by the isolated weapon-test entry installed before the game boots. */
export function weaponPlaytestEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    const entry = (window as Window & { DriftWeaponTrial?: { isolationReady?: boolean } }).DriftWeaponTrial;
    return entry?.isolationReady === true;
}
