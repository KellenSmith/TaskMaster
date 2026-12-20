"use client";

import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import "dayjs/locale/en-gb";
import updateLocale from "dayjs/plugin/updateLocale";
import { ReactNode, FC } from "react";
import { localTimeZone } from "../lib/localization/date-constants";

// Defined in a plain module so server code (mail templates, schemas) can use them too
export {
    dateDisplayFormat,
    dateOnlyDisplayFormat,
    localTimeZone,
} from "../lib/localization/date-constants";

const locale = "en-gb";

dayjs.extend(isoWeek);
dayjs.extend(updateLocale);
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale(locale);

dayjs.updateLocale(locale, {
    weekStart: 1,
    weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
});

export const utcDateToTzDate = (value: unknown) => {
    if (!value) return null;

    const utcDate = dayjs.utc(value as string | number | Date | Dayjs);
    if (!utcDate.isValid()) return null;

    return utcDate.tz(localTimeZone);
};

interface LocalizationContextProviderProps {
    children: ReactNode;
}

const LocalizationContextProvider: FC<LocalizationContextProviderProps> = ({ children }) => {
    return (
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={locale}>
            {children}
        </LocalizationProvider>
    );
};

export default LocalizationContextProvider;
