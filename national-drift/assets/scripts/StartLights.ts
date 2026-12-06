export interface StartLightState { visible: boolean; redCount: number; green: boolean; lit: boolean; entrance: number; }
export function startLightState(phase: string, countdown: number, raceTime: number, practice: boolean): StartLightState {
    if (practice) return { visible: false, redCount: 0, green: false, lit: false, entrance: 0 };
    if (phase === 'countdown') {
        const elapsed = Math.max(0, 3 - countdown);
        return { visible: true, redCount: Math.min(3, Math.floor(elapsed + 1e-5) + 1), green: false,
            lit: countdown > .22 || Math.floor(countdown * 18) % 2 === 0, entrance: Math.min(1, elapsed / .18) };
    }
    const visible = phase === 'racing' && raceTime < .78;
    return { visible, redCount: 0, green: true, lit: Math.floor(raceTime / .11) % 2 === 0 || raceTime > .44,
        entrance: raceTime < .6 ? 1 : Math.max(0, 1 - (raceTime - .6) / .18) };
}
