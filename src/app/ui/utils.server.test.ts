import { describe, expect, it, vi } from "vitest";
import { formatUtcDateToTimezone } from "./utils";

// Server code importing a "use client" module gets stubs, which broke the order receipt with
// "Invalid time zone specified". This mock mimics those stubs: any export touched throws.
vi.mock("../context/LocalizationContext", () => {
    const stub = () => {
        throw new Error("Attempted to call localTimeZone() from the server");
    };
    return {
        default: stub,
        localTimeZone: stub,
        dateDisplayFormat: stub,
        dateOnlyDisplayFormat: stub,
        utcDateToTzDate: stub,
    };
});

describe("ui/utils on the server", () => {
    it("formats dates without touching the client-only localization module", () => {
        expect(formatUtcDateToTimezone(new Date("2026-10-01T18:00:00Z"))).toMatch(
            /^2026\/10\/01 \d{2}:\d{2}$/,
        );
    });
});
