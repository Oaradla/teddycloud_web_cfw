import { describe, expect, it } from "vitest";

import { batteryWarning, durationText } from "./cfwBattery";

describe("the battery of a box", () => {
    it("warns of a run much shorter than the longest, before an early warning of the box", () => {
        expect(batteryWarning({ health: 55, early: 30 })).toEqual({ kind: "worn", percent: 55 });
        expect(batteryWarning({ health: 90, early: 30 })).toEqual({ kind: "early", percent: 30 });
    });
    it("does not warn of a good battery, one measured once, or without the values", () => {
        expect(batteryWarning({ health: 70, early: 0 })).toBeUndefined();
        expect(batteryWarning({ health: 0, early: 0 })).toBeUndefined();
        expect(batteryWarning({})).toBeUndefined();
    });
    it("writes hours and minutes", () => {
        expect(durationText(569)).toBe("9 h 29 min");
        expect(durationText(42)).toBe("42 min");
    });
});
