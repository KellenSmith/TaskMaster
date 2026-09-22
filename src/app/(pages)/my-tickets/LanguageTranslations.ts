import { Language } from "../../../prisma/generated/enums";

const LanguageTranslations = {
    showTicket: {
        [Language.english]: "Show ticket",
        [Language.swedish]: "Visa biljett",
    },
    closeTicket: {
        [Language.english]: "Close ticket",
        [Language.swedish]: "Stäng biljett",
    },
    viewEvent: {
        [Language.english]: "View event",
        [Language.swedish]: "Visa evenemang",
    },
    showAtTheDoor: {
        [Language.english]: "Show this code at the door",
        [Language.swedish]: "Visa den här koden vid entrén",
    },
    admissionRequiresMembership: {
        [Language.english]: "Admission requires an active membership.",
        [Language.swedish]: "Inträde kräver ett aktivt medlemskap.",
    },
    membershipExpiredOn: {
        [Language.english]: (date: string) =>
            `Your membership expired on ${date}. Staff will not be able to admit you with this ticket until you renew.`,
        [Language.swedish]: (date: string) =>
            `Ditt medlemskap gick ut ${date}. Personalen kan inte släppa in dig med den här biljetten förrän du förnyar.`,
    },
    membershipNotActivated: {
        [Language.english]:
            "Your membership is not activated. Staff will not be able to admit you with this ticket until you activate it.",
        [Language.swedish]:
            "Ditt medlemskap är inte aktiverat. Personalen kan inte släppa in dig med den här biljetten förrän du aktiverar det.",
    },
    membershipExpiresBeforeEvent: {
        [Language.english]: (date: string) =>
            `Your membership expires on ${date}, before this event starts. Renew now to be admitted.`,
        [Language.swedish]: (date: string) =>
            `Ditt medlemskap går ut ${date}, före det här evenemanget börjar. Förnya nu för att bli insläppt.`,
    },
    membershipExpiredRibbon: {
        [Language.english]: "MEMBERSHIP EXPIRED",
        [Language.swedish]: "MEDLEMSKAP UTGÅNGET",
    },
};

export default LanguageTranslations;
