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

/** percent to draw in the battery symbol. On the charger the box measures the charger, so only what the socket
 *  tells counts there; undefined: unknown */
export const batteryLevel = (battery: {
    station?: boolean;
    percent?: number;
    charging?: string;
    chargePercent?: number;
}): number | undefined => {
    if (battery.station) {
        if (battery.charging === "full") return 100;
        return battery.charging ? battery.chargePercent : undefined;
    }
    return battery.percent;
};

/** green, yellow, orange, red; the warnings of the box itself win over its percentage */
export const batteryColor = (percent: number, low?: boolean, critical?: boolean): string => {
    if (critical || percent <= 10) return "#f5222d";
    if (low || percent <= 25) return "#fa8c16";
    if (percent <= 50) return "#fadb14";
    return "#52c41a";
};
