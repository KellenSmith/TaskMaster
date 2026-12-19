import { describe, expect, it } from "vitest";
import { generateUserCode } from "./device-pairing-helpers";

describe("device-pairing-helpers", () => {
    describe("generateUserCode", () => {
        it("generates an 8-character code split into two groups of 4 with an unambiguous alphabet", () => {
            const code = generateUserCode();
            expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(code).not.toMatch(/[0O1IL]/);
        });

        it("generates different codes across calls", () => {
            const codes = new Set(Array.from({ length: 20 }, () => generateUserCode()));
            expect(codes.size).toBeGreaterThan(1);
        });
    });
});
