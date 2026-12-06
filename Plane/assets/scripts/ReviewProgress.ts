export const reviewProgressKey = 'tide-dock.review.v1';
export const reviewAfterSeconds = 300;

export interface ReviewProgress {
    seconds: number;
    requested: boolean;
}

export function readReviewProgress(saved: string | null): ReviewProgress {
    try {
        const value = JSON.parse(saved ?? 'null') as Partial<ReviewProgress> | null;
        if (value && Number.isFinite(value.seconds) && value.seconds! >= 0) {
            return { seconds: value.seconds!, requested: value.requested === true };
        }
    } catch {
        // A missing or damaged clock starts a fresh playtime counter.
    }
    return { seconds: 0, requested: false };
}
