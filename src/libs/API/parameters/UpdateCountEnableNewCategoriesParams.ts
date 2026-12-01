type UpdateCountEnableNewCategoriesParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether categories newly created in COUNT are imported. */
    enabled: boolean;
};

export default UpdateCountEnableNewCategoriesParams;
