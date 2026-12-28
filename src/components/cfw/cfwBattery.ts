export const durationText = (min: number) =>
    min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`;

/** a full run this much shorter than the longest one (percent of it) speaks for a worn battery */
const WORN_BELOW = 70;

/** worn: the last full run in percent of the longest; early: percent the last discharge was shorter than
 *  expected. Servers without the battery test report neither */
export const batteryWarning = (battery: {
    health?: number;
    early?: number;
}): { kind: "worn" | "early"; percent: number } | undefined => {
    if (battery.health && battery.health < WORN_BELOW)
        return { kind: "worn", percent: battery.health };
    if (battery.early) return { kind: "early", percent: battery.early };
    return undefined;
};
