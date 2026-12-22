"use client";

import GlobalConstants from "../../../GlobalConstants";
import { createProduct } from "../../../lib/product-actions";
import Form from "../../../ui/form/Form";
import { ProductCreateSchema } from "../../../lib/zod-schemas";
import { useUserContext } from "../../../context/UserContext";
import GlobalLanguageTranslations from "../../../GlobalLanguageTranslations";

const CreateProductDashboard = () => {
    const { language } = useUserContext();
    const createProductAction = async (formData: FormData) => {
        await createProduct(formData);
        return GlobalLanguageTranslations.successfulSave[language];
    };
    return (
        <Form
            name={GlobalConstants.PRODUCT}
            buttonLabel="create"
            action={createProductAction}
            validationSchema={ProductCreateSchema}
            readOnly={false}
            editable={false}
        />
    );
};

export default CreateProductDashboard;
