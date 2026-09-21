"use client";

import { use, useMemo } from "react";
import { updateTextContent } from "../lib/text-content-actions";
import { useUserContext } from "../context/UserContext";
import Form from "./form/Form";
import GlobalConstants from "../GlobalConstants";
import { UpdateTextContentSchema } from "../lib/zod-schemas";
import { Prisma } from "../../prisma/generated/browser";
import GlobalLanguageTranslations from "../GlobalLanguageTranslations";

interface EditableTextContentProps {
    textContentPromise: Promise<Prisma.TextContentGetPayload<{ include: { translations: true } }>>;
}

const EditableTextContent = ({ textContentPromise }: EditableTextContentProps) => {
    const { language, editMode: editWebsiteMode } = useUserContext();
    const textContent = use(textContentPromise);
    const textTranslation = useMemo(
        () => textContent.translations.find((t) => t?.language === language),
        [language, textContent],
    );

    const handleUpdateTextContent = async (formData: FormData) => {
        await updateTextContent(
            textContent?.id ?? undefined,
            language,
            formData.get(GlobalConstants.TEXT) as string,
        );
        return GlobalLanguageTranslations.successfulSave[language];
    };

    return (
        <Form
            name={GlobalConstants.TEXT_CONTENT}
            action={handleUpdateTextContent}
            validationSchema={UpdateTextContentSchema}
            defaultValues={textTranslation}
            editable={editWebsiteMode}
        />
    );
};

export default EditableTextContent;
