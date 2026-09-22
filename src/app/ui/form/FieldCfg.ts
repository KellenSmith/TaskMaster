import GlobalConstants from "../../GlobalConstants";
import { isUserQualifiedForTask as isUserQualifiedForTask } from "../utils";
import {
    eventFieldLabels,
    infoPageFieldLabels,
    locationFieldLabels,
    loginOtpFieldLabels,
    orderFieldLabels,
    organizationSettingsFieldLabels,
    productFieldLabels,
    sendoutFieldLabels,
    skillBadgeFieldLabels,
    taskFieldLabels,
    textContentFieldLabels,
    ticketFieldLabels,
    userFieldLabels,
} from "./LanguageTranslations";
import { CustomOptionProps } from "./AutocompleteWrapper";
import { Language, TaskStatus, TicketType, UserRole } from "../../../prisma/generated/enums";
import { Prisma } from "../../../prisma/generated/browser";

export const FieldLabels = {
    [GlobalConstants.ID]: {
        [Language.english]: "Id",
        [Language.swedish]: "Id",
    },
    ...organizationSettingsFieldLabels,
    ...infoPageFieldLabels,
    ...textContentFieldLabels,
    ...userFieldLabels,
    ...eventFieldLabels,
    ...locationFieldLabels,
    ...taskFieldLabels,
    ...sendoutFieldLabels,
    ...productFieldLabels,
    ...ticketFieldLabels,
    ...skillBadgeFieldLabels,
    ...orderFieldLabels,
    ...loginOtpFieldLabels,
};

export const explanatoryTexts = {
    [GlobalConstants.EVENT_MANAGER_EMAIL]: {
        [Language.english]:
            "If given, events must be submitted for approval before publishing to the calendar. This email will receive a notification.",
        [Language.swedish]:
            "Om den anges måste evenemang skickas in för godkännande innan de publiceras i kalendern. Denna e-postadress kommer att få en notis.",
    },
    [GlobalConstants.DEFAULT_TASK_SHIFT_LENGTH]: {
        [Language.english]:
            "The default length of task shifts when added from a task board belonging to an event",
        [Language.swedish]:
            "Standardlängden för arbetsuppgifter när de läggs till från en att-göralista som tillhör ett evenemang",
    },
    [GlobalConstants.TICKET_SHORTCUT_WINDOW_HOURS]: {
        [Language.english]:
            "A member's ticket is shown as a shortcut in the top bar from X hours before the event starts until they are checked in",
        [Language.swedish]:
            "En medlems biljett visas som en genväg i toppmenyn från X timmar innan evenemanget börjar tills medlemmen har checkats in",
    },
    [GlobalConstants.REMIND_MEMBERSHIP_EXPIRES_IN_DAYS]: {
        [Language.english]:
            "Members whose membership expires in X days will automatically be sent an email reminder",
        [Language.swedish]:
            "Medlemmar vars medlemskap går ut om X dagar kommer automatiskt att få en påminnelse via e-post",
    },
    [GlobalConstants.PURGE_MEMBERS_AFTER_DAYS_UNVALIDATED]: {
        [Language.english]:
            "Members whose membership has not been validated after X days will automatically be purged from the database",
        [Language.swedish]:
            "Medlemmar vars medlemskap inte har validerats efter X dagar kommer automatiskt att tas bort från databasen",
    },
    [GlobalConstants.MEMBER_APPLICATION_PROMPT]: {
        [Language.english]:
            "If given, this text will be displayed as a prompt for member applications and applications can not be submitted without a message. If this field is left empty, applications can be submitted without a message.",
        [Language.swedish]:
            "Om den anges kommer denna text att visas som en uppmaning för medlemsansökningar och ansökningar kan inte skickas utan ett meddelande. Om detta fält lämnas tomt kan ansökningar skickas utan ett meddelande.",
    },
    [GlobalConstants.PAYMENT_INSTRUCTIONS]: {
        [Language.english]:
            "This text will be displayed if Swedbank Pay is not configured to prompt the user to pay their order through other means determined by the organization. An admin can then manually confirm payment and mark the order as paid.",
        [Language.swedish]:
            "Denna text kommer att visas om Swedbank Pay inte är konfigurerat för att uppmana användaren att betala sin beställning på andra sätt som bestäms av organisationen. En admin kan sedan manuellt bekräfta betalningen och markera beställningen som betald.",
    },
    [GlobalConstants.NICKNAME]: {
        [Language.english]:
            "This nickname will be displayed to other members. No other personal data will be revealed.",
        [Language.swedish]:
            "Detta smeknamn som kommer att visas för andra medlemmar. Inga andra personuppgifter kommer att avslöjas.",
    },
};

export const RenderedFields = {
    // Org settings
    [GlobalConstants.ORGANIZATION_SETTINGS]: [
        GlobalConstants.PRIMARY_COLOR,
        GlobalConstants.EVENT_MANAGER_EMAIL,
        GlobalConstants.DEFAULT_TASK_SHIFT_LENGTH,
        GlobalConstants.TICKET_SHORTCUT_WINDOW_HOURS,
        GlobalConstants.REMIND_MEMBERSHIP_EXPIRES_IN_DAYS,
        GlobalConstants.PURGE_MEMBERS_AFTER_DAYS_UNVALIDATED,
        GlobalConstants.MEMBER_APPLICATION_PROMPT,
        GlobalConstants.LOGO_URL,
        GlobalConstants.PRIVACY_POLICY_SWEDISH_URL,
        GlobalConstants.PRIVACY_POLICY_ENGLISH_URL,
        GlobalConstants.TERMS_OF_PURCHASE_SWEDISH_URL,
        GlobalConstants.TERMS_OF_PURCHASE_ENGLISH_URL,
        GlobalConstants.TERMS_OF_MEMBERSHIP_SWEDISH_URL,
        GlobalConstants.TERMS_OF_MEMBERSHIP_ENGLISH_URL,
    ],
    [GlobalConstants.INFO_PAGE]: [GlobalConstants.TITLE, GlobalConstants.LOWEST_ALLOWED_USER_ROLE],
    // Profile
    [GlobalConstants.PROFILE]: [
        GlobalConstants.FIRST_NAME,
        GlobalConstants.SURNAME,
        GlobalConstants.NICKNAME,
        GlobalConstants.EMAIL,
        GlobalConstants.PRONOUN,
        GlobalConstants.PHONE,
        GlobalConstants.CONSENT_TO_NEWSLETTERS,
    ],
    // Login
    [GlobalConstants.LOGIN]: [GlobalConstants.EMAIL],
    [GlobalConstants.LOGIN_OTP]: [GlobalConstants.CODE],
    [GlobalConstants.ADD_MEMBERSHIP]: [GlobalConstants.MEMBERSHIP_ID, GlobalConstants.EXPIRES_AT],
    [GlobalConstants.BLACKLIST_ENTRY]: [GlobalConstants.EXPIRES_AT, GlobalConstants.REASON],
    [GlobalConstants.EVENT]: [
        GlobalConstants.TITLE,
        GlobalConstants.LOCATION_ID,
        GlobalConstants.START_TIME,
        GlobalConstants.END_TIME,
        GlobalConstants.MAX_PARTICIPANTS,
        GlobalConstants.DESCRIPTION,
        GlobalConstants.TAGS,
    ],
    [GlobalConstants.CLONE_EVENT]: [GlobalConstants.START_TIME],
    [GlobalConstants.LOCATION]: [
        GlobalConstants.NAME,
        GlobalConstants.CONTACT_PERSON,
        GlobalConstants.RENTAL_COST,
        GlobalConstants.ADDRESS,
        GlobalConstants.CAPACITY,
        GlobalConstants.ACCESSIBILITY_INFO,
        GlobalConstants.DESCRIPTION,
    ],
    [GlobalConstants.LOCATION_ID]: [GlobalConstants.LOCATION_ID],
    [GlobalConstants.TASK]: [
        GlobalConstants.NAME,
        GlobalConstants.STATUS,
        GlobalConstants.ASSIGNEE_ID,
        GlobalConstants.REVIEWER_ID,
        GlobalConstants.START_TIME,
        GlobalConstants.END_TIME,
        GlobalConstants.TAGS,
        GlobalConstants.SKILL_BADGES,
        GlobalConstants.DESCRIPTION,
    ],
    [GlobalConstants.SENDOUT]: [GlobalConstants.SUBJECT, GlobalConstants.CONTENT],
    [GlobalConstants.CONTACT_MEMBER]: [GlobalConstants.CONTENT],
    [GlobalConstants.PRODUCT]: [
        GlobalConstants.NAME,
        GlobalConstants.PRICE,
        GlobalConstants.VAT_PERCENTAGE,
        GlobalConstants.STOCK,
        GlobalConstants.DESCRIPTION,
        GlobalConstants.IMAGE_URL,
    ],
    [GlobalConstants.SKILL_BADGE]: [
        GlobalConstants.NAME,
        GlobalConstants.DESCRIPTION,
        GlobalConstants.IMAGE_URL,
    ],
    [GlobalConstants.TEXT_CONTENT]: [GlobalConstants.TEXT],
    [GlobalConstants.ORDER]: [GlobalConstants.STATUS],
    [GlobalConstants.PARTICIPANT_USERS]: [GlobalConstants.USER_ID, GlobalConstants.TICKET_ID],
    [GlobalConstants.RESERVE_USERS]: [GlobalConstants.USER_ID],
};
RenderedFields[GlobalConstants.TICKET] = [
    GlobalConstants.TICKET_TYPE,
    ...RenderedFields[GlobalConstants.PRODUCT].filter(
        (fieldId) => ![GlobalConstants.STOCK].includes(fieldId),
    ),
];
RenderedFields[GlobalConstants.MEMBERSHIP] = [
    ...RenderedFields[GlobalConstants.PRODUCT],
    GlobalConstants.DURATION,
];
// Apply
RenderedFields[GlobalConstants.APPLY] = [
    ...RenderedFields[GlobalConstants.PROFILE],
    GlobalConstants.CONSENT_GDPR,
    GlobalConstants.PRIVACY_POLICY,
];
// User
RenderedFields[GlobalConstants.USER] = [
    ...RenderedFields[GlobalConstants.PROFILE],
    GlobalConstants.ROLE,
    GlobalConstants.SKILL_BADGES,
];

export const RequiredFields = {
    // Org settings
    [GlobalConstants.ORGANIZATION_SETTINGS]: [
        GlobalConstants.REMIND_MEMBERSHIP_EXPIRES_IN_DAYS,
        GlobalConstants.PURGE_MEMBERS_AFTER_DAYS_UNVALIDATED,
    ],
    [GlobalConstants.INFO_PAGE]: [GlobalConstants.TITLE],
    [GlobalConstants.TEXT_CONTENT]: [GlobalConstants.TEXT],
    // Profile
    [GlobalConstants.PROFILE]: [
        GlobalConstants.FIRST_NAME,
        GlobalConstants.SURNAME,
        GlobalConstants.NICKNAME,
        GlobalConstants.EMAIL,
    ],
    [GlobalConstants.ADD_MEMBERSHIP]: [GlobalConstants.MEMBERSHIP_ID, GlobalConstants.EXPIRES_AT],
    [GlobalConstants.BLACKLIST_ENTRY]: [GlobalConstants.REASON],
    // Login
    [GlobalConstants.LOGIN]: [GlobalConstants.EMAIL],
    // Event
    [GlobalConstants.EVENT]: [
        GlobalConstants.TITLE,
        GlobalConstants.LOCATION_ID,
        GlobalConstants.START_TIME,
        GlobalConstants.END_TIME,
        GlobalConstants.MAX_PARTICIPANTS,
        GlobalConstants.FULL_TICKET_PRICE,
        GlobalConstants.DESCRIPTION,
    ],
    [GlobalConstants.LOCATION_ID]: [GlobalConstants.LOCATION_ID],
    [GlobalConstants.TASK]: [
        GlobalConstants.NAME,
        GlobalConstants.STATUS,
        GlobalConstants.REVIEWER,
    ],
    [GlobalConstants.SENDOUT]: [GlobalConstants.SUBJECT, GlobalConstants.CONTENT],
    [GlobalConstants.PRODUCT]: [
        GlobalConstants.NAME,
        GlobalConstants.PRICE,
        GlobalConstants.VAT_PERCENTAGE,
    ],
    [GlobalConstants.PARTICIPANT_USERS]: RenderedFields[GlobalConstants.PARTICIPANT_USERS],
    [GlobalConstants.RESERVE_USERS]: RenderedFields[GlobalConstants.RESERVE_USERS],
};
RequiredFields[GlobalConstants.TICKET] = [
    ...RequiredFields[GlobalConstants.PRODUCT],
    GlobalConstants.TICKET_TYPE,
];
// Apply
RequiredFields[GlobalConstants.APPLY] = [
    ...RequiredFields[GlobalConstants.PROFILE],
    GlobalConstants.CONSENT_GDPR,
    GlobalConstants.PRIVACY_POLICY,
];
// User
RequiredFields[GlobalConstants.USER] = [
    ...RequiredFields[GlobalConstants.PROFILE],
    GlobalConstants.ROLE,
];
RequiredFields[GlobalConstants.MEMBERSHIP] = [
    ...RequiredFields[GlobalConstants.PRODUCT],
    GlobalConstants.DURATION,
];

export const selectFieldOptions = {
    // User
    [GlobalConstants.ROLE]: Object.values(UserRole),
    [GlobalConstants.STATUS]: Object.values(TaskStatus),
    [GlobalConstants.TICKET_TYPE]: Object.values(TicketType),
    [GlobalConstants.LOWEST_ALLOWED_USER_ROLE]: Object.values(UserRole),
};

export const allowSelectMultiple = [GlobalConstants.TAGS, GlobalConstants.SKILL_BADGES];
export const allowAddNew = [GlobalConstants.TAGS];

export const datePickerFields = [
    GlobalConstants.CREATED_AT,
    GlobalConstants.UPDATED_AT,
    GlobalConstants.START_TIME,
    GlobalConstants.END_TIME,
    GlobalConstants.EXPIRES_AT,
];

export const richTextFields = [
    // Text content
    GlobalConstants.TEXT,
    // Event
    GlobalConstants.DESCRIPTION,
    // Sendout
    GlobalConstants.CONTENT,
    // Organization settings
    GlobalConstants.PAYMENT_INSTRUCTIONS,
];

export const checkboxFields = [
    GlobalConstants.CONSENT_TO_NEWSLETTERS,
    GlobalConstants.CONSENT_GDPR,
    GlobalConstants.PRIVACY_POLICY,
    GlobalConstants.TERMS_OF_MEMBERSHIP,
    GlobalConstants.PAYEE_REF,
];

export const priceFields = [
    GlobalConstants.PRICE,
    GlobalConstants.TOTAL_AMOUNT,
    GlobalConstants.VAT_AMOUNT,
    GlobalConstants.TOTAL_VAT_AMOUNT,
];

export const getUserSelectOptions = (
    users: Prisma.UserGetPayload<{
        select: { id: true; nickname: true; skill_badges: true };
    }>[],
    requiredTaskSkillBadges: Prisma.TaskSkillBadgeGetPayload<true>[] = [],
) => {
    const qualifiedMembers = users.filter((user) =>
        isUserQualifiedForTask(user, requiredTaskSkillBadges),
    );
    return qualifiedMembers.map((user) => ({
        id: user.id,
        label: user.nickname,
    }));
};

export const stringsToSelectOptions = (strings: string[]): CustomOptionProps[] => {
    return strings.map((str) => ({
        id: str,
        label: str,
    }));
};

export const multiLineTextFields = [
    GlobalConstants.MEMBER_APPLICATION_PROMPT,
    GlobalConstants.PAYMENT_INSTRUCTIONS,
    GlobalConstants.ACCESSIBILITY_INFO,
    GlobalConstants.REASON,
];

export const loginOtpFields = [GlobalConstants.CODE];

export const fileUploadFields = [
    GlobalConstants.LOGO_URL,
    GlobalConstants.IMAGE_URL,
    GlobalConstants.PRIVACY_POLICY_ENGLISH_URL,
    GlobalConstants.PRIVACY_POLICY_SWEDISH_URL,
    GlobalConstants.TERMS_OF_PURCHASE_ENGLISH_URL,
    GlobalConstants.TERMS_OF_PURCHASE_SWEDISH_URL,
    GlobalConstants.TERMS_OF_MEMBERSHIP_ENGLISH_URL,
    GlobalConstants.TERMS_OF_MEMBERSHIP_SWEDISH_URL,
];
