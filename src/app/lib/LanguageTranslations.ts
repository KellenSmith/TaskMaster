import { Language } from "../../prisma/generated/enums";

const LanguageTranslations = {
    unauthorized: {
        [Language.english]: "Unauthorized",
        [Language.swedish]: "Obehörig",
    },
    eventParticipantNotFound: {
        [Language.english]: "Event participant not found",
        [Language.swedish]: "Evenemangsdeltagare hittades inte",
    },
    alreadyCheckedIn: {
        [Language.english]: "Already checked in at",
        [Language.swedish]: "Redan checkat in vid",
    },
    motivationRequired: {
        [Language.english]: "Motivation required.",
        [Language.swedish]: "Motivation obligatorisk.",
    },
    termsRequired: {
        [Language.english]: "Please confirm that you have read the terms before submitting",
        [Language.swedish]: "Bekräfta att du har läst villkoren innan du skickar in",
    },
    nicknameAlreadyExists: {
        [Language.english]: "A user with this nickname already exists.",
        [Language.swedish]: "En användare med detta smeknamn finns redan.",
    },
    failedLogin: {
        [Language.swedish]:
            "Kund inte logga in. Om du inte redan är medlem kan du ansöka om medlemskap.",
        [Language.english]:
            "Failed to log in. If you are not already a member, you can apply for membership.",
    },
    loginOtpRejected: {
        [Language.swedish]:
            "Koden fungerade inte. Kontrollera den och försök igen, eller skicka ett nytt mejl.",
        [Language.english]: "That code didn't work. Check it and try again, or send a new email.",
    },
    swedbankPayNotConfigured: {
        [Language.english]: "Swedbank Pay is not configured. Products and orders can only be free.",
        [Language.swedish]:
            "Swedbank Pay är inte konfigurerad. Produkter och beställningar kan endast vara gratis.",
    },
    onlyPendingOrders: {
        [Language.english]: "Only pending orders can be paid for",
        [Language.swedish]: "Endast avvaktande beställningar kan betalas",
    },
    noPaymentInitiated: {
        [Language.english]: "No payment initiated for non-pending order",
        [Language.swedish]: "Ingen betalning initierad för icke avvaktande beställning",
    },
};

export default LanguageTranslations;
