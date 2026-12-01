import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type UpdateCountFieldMappingParams = {
    /** The workspace where the field mapping is updated. */
    policyID: string;

    /** The ID of the COUNT tag group to map. */
    fieldID: string;

    /** The Expensify dimension mapped to the COUNT tag group. */
    mapping: ValueOf<typeof CONST.COUNT_MAPPING_VALUE>;
};

export default UpdateCountFieldMappingParams;
