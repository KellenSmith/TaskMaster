import { describe, expect, it, vi } from "vitest";
import OpenEventSpotTemplate from "./mail-templates/OpenEventSpotTemplate";
import OrderConfirmationTemplate, {
    getOrderTicketParticipants,
} from "./mail-templates/OrderConfirmationTemplate";
import SignInEmailTemplate from "./mail-templates/SignInEmailTemplate";
import MailTemplate from "./mail-templates/MailTemplate";
import MailQrCode from "./mail-templates/MailQrCode";
import VolunteerTicketTemplate from "./mail-templates/VolunteerTicketTemplate";
import MailTicket from "./mail-templates/MailTicket";
import { Img, Heading } from "@react-email/components";

// vi.mock is hoisted; if the factory runs before this mock is initialized it throws.
// We import MailTemplate at the top, which immediately pulls in getOrganizationSettings,
// so we must create the mock during the hoisting phase which happens before imports.
const getOrganizationSettingsMock = vi.hoisted(() => vi.fn());

vi.mock("../organization-settings-helpers", () => ({
    getOrganizationSettings: getOrganizationSettingsMock,
}));

// We traverse the raw React element tree here because these templates are not rendered
// into a DOM in these tests; Testing Library selectors like getByText require a DOM.
// This helper lets us locate elements (e.g., Img/Heading) directly in the element tree.
const findNode = (node: any, predicate: (value: any) => boolean): any => {
    if (!node) return undefined;
    if (Array.isArray(node)) {
        for (const child of node) {
            const result = findNode(child, predicate);
            if (result) return result;
        }
        return undefined;
    }
    if (predicate(node)) return node;
    const children = node.props?.children;
    if (!children) return undefined;
    if (Array.isArray(children)) {
        for (const child of children) {
            const result = findNode(child, predicate);
            if (result) return result;
        }
    } else {
        return findNode(children, predicate);
    }
    return undefined;
};

describe("mail templates", () => {
    it("throws when OpenEventSpotTemplate receives no event", () => {
        expect(() => OpenEventSpotTemplate({ event: undefined as any })).toThrow("Event not found");
    });

    it("renders OpenEventSpotTemplate with event data", () => {
        const element = OpenEventSpotTemplate({
            event: { id: "event-1", title: "Open Event" } as any,
        });

        expect(element).toBeTruthy();
    });

    it("renders OrderConfirmationTemplate with and without descriptions", () => {
        const element = OrderConfirmationTemplate({
            order: {
                id: "order-1",
                total_amount: 2500,
                order_items: [
                    {
                        quantity: 2,
                        price: 500,
                        product: { name: "Widget", description: "A great widget" },
                    },
                    {
                        quantity: 1,
                        price: 1000,
                        product: { name: "Gadget", description: null },
                    },
                ],
            } as any,
        });

        expect(element).toBeTruthy();
        expect(findNode(element, (node) => node.type === MailQrCode)).toBeUndefined();
    });

    describe("OrderConfirmationTemplate tickets", () => {
        const ticketOrder = {
            id: "order-2",
            total_amount: 1000,
            user: { email: "buyer@example.com" },
            order_items: [
                {
                    order_id: "order-2",
                    product_id: "ticket-product",
                    quantity: 1,
                    price: 1000,
                    vat_amount: 60,
                    product: {
                        name: "Standard ticket",
                        description: null,
                        ticket: {
                            event: {
                                id: "event-1",
                                title: "Spring Ball",
                                start_time: new Date("2026-10-01T18:00:00Z"),
                                end_time: new Date("2026-10-01T23:00:00Z"),
                                location: null,
                            },
                            event_participants: [{ id: "participant-1" }],
                        },
                    },
                },
            ],
        };

        it("lists the buyer's participant for each ticket product only", () => {
            expect(
                getOrderTicketParticipants({
                    ...ticketOrder,
                    order_items: [
                        ...ticketOrder.order_items,
                        {
                            order_id: "order-2",
                            product_id: "merch",
                            quantity: 1,
                            price: 0,
                            vat_amount: 0,
                            product: { name: "Sticker", description: null, ticket: null },
                        },
                    ],
                }),
            ).toEqual([
                { id: "participant-1", event: ticketOrder.order_items[0].product.ticket.event },
            ]);
        });

        it("renders a ticket with QR code per ticket", () => {
            const element = OrderConfirmationTemplate({ order: ticketOrder });

            const ticketNode = findNode(element, (node) => node.type === MailTicket);
            expect(ticketNode.props).toMatchObject({
                eventParticipantId: "participant-1",
                event: ticketOrder.order_items[0].product.ticket.event,
                showQrCode: true,
            });
        });

        it("passes showTicketQrCodes through to the ticket", () => {
            const element = OrderConfirmationTemplate({
                order: ticketOrder,
                showTicketQrCodes: false,
            });

            const ticketNode = findNode(element, (node) => node.type === MailTicket);
            expect(ticketNode.props.showQrCode).toBe(false);
        });
    });

    describe("MailTicket", () => {
        const event = {
            title: "Spring Ball",
            start_time: new Date("2030-06-01T18:00:00Z"),
            end_time: new Date("2030-06-01T23:00:00Z"),
            location: { name: "Town Hall" },
        };
        const ticketLink = (element: any) =>
            findNode(
                element,
                (node) =>
                    typeof node.props?.href === "string" &&
                    node.props.href.includes("eventParticipantId=participant-1"),
            );

        it("embeds the QR code attachment and links to the ticket page", () => {
            const element = MailTicket({ eventParticipantId: "participant-1", event });

            const qrNode = findNode(element, (node) => node.type === MailQrCode);
            expect(qrNode.props.cid).toBe("ticket-qr-participant-1");
            expect(ticketLink(element)).toBeTruthy();
            expect(findNode(element, (node) => node.props?.children === "Town Hall")).toBeTruthy();
        });

        it("omits the QR code but keeps the link when showQrCode is false", () => {
            const element = MailTicket({
                eventParticipantId: "participant-1",
                event,
                showQrCode: false,
            });

            expect(findNode(element, (node) => node.type === MailQrCode)).toBeUndefined();
            expect(ticketLink(element)).toBeTruthy();
        });
    });

    describe("VolunteerTicketTemplate", () => {
        const event = {
            title: "Spring Ball",
            start_time: new Date("2030-06-01T18:00:00Z"),
            end_time: new Date("2030-06-01T23:00:00Z"),
            location: null,
        };
        const task = {
            id: "task-1",
            name: "Bar shift",
            start_time: null,
            end_time: new Date("2030-06-01T21:00:00Z"),
            description: null,
            tags: [],
        };

        it("embeds the ticket QR code and links to the task", () => {
            const element = VolunteerTicketTemplate({
                eventParticipantId: "participant-1",
                event,
                task,
            });

            const ticketNode = findNode(element, (node) => node.type === MailTicket);
            expect(ticketNode.props).toMatchObject({
                eventParticipantId: "participant-1",
                event,
                showQrCode: true,
            });
            expect(findNode(element, (node) => node.props?.children === "Bar shift")).toBeTruthy();
            expect(
                findNode(
                    element,
                    (node) =>
                        typeof node.props?.href === "string" &&
                        node.props.href.includes("task_id=task-1"),
                ),
            ).toBeTruthy();
        });

        it("omits the QR code when showTicketQrCode is false", () => {
            const element = VolunteerTicketTemplate({
                eventParticipantId: "participant-1",
                event,
                task,
                showTicketQrCode: false,
            });

            const ticketNode = findNode(element, (node) => node.type === MailTicket);
            expect(ticketNode.props.showQrCode).toBe(false);
        });
    });

    it("renders SignInEmailTemplate with email and link", () => {
        const element = SignInEmailTemplate({
            email: "user@example.com",
            url: "https://example.com/signin",
        });

        expect(element).toBeTruthy();
    });

    it("renders the one-time code in SignInEmailTemplate when provided", () => {
        const element = SignInEmailTemplate({
            email: "user@example.com",
            url: "https://example.com/signin",
            code: "ABCD-EFGH",
        });

        expect(findNode(element, (node) => node === "ABCD-EFGH")).toBeTruthy();
    });

    it("omits the code section from SignInEmailTemplate when no code was issued", () => {
        const element = SignInEmailTemplate({
            email: "user@example.com",
            url: "https://example.com/signin",
            code: null,
        });

        expect(
            findNode(
                element,
                (node) => typeof node === "string" && node.includes("Enter this code"),
            ),
        ).toBeUndefined();
    });

    it("no longer renders a QR code image in SignInEmailTemplate", () => {
        const element = SignInEmailTemplate({
            email: "user@example.com",
            url: "https://example.com/signin",
            code: "ABCD-EFGH",
        });

        expect(findNode(element, (node) => node?.type === Img)).toBeUndefined();
    });

    it("renders MailQrCode as an image referencing the attachment cid", () => {
        const element = MailQrCode({ cid: "ticket-qr", alt: "Ticket" });

        const imgNode = findNode(element, (node) => node.type === Img);
        expect(imgNode).toBeTruthy();
        expect(imgNode.props.src).toBe("cid:ticket-qr");
        expect(imgNode.props.alt).toBe("Ticket");
    });

    it("renders logo image when organizationSettings.logo_url is present", async () => {
        getOrganizationSettingsMock.mockResolvedValueOnce({
            logo_url: "https://example.com/logo.png",
        });

        const element = await MailTemplate({
            children: "content",
        });

        const imgNode = findNode(element, (node) => node.type === Img);
        expect(imgNode).toBeTruthy();
        expect(imgNode.props.src).toBe("https://example.com/logo.png");
    });

    it("renders heading when no logo_url is present", async () => {
        getOrganizationSettingsMock.mockResolvedValueOnce(null);

        const element = await MailTemplate({
            children: "content",
        });

        const headingNode = findNode(element, (node) => node.type === Heading);
        expect(headingNode).toBeTruthy();
    });
});
