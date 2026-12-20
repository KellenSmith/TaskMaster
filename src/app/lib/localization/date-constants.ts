// Not "use client", so server code gets real values: a client-reference stub passed to
// dayjs.tz() throws "Invalid time zone specified". Never import these from LocalizationContext.
export const dateDisplayFormat = "YYYY/MM/DD HH:mm";
export const dateOnlyDisplayFormat = "YYYY/MM/DD";
export const localTimeZone = process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Stockholm";
