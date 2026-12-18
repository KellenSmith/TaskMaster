import { encode } from "@auth/core/jwt";
import type { BrowserContext } from "@playwright/test";
import { prisma } from "../../../src/prisma/prisma-client";

export async function signInAs(context: BrowserContext, userId: string) {
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new Error("AUTH_SECRET is required to create an E2E session.");

    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: { user_membership: true },
    });
    const cookieName = "authjs.session-token";
    const token = await encode({
        secret,
        salt: cookieName,
        token: {
            sub: user.id,
            id: user.id,
            email: user.email,
            status: user.status,
            role: user.role,
            user_membership: user.user_membership,
        },
    });
    await context.clearCookies();
    await context.addCookies([
        {
            name: cookieName,
            value: token,
            url: "http://localhost:3001",
            httpOnly: true,
            sameSite: "Lax",
        },
    ]);
    await Promise.all(
        context
            .pages()
            .filter((page) => page.url().startsWith("http://localhost:3001/"))
            .map((page) => page.reload()),
    );
}
