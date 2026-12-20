import { renderEmail } from "../../lib/mail-service/render-email";
import { emailPreviews } from "./templates";

const resizePreviewScript = `
    const frame = document.querySelector("iframe");
    let observer;
    function resizePreview() {
        const doc = frame.contentDocument;
        if (!doc?.body) return;
        frame.style.height = "0px";
        frame.style.height = doc.documentElement.scrollHeight + "px";
    }
    frame.addEventListener("load", () => {
        observer?.disconnect();
        const doc = frame.contentDocument;
        if (!doc?.body) return;
        observer = new ResizeObserver(resizePreview);
        observer.observe(doc.body);
        resizePreview();
    });
    window.addEventListener("resize", resizePreview);
`;

export async function GET(request: Request) {
    if (process.env.NODE_ENV !== "development") {
        return new Response("Not found", { status: 404 });
    }

    const params = new URL(request.url).searchParams;
    const template = params.get("template") ?? "sign-in";
    if (!Object.hasOwn(emailPreviews, template)) {
        return new Response("Not found", { status: 404 });
    }

    const html = await renderEmail(emailPreviews[template].element);
    const page = await renderEmail(
        <html lang="en">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <title>Email preview</title>
            </head>
            <body style={{ fontFamily: "sans-serif", margin: 0 }}>
                <header style={{ padding: "24px" }}>
                    <h1>Email preview</h1>
                    <p>Sample data only. No email is sent.</p>
                    <form method="get" style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                        <label>
                            Template{" "}
                            <select name="template" defaultValue={template}>
                                {Object.entries(emailPreviews).map(([key, preview]) => (
                                    <option key={key} value={key}>
                                        {preview.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <button type="submit">Preview</button>
                    </form>
                </header>
                <iframe
                    title="Email preview"
                    sandbox="allow-same-origin"
                    srcDoc={html}
                    style={{
                        display: "block",
                        width: "100%",
                        height: "75vh",
                        border: 0,
                        outline: "1px solid #aaa",
                    }}
                />
                <script dangerouslySetInnerHTML={{ __html: resizePreviewScript }} />
            </body>
        </html>,
    );

    return new Response(page, {
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}
