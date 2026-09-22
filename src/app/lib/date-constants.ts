/**
 * Date display settings shared by client and server code.
 *
 * Deliberately not a "use client" module: anything exported from one becomes a
 * client-reference stub when imported into a server action, and passing such a
 * stub to dayjs.tz() throws "Invalid time zone specified" (this broke the order
 * receipt email). Import these from here, never from LocalizationContext, in
 * code that can run on the server.
 */
export const dateDisplayFormat = "YYYY/MM/DD HH:mm";
export const dateOnlyDisplayFormat = "YYYY/MM/DD";
export const localTimeZone = process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm";
