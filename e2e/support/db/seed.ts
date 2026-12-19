import { randomUUID } from "node:crypto";
import { prisma } from "../../../src/prisma/prisma-client";
import type { Prisma } from "../../../src/prisma/generated/client";

export function createMember(overrides: Partial<Prisma.UserUncheckedCreateInput> = {}) {
    const id = randomUUID();
    return prisma.user.create({
        data: { email: `${id}@example.com`, nickname: `member-${id}`, ...overrides },
    });
}

export function createMembership(overrides: Partial<Prisma.ProductCreateInput> = {}) {
    return prisma.product.create({
        data: {
            name: `Membership ${randomUUID()}`,
            price: 0,
            ...overrides,
            membership: overrides.membership ?? { create: { duration: 365 } },
        },
        include: { membership: true },
    });
}

export function assignMembership(userId: string, membershipId: string, expiresAt: Date) {
    return prisma.userMembership.upsert({
        where: { user_id: userId },
        create: { user_id: userId, membership_id: membershipId, expires_at: expiresAt },
        update: { membership_id: membershipId, expires_at: expiresAt },
    });
}

export function createLocation(overrides: Partial<Prisma.LocationCreateInput> = {}) {
    return prisma.location.create({
        data: {
            name: `Location ${randomUUID()}`,
            address: "Test address",
            capacity: 50,
            ...overrides,
        },
    });
}

export function createSkillBadge(overrides: Partial<Prisma.SkillBadgeCreateInput> = {}) {
    return prisma.skillBadge.create({
        data: { name: `Badge ${randomUUID()}`, ...overrides },
    });
}

export function createEvent(overrides: Partial<Prisma.EventUncheckedCreateInput> = {}) {
    const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return prisma.event.create({
        data: {
            title: `Event ${randomUUID()}`,
            start_time: start,
            end_time: new Date(start.getTime() + 60 * 60 * 1000),
            max_participants: 4,
            ...overrides,
        },
    });
}

export function createTask(overrides: Partial<Prisma.TaskUncheckedCreateInput> = {}) {
    return prisma.task.create({
        data: {
            name: `Task ${randomUUID()}`,
            end_time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            ...overrides,
        },
    });
}

export function createTicket(eventId: string, overrides: Partial<Prisma.ProductCreateInput> = {}) {
    return prisma.product.create({
        data: {
            name: `Ticket ${randomUUID()}`,
            price: 100,
            ...overrides,
            ticket: { create: { event: { connect: { id: eventId } } } },
        },
        include: { ticket: true },
    });
}

export function reserveEvent(userId: string, eventId: string) {
    return prisma.eventReserve.create({ data: { user_id: userId, event_id: eventId } });
}

export async function deleteEventsHostedBy(hostId: string) {
    const events = await prisma.event.findMany({
        where: { host_id: hostId },
        include: { tickets: true },
    });
    for (const event of events) {
        await prisma.eventParticipant.deleteMany({ where: { ticket: { event_id: event.id } } });
        await prisma.event.delete({ where: { id: event.id } });
        await prisma.product.deleteMany({
            where: { id: { in: event.tickets.map((ticket) => ticket.product_id) } },
        });
    }
}
