import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("../../lib/organization-settings-helpers", () => ({
    getOrganizationSettings: vi.fn().mockResolvedValue(null),
}));

describe("development email preview", () => {
    it("renders every template with sample data", async () => {
        vi.stubEnv("NODE_ENV", "development");
        const samples = {
            "sign-in": "member@example.com",
            "event-cancelled": "Community gathering",
            "open-event-spot": "Community gathering",
            "membership-application": "Example member",
            "membership-expires": "Your membership expires",
            "member-contact": "A message from another member",
            notification: "An update for you.",
            "order-confirmation": "Event ticket",
            "payment-confirmation": "Payment has been confirmed",
            "task-update": "Prepare the venue",
            sendout: "This is an example sendout.",
        };
        for (const [template, sample] of Object.entries(samples)) {
            const response = await GET(
                new Request(`http://localhost/dev/email-preview?template=${template}`),
            );
            expect(response.status, template).toBe(200);
            expect(response.headers.get("cache-control")).toBe("no-store");
            const document = new globalThis.DOMParser().parseFromString(
                await response.text(),
                "text/html",
            );
            const frame = document.querySelector("iframe");
            expect(frame?.getAttribute("sandbox")).toBe("allow-same-origin");
            expect(frame?.getAttribute("srcdoc"), template).toContain(sample);
            expect(frame?.style.width).toBe("100%");
            expect(frame?.style.maxWidth).toBe("");
            expect(document.querySelector('select[name="width"]')).toBeNull();
        }
        vi.unstubAllEnvs();
    });

    it("rejects unknown templates", async () => {
        vi.stubEnv("NODE_ENV", "development");
        for (const query of ["template=unknown", "template=__proto__"]) {
            const response = await GET(new Request(`http://localhost/dev/email-preview?${query}`));
            expect(response.status).toBe(404);
        }
        vi.unstubAllEnvs();
    });

    it("is unavailable outside development", async () => {
        for (const environment of ["production", "test"]) {
            vi.stubEnv("NODE_ENV", environment);
            const response = await GET(new Request("http://localhost/dev/email-preview"));
            expect(response.status).toBe(404);
        }
        vi.unstubAllEnvs();
    });
});
