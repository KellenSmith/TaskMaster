import { Language } from "../../../prisma/generated/enums";

const LanguageTranslations = {
    addLocation: {
        [Language.english]: "Add Location",
        [Language.swedish]: "Lägg till lokal",
    },
    areYouSureDeleteLocation: {
        [Language.english]: (name: string) =>
            `Are you sure you want to delete the location "${name}"?`,
        [Language.swedish]: (name: string) =>
            `Är du säker på att du vill ta bort lokalen "${name}"?`,
    },
};

export default LanguageTranslations;
