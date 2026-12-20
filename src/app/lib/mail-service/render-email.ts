import type { ReactElement } from "react";

export async function renderEmail(element: ReactElement): Promise<string> {
    const { renderToReadableStream } = await import("react-dom/server.edge");
    const stream = await renderToReadableStream(element);
    await stream.allReady;
    return new Response(stream).text();
}
