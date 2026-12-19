import { spawnSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

export async function readPrintedPdf(page: Page, print: () => Promise<void>) {
    await page.evaluate(() => {
        const createObjectURL = URL.createObjectURL;
        const blobs = new Map<string, Blob>();
        Object.assign(window, { e2ePrintedBlobs: blobs });
        URL.createObjectURL = (object) => {
            const url = createObjectURL.call(URL, object);
            if (object instanceof Blob && object.type === "application/pdf") {
                blobs.set(url, object);
                URL.createObjectURL = createObjectURL;
            }
            return url;
        };
        const open = window.open;
        window.open = (...args) => {
            if (typeof args[0] === "string")
                document.documentElement.setAttribute("data-e2e-print-url", args[0]);
            window.open = open;
            return open.apply(window, args);
        };
        document.documentElement.removeAttribute("data-e2e-print-url");
    });
    const [printout] = await Promise.all([page.context().waitForEvent("page"), print()]);
    try {
        const url = await page.locator("html").getAttribute("data-e2e-print-url");
        if (!url?.startsWith("blob:")) throw new Error("Printout did not open a blob URL.");
        const bytes = await page.evaluate(async (url) => {
            const blobs = (window as Window & { e2ePrintedBlobs?: Map<string, Blob> })
                .e2ePrintedBlobs;
            const blob = blobs?.get(url);
            if (!blob) throw new Error("The opened URL was not generated from a PDF blob.");
            return Array.from(new Uint8Array(await blob.arrayBuffer()));
        }, url);
        expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
        const result = spawnSync("pdftotext", ["-layout", "-", "-"], {
            input: Buffer.from(bytes),
            encoding: "utf8",
        });
        if (result.error) throw result.error;
        if (result.status !== 0) throw new Error(`pdftotext failed: ${result.stderr}`);
        return result.stdout;
    } finally {
        await printout.close();
    }
}
