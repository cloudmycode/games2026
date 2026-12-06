import { VehicleId, vehicles, starterVehicle, legacyStarterVehicle, vehicleTiers, vehicleWinsRequired } from './VehicleCatalog';
import { TrackId, trackOrder } from './HarborTrack';
import { defaultEquipment, Equipment, Loadout, PartSlot, PartState, partAt, validEquipment } from './PartsCatalog';
import { defaultWeapons, validWeapons, WeaponFamily, WeaponInventory, weaponFamilies, weaponPart } from './PartsCatalog';
import { cloneLibrary, defaultLibrary, GearLibrary, gearAt, gearById, gearCatalog, GearSlot, gearMaxLevel, validLibrary } from './EquipmentCatalog';
import { CareerState, cloneCareer, migrateCareer, newCareer, upgradeVehicleCareer, UnlockId, unlockIds, unlockAfterWin, unlockNotice, UnlockNotice, validCareer } from './CareerProgress';
import { achievements, AchievementRow, RaceAchievements, achievementCoins, newlyReached, validAchievements } from './AchievementCatalog';
import { CourseRecords, freshCourseRecords, validCourseRecords } from './CourseRules';
import { MilestoneId, validMilestones, milestoneCoins, reachedMilestones } from './CareerMilestones';

export const tirePrice = partAt('tires', 1).price;
export const upgradedTireGrip = partAt('tires', 1).grip;

const progressKey = 'national-drift/harbor-progress-v1';
export const weaponTrialBackupKey = 'national-drift/weapon-trial-backup-v1';
const legacyBestKey = 'national-drift/harbor-race-two-laps/best-v1';
const legacyPlacingBonuses = [70, 50, 35, 20, 0];
const previousStageRewards = {
    harbor: { finish: 100, placing: [70, 50, 35, 20, 0] },
    quarry: { finish: 140, placing: [100, 75, 50, 25, 0] },
    mountain: { finish: 180, placing: [130, 100, 70, 35, 0] },
    windmill: { finish: 300, placing: [230, 170, 120, 55, 0] },
    town: { finish: 320, placing: [240, 180, 130, 60, 0] },
    oasis: { finish:340, placing:[250,190,140,65,0] },
    snow:{finish:360,placing:[260,200,150,70,0]},
    twilight:{finish:380,placing:[270,210,160,75,0]},
} as const;
export const stageRewards = {
    harbor: previousStageRewards.harbor,
    quarry: { finish: 200, placing: [150, 110, 80, 40, 0] },
    mountain: { finish: 280, placing: [220, 160, 110, 50, 0] },
    windmill: previousStageRewards.windmill,
    town: previousStageRewards.town,
    oasis: previousStageRewards.oasis,
    snow:previousStageRewards.snow,
    twilight:previousStageRewards.twilight,
} as const;
export function racePayout(track: TrackId, place: number): { finish: number; placing: number } {
    return { finish: stageRewards[track].finish, placing: stageRewards[track].placing[place - 1] ?? 0 };
}
export const challengeBonus = 80;
export const trackChallengeBonus = (track: TrackId): number => track === 'mountain' || track === 'windmill' || track === 'town' || track === 'oasis' || track === 'snow' || track === 'twilight' ? 100 : challengeBonus;
export const trophies = [
    { name: '金杯', bit: 1, color: '#ffd36a' },
    { name: '银杯', bit: 2, color: '#d2e9f5' },
    { name: '铜杯', bit: 4, color: '#e49a69' },
] as const;
export type Trophy = typeof trophies[number];
/** A better placing includes all lower podium tiers; older saves get the same view. */
export function trophyCoverage(mask: number): number { return mask & 1 ? 7 : mask & 2 ? 6 : mask; }

export interface TrackProgress {
    unlocked: boolean;
    completed: boolean;
    isNew: boolean;
    bestTime: number;
    challengeComplete: boolean;
    trophyMask: number;
}

export function timeCentiseconds(seconds: number): number {
    return Math.floor(seconds * 100 + .00001);
}

interface Storage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export interface RaceReward {
    economyVersion?: 2 | 3 | 4;
    track?: TrackId;
    achievements?: string[];
    achievementCoins?: number;
    unlocks?: UnlockId[];
    milestones?: MilestoneId[];
    milestoneCoins?: number;
    raceId: number;
    place: number;
    finish: number;
    placing: number;
    challenge: number;
    newBest: boolean;
    newTrophy: boolean;
}

export interface GarageGoal {
    preview: VehicleId;
    tires?: boolean;
    price: number;
    remaining: number;
}

interface Save {
    milestones?: MilestoneId[];
    weaponTrialGranted?: true;
    ownedCars: VehicleId[];
    courseRecords: CourseRecords;
    achievements: string[];
    career: CareerState;
    library: GearLibrary;
    equipment: Equipment;
    weapons: WeaponInventory;
    weaponFamily: WeaponFamily;
    balance: number;
    tireLevel: 0 | 1;
    harborChallengeClaimed: boolean;
    bestTime: number;
    quarryBestTime: number;
    quarryChallengeClaimed: boolean;
    harborTrophies: number;
    quarryTrophies: number;
    lastReward: RaceReward | null;
    ownsJifeng: boolean;
    ownsLeiting: boolean;
    ownsGale: boolean;
    mountainBestTime: number; mountainTrophies: number; mountainChallengeClaimed: boolean;
    windmillTrophies: number; windmillChallengeClaimed: boolean;
    townTrophies: number; townChallengeClaimed: boolean;
    oasisTrophies:number; oasisChallengeClaimed:boolean;
    snowTrophies:number; snowChallengeClaimed:boolean;
    twilightTrophies:number; twilightChallengeClaimed:boolean;
    selectedCar: VehicleId;
}

type LegacySave = Partial<Omit<Save, 'lastReward'>> & {
    podiumClaimed?: boolean;
    lastReward?: (Partial<RaceReward> & { podium?: number }) | null;
};

export type TirePurchase = 'bought' | 'owned' | 'insufficient' | 'save-failed';
export type CarSelection = TirePurchase | 'selected' | 'locked';
export type PartPurchase = TirePurchase | 'locked';

function validReward(reward: RaceReward): boolean {
    // Keep historical receipts valid at their original values; only future races use the new table.
    const payout = reward.economyVersion === undefined ? { finish: 100, placing: legacyPlacingBonuses[reward.place - 1] }
        : (reward.economyVersion === 2 || reward.economyVersion === 3 || reward.economyVersion === 4) && reward.track !== undefined && trackOrder.includes(reward.track)
            ? { finish: (reward.economyVersion === 2 ? previousStageRewards : stageRewards)[reward.track].finish,
                placing: (reward.economyVersion === 2 ? previousStageRewards : stageRewards)[reward.track].placing[reward.place - 1] } : null;
    return (reward.achievements === undefined || validAchievements(reward.achievements))
        && (reward.milestones === undefined || validMilestones(reward.milestones))
        && (reward.milestoneCoins ?? 0) === milestoneCoins(reward.milestones ?? [], reward.economyVersion ?? 3)
        && (reward.achievementCoins ?? 0) === achievementCoins(reward.achievements ?? [])
        && (!reward.unlocks || Array.isArray(reward.unlocks) && new Set(reward.unlocks).size === reward.unlocks.length && reward.unlocks.every(id => unlockIds.includes(id)))
        && Number.isSafeInteger(reward.raceId) && reward.raceId > 0
        && Number.isInteger(reward.place) && reward.place >= 1 && reward.place <= 5
        && payout !== null && reward.finish === payout.finish && reward.placing === payout.placing
        && (reward.challenge === 0 || reward.challenge === trackChallengeBonus(reward.track ?? 'harbor'))
        && typeof reward.newBest === 'boolean'
        && typeof reward.newTrophy === 'boolean' && (!reward.newTrophy || reward.place <= trophies.length);
}

function validSave(save: Save): boolean {
    return (save.weaponTrialGranted === undefined || save.weaponTrialGranted === true)
        && (save.milestones === undefined || validMilestones(save.milestones))
        && validCourseRecords(save.courseRecords) && validAchievements(save.achievements) && validCareer(save.career) && validLibrary(save.library) && validEquipment(save.equipment) && validWeapons(save.weapons) && weaponFamilies.includes(save.weaponFamily)
        && save.equipment.weapon.owned === save.weapons[save.weaponFamily].owned
        && save.equipment.weapon.equipped === save.weapons[save.weaponFamily].equipped
        && Number.isSafeInteger(save.balance) && save.balance >= 0
        && (save.tireLevel === 0 || save.tireLevel === 1)
        && typeof save.harborChallengeClaimed === 'boolean'
        && Number.isFinite(save.bestTime) && save.bestTime >= 0
        && Number.isFinite(save.quarryBestTime) && save.quarryBestTime >= 0 && typeof save.quarryChallengeClaimed === 'boolean'
        && [save.harborTrophies, save.quarryTrophies, save.mountainTrophies, save.windmillTrophies, save.townTrophies, save.oasisTrophies, save.snowTrophies, save.twilightTrophies].every(mask => Number.isInteger(mask) && mask >= 0 && mask <= 7)
        && typeof save.twilightChallengeClaimed === 'boolean'
        && typeof save.snowChallengeClaimed === 'boolean'
        && typeof save.oasisChallengeClaimed === 'boolean'
        && typeof save.townChallengeClaimed === 'boolean'
        && typeof save.windmillChallengeClaimed === 'boolean'
        && (save.lastReward === null || !!save.lastReward && validReward(save.lastReward))
        && typeof save.ownsJifeng === 'boolean'
        && typeof save.ownsLeiting === 'boolean' && typeof save.ownsGale === 'boolean'
        && Number.isFinite(save.mountainBestTime) && save.mountainBestTime >= 0 && typeof save.mountainChallengeClaimed === 'boolean'
        && Array.isArray(save.ownedCars) && (save.ownedCars.includes(starterVehicle) || save.ownedCars.includes(legacyStarterVehicle)) && new Set(save.ownedCars).size === save.ownedCars.length
        && save.ownedCars.every(id => vehicleTiers.includes(id)) && save.ownedCars.includes(save.selectedCar);
}

export class RaceProgression {
    private save: Save | null = null;

    constructor(private readonly storage: Storage, options: { unlockWeaponsForTesting?: boolean } = {}) {
        this.load();
        if (options.unlockWeaponsForTesting) this.grantTrialWeapons();
    }

    /** One-time playtest access: preserve the original save, coins, cars and purchased strength levels. */
    private grantTrialWeapons(): boolean {
        if (!this.save) return false;
        if (this.save.weaponTrialGranted) return true;
        try {
            if (this.storage.getItem(weaponTrialBackupKey) === null) {
                const backup = this.storage.getItem(progressKey) ?? JSON.stringify(this.save);
                this.storage.setItem(weaponTrialBackupKey, backup);
                if (this.storage.getItem(weaponTrialBackupKey) !== backup) return false;
            }
        } catch { return false; }
        const library = this.library;
        for (const family of weaponFamilies) {
            library.unlocked[family] = true;
            library.owned[family] = Math.max(1, library.owned[family]);
        }
        library.selected.weapon = 'sniper';
        return this.commitLibrary(library, this.balance, true);
    }

    get available(): boolean {
        return this.save !== null;
    }

    get weaponTrialActive(): boolean { return this.save?.weaponTrialGranted === true; }

    get library(): GearLibrary { return cloneLibrary(this.save?.library ?? defaultLibrary()); }
    achievementsFor(track: TrackId): AchievementRow[] {
        return achievements.filter(a => a.track === track).map(({ id, name, goal, coins }) => ({ id, name, goal, coins, claimed: this.save?.achievements.includes(id) ?? false }));
    }
    get career(): CareerState { return cloneCareer(this.save?.career ?? newCareer()); }
    get completedTaskCount(): number { return this.save?.achievements.length ?? 0; }
    get careerComplete(): boolean { return trackOrder.every(id => this.career.completed.includes(id)); }
    get tasksComplete(): boolean { return this.completedTaskCount === achievements.length; }
    get pendingUnlock(): UnlockNotice | null { const id = this.save?.career.pending[0]; return id ? unlockNotice(id) : null; }
    acknowledgeUnlock(): boolean {
        if (!this.save || !this.save.career.pending.length) return false;
        const career = this.career; career.pending.shift(); return this.commit({ ...this.save, career });
    }
    markSeen(id: UnlockId): boolean {
        if (!this.save || !this.save.career.unseen.includes(id)) return true;
        const career = this.career; career.unseen = career.unseen.filter(value => value !== id); return this.commit({ ...this.save, career });
    }
    trackUnlocked(id: TrackId): boolean { return this.career.tracks.includes(id); }
    carUnlocked(id: VehicleId): boolean { return this.career.cars.includes(id) || this.ownsCar(id); }
    carRequirement(id: VehicleId): string { return '累计前三 ' + vehicleWinsRequired(id) + ' 场解锁（' + this.career.vehicleWins + '/' + vehicleWinsRequired(id) + '）'; }
    nextTrack(id: TrackId): TrackId | null { const next = trackOrder[trackOrder.indexOf(id) + 1]; return next && this.trackUnlocked(next) ? next : null; }
    suggestedTrack(): TrackId {
        const unlocked = trackOrder.filter(id => this.trackUnlocked(id));
        return unlocked.find(id => !this.career.completed.includes(id)) ?? unlocked[unlocked.length - 1] ?? 'harbor';
    }

    gearQualified(id: string): boolean {
        const item = gearById(id);
        if (!item) return false;
        if (this.library.unlocked[id]) return true;
        if (item.family) return true;
        if (!item.condition) return true;
        if (item.condition === 'harbor-gold') return ((this.save?.harborTrophies ?? 0) & 1) !== 0;
        const stage = item.condition.split('-')[0] as TrackId;
        return this.career.completed.includes(stage) || stage === 'harbor' && this.save?.harborChallengeClaimed === true;
    }

    gearRequirement(id: string): string {
        const item = gearById(id);
        if (item?.family) return '可独立购买和升级';
        return item?.condition === 'mountain-podium' ? '盘山公路前三解锁' : item?.condition === 'quarry-podium' ? '采石场前三解锁'
            : item?.condition === 'harbor-gold' ? '港湾金杯解锁' : '港湾前三解锁';
    }

    unlockGear(id: string): PartPurchase {
        if (!this.load() || !this.save) return 'save-failed';
        const library = this.library;
        if (!gearById(id) || !this.gearQualified(id)) return 'locked';
        if (library.unlocked[id]) return 'owned';
        library.unlocked[id] = true;
        return this.commitLibrary(library, this.balance) ? 'bought' : 'save-failed';
    }

    purchaseGear(id: string): PartPurchase {
        if (!this.load() || !this.save) return 'save-failed';
        const item = gearById(id), library = this.library;
        if (!item || !library.unlocked[id]) return 'locked';
        if (library.owned[id]) return 'owned';
        if (this.balance < item.price) return 'insufficient';
        library.owned[id] = 1;
        return this.commitLibrary(library, this.balance - item.price) ? 'bought' : 'save-failed';
    }

    upgradeGear(id: string): PartPurchase {
        if (!this.load() || !this.save) return 'save-failed';
        const item = gearById(id), library = this.library, level = library.owned[id];
        if (!item || !library.unlocked[id] || !level) return 'locked';
        if (level >= gearMaxLevel(item)) return 'owned';
        const price = item.upgrades[level - 1];
        if (this.balance < price) return 'insufficient';
        library.owned[id]++;
        return this.commitLibrary(library, this.balance - price) ? 'bought' : 'save-failed';
    }

    equipGear(id: string): CarSelection {
        if (!this.load() || !this.save) return 'save-failed';
        const item = gearById(id), library = this.library;
        if (!item || !library.owned[id] || !library.unlocked[id]) return 'locked';
        if (library.selected[item.slot] === id) return 'selected';
        library.selected[item.slot] = id;
        return this.commitLibrary(library, this.balance) ? 'selected' : 'save-failed';
    }

    private commitLibrary(library: GearLibrary, balance: number, weaponTrialGranted = this.save?.weaponTrialGranted): boolean {
        if (!this.save || !validLibrary(library)) return false;
        const tier = (slot: 'tires' | 'armor'): PartState => ({
            owned: Math.max(0, ...gearAt(slot).filter(item => library.owned[item.id] > 0).map(item => item.variant)),
            equipped: library.selected[slot] ? gearById(library.selected[slot]!)!.variant : 0,
        });
        for (const family of weaponFamilies) library.unlocked[family] = true;
        const weaponFamily = (library.selected.weapon as WeaponFamily | null) ?? this.save.weaponFamily;
        const weapons = {} as WeaponInventory;
        for (const family of weaponFamilies) weapons[family] = { owned: library.owned[family],
            equipped: library.selected.weapon === family ? library.owned[family] : 0 };
        const equipment: Equipment = { tires: tier('tires'), armor: tier('armor'), weapon: { ...weapons[weaponFamily] } };
        return this.commit({ ...this.save, library, balance, equipment, weapons, weaponFamily, weaponTrialGranted,
            tireLevel: equipment.tires.owned > 0 ? 1 : 0 });
    }

    get balance(): number {
        return this.save?.balance ?? 0;
    }

    get tireLevel(): number {
        return this.partState('tires').equipped;
    }

    partState(slot: PartSlot): PartState {
        const state = this.save?.equipment[slot] ?? defaultEquipment()[slot];
        return { ...state };
    }

    get loadout(): Loadout {
        const library = this.library;
        return { tires: library.selected.tires ? gearById(library.selected.tires)!.variant : 0,
            armor: library.selected.armor ? gearById(library.selected.armor)!.variant : 0,
            weapon: library.selected.weapon ? library.owned[library.selected.weapon] : 0 };
    }

    get weaponFamily(): WeaponFamily { return (this.save?.library.selected.weapon as WeaponFamily | null) ?? this.save?.weaponFamily ?? 'rifle'; }
    weaponState(family: WeaponFamily): PartState { return { ...(this.save?.weapons[family] ?? defaultWeapons()[family]) }; }
    get weaponCollection(): WeaponInventory {
        return weaponFamilies.reduce((inventory, f) => { inventory[f] = this.weaponState(f); return inventory; }, {} as WeaponInventory);
    }

    purchaseWeapon(family: WeaponFamily, level: number): PartPurchase {
        if (!weaponFamilies.includes(family)) return 'locked';
        const owned = this.library.owned[family];
        if (level <= owned) return 'owned';
        if (level !== owned + 1) return 'locked';
        return owned ? this.upgradeGear(family) : this.purchaseGear(family);
    }

    equipWeapon(family: WeaponFamily, level: number): CarSelection {
        if (!this.load() || !this.save || !weaponFamilies.includes(family)) return 'locked';
        if (level === 0) { const library = this.library; library.selected.weapon = null;
            return this.commitLibrary(library, this.balance) ? 'selected' : 'save-failed'; }
        return level === this.library.owned[family] ? this.equipGear(family) : 'locked';
    }

    get bestTime(): number {
        return this.bestTimeFor('harbor');
    }

    bestTimeFor(track: TrackId): number {
        return this.save?.courseRecords.best[track] ?? 0;
    }

    previousCourseBestTimeFor(track: TrackId): number {
        if (track === 'windmill' || track === 'town' || track === 'oasis' || track === 'snow' || track === 'twilight') return 0;
        return track === 'mountain' ? this.save?.mountainBestTime ?? 0 : track === 'quarry' ? this.save?.quarryBestTime ?? 0 : this.save?.bestTime ?? 0;
    }

    trackProgress(track: TrackId): TrackProgress {
        const quarry = track === 'quarry', mountain = track === 'mountain';
        return {
            unlocked: this.trackUnlocked(track), completed: this.career.completed.includes(track),
            isNew: this.career.unseen.includes(('track:' + track) as UnlockId),
            bestTime: this.bestTimeFor(track),
            challengeComplete: (track === 'twilight' ? this.save?.twilightChallengeClaimed : track === 'snow' ? this.save?.snowChallengeClaimed : track === 'oasis' ? this.save?.oasisChallengeClaimed : track === 'town' ? this.save?.townChallengeClaimed : track === 'windmill' ? this.save?.windmillChallengeClaimed : mountain ? this.save?.mountainChallengeClaimed : quarry ? this.save?.quarryChallengeClaimed : this.save?.harborChallengeClaimed) ?? false,
            trophyMask: trophyCoverage((track === 'twilight' ? this.save?.twilightTrophies : track === 'snow' ? this.save?.snowTrophies : track === 'oasis' ? this.save?.oasisTrophies : track === 'town' ? this.save?.townTrophies : track === 'windmill' ? this.save?.windmillTrophies : mountain ? this.save?.mountainTrophies : quarry ? this.save?.quarryTrophies : this.save?.harborTrophies) ?? 0),
        };
    }

    get selectedCar(): VehicleId {
        return this.save?.selectedCar ?? starterVehicle;
    }

    ownsCar(car: VehicleId): boolean {
        return this.save?.ownedCars.includes(car) ?? car === starterVehicle;
    }

    get garageGoal(): GarageGoal | null {
        if (!this.save) return null;
        const { balance, tireLevel } = this.save;
        if (tireLevel === 0) return { preview: this.selectedCar, tires: true, price: tirePrice, remaining: Math.max(0, tirePrice - balance) };
        const preview = vehicleTiers.find(id => !this.ownsCar(id));
        if (!preview) return null;
        const price = vehicles[preview].price;
        return { preview, price, remaining: Math.max(0, price - balance) };
    }

    nextRaceId(): number | null {
        if (!this.load()) return null;
        return (this.save?.lastReward?.raceId ?? 0) + 1;
    }

    settle(raceId: number, place: number, time: number, track: TrackId = 'harbor', stats?: RaceAchievements): RaceReward | null {
        if (!this.load() || !this.save) return null;
        if (!this.trackUnlocked(track)) return null;
        const save = this.save;
        if (save.lastReward?.raceId === raceId) return save.lastReward;
        if (raceId !== (save.lastReward?.raceId ?? 0) + 1
            || !Number.isInteger(place) || place < 1 || place > 5
            || !Number.isFinite(time) || time <= 0) return null;

        const quarry = track === 'quarry', mountain = track === 'mountain';
        const challengeKey = track === 'twilight' ? 'twilightChallengeClaimed' : track === 'snow' ? 'snowChallengeClaimed' : track === 'oasis' ? 'oasisChallengeClaimed' : track === 'town' ? 'townChallengeClaimed' : track === 'windmill' ? 'windmillChallengeClaimed' : mountain ? 'mountainChallengeClaimed' : quarry ? 'quarryChallengeClaimed' : 'harborChallengeClaimed';
        const trophyKey = track === 'twilight' ? 'twilightTrophies' : track === 'snow' ? 'snowTrophies' : track === 'oasis' ? 'oasisTrophies' : track === 'town' ? 'townTrophies' : track === 'windmill' ? 'windmillTrophies' : mountain ? 'mountainTrophies' : quarry ? 'quarryTrophies' : 'harborTrophies';
        const previousBest = this.bestTimeFor(track);
        const improved = previousBest > 0 && timeCentiseconds(time) < timeCentiseconds(previousBest);
        const challenge = !save[challengeKey] && (quarry ? improved : place <= trophies.length) ? trackChallengeBonus(track) : 0;
        const trophyBit = place <= trophies.length ? trophyCoverage(trophies[place - 1].bit) : 0;
        const reached = stats ? newlyReached(track, place, stats, save.achievements) : [];
        const bonus = achievementCoins(reached);
        const payout = racePayout(track, place);
        const reward: RaceReward = {
            economyVersion: 4, track,
            achievements: reached, achievementCoins: bonus,
            raceId, place, finish: payout.finish, placing: payout.placing, challenge,
            newBest: previousBest === 0 || improved,
            newTrophy: trophyBit !== 0 && (trophyCoverage(save[trophyKey]) & trophyBit) !== trophyBit,
        };
        const next: Save = {
            ...save,
            achievements: [...save.achievements, ...reached],
            balance: save.balance + reward.finish + reward.placing + challenge + bonus,
            [challengeKey]: save[challengeKey] || challenge > 0,
            [trophyKey]: save[trophyKey] | trophyBit,
            courseRecords: { version: save.courseRecords.version, best: { ...save.courseRecords.best, [track]: reward.newBest ? time : previousBest } },
            lastReward: reward,
        };
        if (place <= 3) {
            const library = cloneLibrary(next.library), unlocked = unlockAfterWin(save.career, track, library, (next.harborTrophies & 1) !== 0);
            next.library = library; next.career = unlocked.career; reward.unlocks = unlocked.unlocked;
        } else reward.unlocks = [];
        reward.milestones = reachedMilestones(next.career.completed, next.achievements, save.milestones ?? []);
        reward.milestoneCoins = milestoneCoins(reward.milestones);
        next.milestones = [...(save.milestones ?? []), ...reward.milestones];
        next.balance += reward.milestoneCoins;
        return this.commit(next) ? reward : null;
    }

    purchaseTires(): TirePurchase {
        const result = this.purchasePart('tires', 1);
        return result === 'locked' ? 'owned' : result;
    }

    purchasePart(slot: PartSlot, level: number): PartPurchase {
        if (slot === 'weapon') return this.purchaseWeapon(this.weaponFamily, level);
        const item = gearAt(slot).find(gear => gear.variant === level);
        return item ? this.purchaseGear(item.id) : 'locked';
    }

    equipPart(slot: PartSlot, level: number): CarSelection {
        if (slot === 'weapon') return this.equipWeapon(this.weaponFamily, level);
        if (!this.load() || !this.save) return 'save-failed';
        if (level === 0) { const library = this.library; library.selected[slot] = null;
            return this.commitLibrary(library, this.balance) ? 'selected' : 'save-failed'; }
        const item = gearAt(slot).find(gear => gear.variant === level);
        return item ? this.equipGear(item.id) : 'locked';
    }

    purchaseCar(car: VehicleId, select = true): CarSelection {
        if (!this.load() || !this.save) return 'save-failed';
        if (this.ownsCar(car)) return 'owned';
        if (!this.carUnlocked(car)) return 'locked';
        const price = vehicles[car].price;
        if (this.save.balance < price) return 'insufficient';
        return this.commit({ ...this.save, ownedCars: [...this.save.ownedCars, car], balance: this.save.balance - price, ownsJifeng: this.save.ownsJifeng || car === 'jifeng', ownsLeiting: this.save.ownsLeiting || car === 'leiting', ownsGale: this.save.ownsGale || car === 'gale', selectedCar: select ? car : this.save.selectedCar })
            ? 'bought' : 'save-failed';
    }

    selectCar(car: VehicleId): CarSelection {
        if (!this.load() || !this.save) return 'save-failed';
        if (!this.ownsCar(car)) return 'locked';
        if (car === this.save.selectedCar) return 'selected';
        return this.commit({ ...this.save, selectedCar: car }) ? 'selected' : 'save-failed';
    }

    private load(): boolean {
        if (this.save) return true;
        try {
            const raw = this.storage.getItem(progressKey);
            if (raw !== null) {
                const previous: LegacySave | null = JSON.parse(raw);
                if (!previous || typeof previous !== 'object') return false;
                const { podiumClaimed, lastReward, ...saved } = previous;
                const migratedLibrary = defaultLibrary();
                for (const slot of ['tires', 'armor'] as const) {
                    const legacy = previous.equipment?.[slot] ?? (slot === 'tires' ? { owned: previous.tireLevel ?? 0, equipped: previous.tireLevel ?? 0 } : { owned: 0, equipped: 0 });
                    for (const item of gearAt(slot)) if (item.variant <= legacy.owned) {
                        migratedLibrary.owned[item.id] = 1; migratedLibrary.unlocked[item.id] = true;
                    }
                    migratedLibrary.selected[slot] = gearAt(slot).find(item => item.variant === legacy.equipped)?.id ?? null;
                }
                const legacyWeapons = previous.weapons ?? defaultWeapons(previous.equipment?.weapon);
                for (const family of weaponFamilies) { migratedLibrary.owned[family] = (legacyWeapons[family]?.owned ?? 0); if ((legacyWeapons[family]?.owned ?? 0) > 0) migratedLibrary.unlocked[family] = true; }
                const legacyFamily = previous.weaponFamily ?? 'rifle';
                migratedLibrary.selected.weapon = (legacyWeapons[legacyFamily]?.equipped ?? 0) > 0 ? legacyFamily : null;
                const parsed = {
                    ownedCars: previous.ownedCars ?? [starterVehicle, 'feiyan', ...(previous.ownsJifeng ? ['jifeng'] : []), ...(previous.ownsLeiting ? ['leiting'] : []), ...(previous.ownsGale ? ['gale'] : [])],
                    courseRecords: previous.courseRecords ?? freshCourseRecords(),
                    achievements: previous.achievements ?? [],
                    ownsJifeng: false, ownsLeiting: false, ownsGale: false, mountainBestTime: 0, mountainTrophies: 0, mountainChallengeClaimed: false, selectedCar: 'feiyan', quarryBestTime: 0,
                    harborChallengeClaimed: podiumClaimed ?? false, quarryChallengeClaimed: false,
                    harborTrophies: 0, quarryTrophies: 0, windmillTrophies: 0, windmillChallengeClaimed: false, townTrophies:0, townChallengeClaimed:false, oasisTrophies:0, oasisChallengeClaimed:false, snowTrophies:0, snowChallengeClaimed:false, twilightTrophies:0, twilightChallengeClaimed:false, ...saved,
                    lastReward: lastReward ? {
                        ...lastReward, challenge: lastReward.challenge ?? lastReward.podium, newTrophy: lastReward.newTrophy ?? false,
                    } : lastReward,
                    library: previous.library ? { owned: { ...Object.assign({}, ...gearCatalog.map(g => ({ [g.id]: 0 }))), ...previous.library.owned },
                        unlocked: { ...Object.assign({}, ...gearCatalog.map(g => ({ [g.id]: !g.condition }))), ...previous.library.unlocked }, selected: { ...previous.library.selected } } : migratedLibrary,
                    career: previous.career ?? migrateCareer((previous.harborTrophies ?? 0) || (previous.harborChallengeClaimed || podiumClaimed ? 4 : 0), previous.quarryTrophies ?? 0, previous.quarryBestTime ?? 0, previous.ownsJifeng ?? false),
                    equipment: previous.equipment ?? defaultEquipment(previous.tireLevel === 1 ? 1 : 0),
                    weaponFamily: previous.weaponFamily ?? 'rifle',
                    weapons: previous.weapons ?? defaultWeapons(previous.equipment?.weapon),
                } as Save;
                // Add only the new record to an old save; retain existing times and version.
                if (parsed.courseRecords?.best && parsed.courseRecords.best.windmill === undefined) parsed.courseRecords = {
                    ...parsed.courseRecords, best: { ...parsed.courseRecords.best, windmill: 0 },
                };
                if (parsed.courseRecords?.best && parsed.courseRecords.best.town === undefined) parsed.courseRecords = {
                    ...parsed.courseRecords, best:{...parsed.courseRecords.best,town:0},
                };
                if(parsed.courseRecords?.best && parsed.courseRecords.best.oasis===undefined) parsed.courseRecords={...parsed.courseRecords,best:{...parsed.courseRecords.best,oasis:0}};
                if(parsed.courseRecords?.best&&parsed.courseRecords.best.snow===undefined)parsed.courseRecords={...parsed.courseRecords,best:{...parsed.courseRecords.best,snow:0}};
                if(parsed.courseRecords?.best&&parsed.courseRecords.best.twilight===undefined)parsed.courseRecords={...parsed.courseRecords,best:{...parsed.courseRecords.best,twilight:0}};
                parsed.career = upgradeVehicleCareer(parsed.career, parsed.ownedCars, previous.ownedCars === undefined);
                for (const family of weaponFamilies) parsed.library.unlocked[family] = true;
                parsed.weaponFamily = (parsed.library.selected.weapon as WeaponFamily | null) ?? parsed.weaponFamily;
                parsed.weapons = weaponFamilies.reduce((inventory, f) => { inventory[f] = { owned: parsed.library.owned[f],
                    equipped: parsed.library.selected.weapon === f ? parsed.library.owned[f] : 0 }; return inventory; }, {} as WeaponInventory);
                parsed.equipment = { ...parsed.equipment, weapon: { ...parsed.weapons[parsed.weaponFamily] } };
                if (previous.ownsLeiting === undefined && parsed.career.completed.includes('quarry') && !parsed.career.cars.includes('leiting')) {
                    parsed.career = cloneCareer(parsed.career); parsed.career.cars.push('leiting'); parsed.career.unseen.push('car:leiting');
                }
                if (parsed.career.completed.includes('quarry') && !parsed.career.tracks.includes('mountain')) {
                    parsed.career = cloneCareer(parsed.career); parsed.career.tracks.push('mountain');
                    if (!parsed.career.unseen.includes('track:mountain')) parsed.career.unseen.push('track:mountain');
                    if (!parsed.career.pending.includes('track:mountain')) parsed.career.pending.push('track:mountain');
                }
                if (parsed.career.completed.includes('mountain') && !parsed.career.tracks.includes('windmill')) {
                    parsed.career = cloneCareer(parsed.career); parsed.career.tracks.push('windmill');
                    if (!parsed.career.unseen.includes('track:windmill')) parsed.career.unseen.push('track:windmill');
                    if (!parsed.career.pending.includes('track:windmill')) parsed.career.pending.push('track:windmill');
                }
                if (parsed.career.completed.includes('windmill') && !parsed.career.tracks.includes('town')) {
                    parsed.career = cloneCareer(parsed.career); parsed.career.tracks.push('town');
                    if (!parsed.career.unseen.includes('track:town')) parsed.career.unseen.push('track:town');
                    if (!parsed.career.pending.includes('track:town')) parsed.career.pending.push('track:town');
                }
                if(parsed.career.completed.includes('town')&&!parsed.career.tracks.includes('oasis')){
                    parsed.career=cloneCareer(parsed.career);parsed.career.tracks.push('oasis');
                    if(!parsed.career.unseen.includes('track:oasis'))parsed.career.unseen.push('track:oasis');
                    if(!parsed.career.pending.includes('track:oasis'))parsed.career.pending.push('track:oasis');
                }
                if(parsed.career.completed.includes('oasis')&&!parsed.career.tracks.includes('snow')){
                    parsed.career=cloneCareer(parsed.career);parsed.career.tracks.push('snow');
                    if(!parsed.career.unseen.includes('track:snow'))parsed.career.unseen.push('track:snow');
                    if(!parsed.career.pending.includes('track:snow'))parsed.career.pending.push('track:snow');
                }
                if(parsed.career.completed.includes('snow')&&!parsed.career.tracks.includes('twilight')){
                    parsed.career=cloneCareer(parsed.career);parsed.career.tracks.push('twilight');
                    if(!parsed.career.unseen.includes('track:twilight'))parsed.career.unseen.push('track:twilight');
                    if(!parsed.career.pending.includes('track:twilight'))parsed.career.pending.push('track:twilight');
                }
                if (!validSave(parsed)) return false;
                this.save = parsed;
            } else {
                const legacyBest = Number(this.storage.getItem(legacyBestKey));
                const freshLibrary = defaultLibrary(), freshEquipment = defaultEquipment();
                freshLibrary.owned.rifle = 0; freshLibrary.unlocked.rifle = true; freshLibrary.selected.weapon = null;
                freshEquipment.weapon = { owned: 0, equipped: 0 };
                this.save = {
                    ownedCars: [starterVehicle],
                    courseRecords: freshCourseRecords(),
                    achievements: [],
                    career: newCareer(),
                    library: freshLibrary,
                    equipment: freshEquipment,
                    weaponFamily: 'rifle', weapons: defaultWeapons({ owned: 0, equipped: 0 }),
                    balance: 0, tireLevel: 0, harborChallengeClaimed: false, lastReward: null,
                    windmillTrophies: 0, windmillChallengeClaimed: false,
                    townTrophies:0, townChallengeClaimed:false, oasisTrophies:0, oasisChallengeClaimed:false, snowTrophies:0, snowChallengeClaimed:false, twilightTrophies:0, twilightChallengeClaimed:false,
                    ownsJifeng: false, ownsLeiting: false, ownsGale: false, mountainBestTime: 0, mountainTrophies: 0, mountainChallengeClaimed: false, selectedCar: starterVehicle,
                    quarryBestTime: 0, quarryChallengeClaimed: false, harborTrophies: 0, quarryTrophies: 0,
                    bestTime: Number.isFinite(legacyBest) && legacyBest > 0 ? legacyBest : 0,
                };
            }
            return true;
        } catch {
            return false;
        }
    }

    private commit(next: Save): boolean {
        if (!validSave(next)) return false;
        try {
            const data = JSON.stringify(next);
            // Balance, receipt and installed part belong to the same saved transaction.
            this.storage.setItem(progressKey, data);
            if (this.storage.getItem(progressKey) !== data) return false;
            this.save = next;
            return true;
        } catch {
            return false;
        }
    }
}
