import { describe, expect, it } from "vitest";
import { shortUserAgent } from "./authFormat";

describe("shortUserAgent", () => {
    it("names browser and system", () => {
        expect(
            shortUserAgent(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            ),
        ).toBe("Chrome · Windows");
    });

    it("names other programs without version and comment, with spaces", () => {
        expect(
            shortUserAgent("Media Player/2.7.0 (https://example.org) aiohttp/3.13 Python/3.14"),
        ).toBe("Media Player");
        expect(shortUserAgent("Media Player (https://example.org/app)")).toBe("Media Player");
        expect(shortUserAgent("curl/8.5.0")).toBe("curl");
        expect(shortUserAgent("MyTool")).toBe("MyTool");
    });

    it("copes with odd ones", () => {
        expect(shortUserAgent("(odd) one")).toBe("(odd)");
        expect(shortUserAgent("")).toBe("");
    });
});
