import type PolicyData from '@hooks/usePolicyData/types';

import {
    renameTagInline,
    renameTaxInline,
    updateCategoryDescriptionHintInline,
    updateCategoryGLCodeInline,
    updateCategoryPayrollCodeInline,
    updateTagGLCodeInline,
    updateTaxCodeInline,
    updateTaxValueInline,
} from '@libs/actions/Policy/InlineEdit';

import {setPolicyCategoryGLCode, setPolicyCategoryPayrollCode, setWorkspaceCategoryDescriptionHint} from '@userActions/Policy/Category';
import {renamePolicyTag, setPolicyTagGLCode} from '@userActions/Policy/Tag';
import {renamePolicyTax, setPolicyTaxCode, updatePolicyTaxValue} from '@userActions/TaxRate';

import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';

import createMock from '../../utils/createMock';
import {translateLocal} from '../../utils/TestHelper';

jest.mock('@userActions/Policy/Category', () => ({
    setPolicyCategoryGLCode: jest.fn(),
    setPolicyCategoryPayrollCode: jest.fn(),
    setWorkspaceCategoryDescriptionHint: jest.fn(),
}));
jest.mock('@userActions/Policy/Tag', () => ({
    renamePolicyTag: jest.fn(),
    setPolicyTagGLCode: jest.fn(),
}));
jest.mock('@userActions/TaxRate', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/TaxRate'),
    renamePolicyTax: jest.fn(),
    setPolicyTaxCode: jest.fn(),
    updatePolicyTaxValue: jest.fn(),
}));

const POLICY_ID = 'policy1';
const TAX_ID = 'id_TAX_1';
const tooLongCode = 'a'.repeat(CONST.MAX_LENGTH_256 + 1);

const policyCategories = createMock<PolicyCategories>({
    // eslint-disable-next-line @typescript-eslint/naming-convention
    Food: {name: 'Food', enabled: true, 'GL Code': '100', 'Payroll Code': '200', commentHint: '<strong>Who</strong> attended?'},
});

const policyTags = createMock<PolicyTagLists>({
    Department: {name: 'Department', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
    Region: {name: 'Region', orderWeight: 1, required: false, tags: {East: {name: 'East', enabled: true}, West: {name: 'West', enabled: true}}},
});

const policyData = createMock<PolicyData>({policy: {id: POLICY_ID}, categories: policyCategories, tags: policyTags});

const taxRate = {name: 'VAT', value: '5%'};
const policy = createMock<Policy>({
    id: POLICY_ID,
    taxRates: {
        name: 'Tax',
        defaultExternalID: TAX_ID,
        foreignTaxDefault: TAX_ID,
        defaultValue: '5%',
        taxes: {
            [TAX_ID]: taxRate,
            CUSTOM: {name: 'GST', value: '10%', previousTaxCode: 'id_TAX_2'},
        },
    },
});

describe('inline edits on workspace detail pages', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('category codes', () => {
        it('saves a trimmed GL code and payroll code', () => {
            expect(updateCategoryGLCodeInline(translateLocal, POLICY_ID, 'Food', ' 101 ', policyCategories)).toBeUndefined();
            expect(updateCategoryPayrollCodeInline(translateLocal, POLICY_ID, 'Food', ' 201 ', policyCategories)).toBeUndefined();

            expect(setPolicyCategoryGLCode).toHaveBeenCalledWith(POLICY_ID, 'Food', '101', policyCategories);
            expect(setPolicyCategoryPayrollCode).toHaveBeenCalledWith(POLICY_ID, 'Food', '201', policyCategories);
        });

        it('lets a code be cleared, since the code pages accept an empty value', () => {
            expect(updateCategoryGLCodeInline(translateLocal, POLICY_ID, 'Food', '', policyCategories)).toBeUndefined();

            expect(setPolicyCategoryGLCode).toHaveBeenCalledWith(POLICY_ID, 'Food', '', policyCategories);
        });

        it('refuses a code over the limit and skips an unchanged one', () => {
            expect(updateCategoryGLCodeInline(translateLocal, POLICY_ID, 'Food', tooLongCode, policyCategories)).toBe(
                translateLocal('common.error.characterLimitExceedCounter', tooLongCode.length, CONST.MAX_LENGTH_256),
            );
            expect(updateCategoryGLCodeInline(translateLocal, POLICY_ID, 'Food', '100 ', policyCategories)).toBeUndefined();

            expect(setPolicyCategoryGLCode).not.toHaveBeenCalled();
        });
    });

    describe('updateCategoryDescriptionHintInline', () => {
        it('compares the typed markdown with the stored HTML, so an unchanged hint is not saved', () => {
            expect(updateCategoryDescriptionHintInline(translateLocal, POLICY_ID, 'Food', '*Who* attended?', policyCategories)).toBeUndefined();

            expect(setWorkspaceCategoryDescriptionHint).not.toHaveBeenCalled();
        });

        it('saves a changed hint as HTML', () => {
            updateCategoryDescriptionHintInline(translateLocal, POLICY_ID, 'Food', '*Why*', policyCategories);

            expect(setWorkspaceCategoryDescriptionHint).toHaveBeenCalledWith(POLICY_ID, 'Food', '<strong>Why</strong>', policyCategories, {});
        });
    });

    describe('tags', () => {
        it('renames and validates against the tag list being edited rather than the first one', () => {
            expect(renameTagInline(translateLocal, policyData, 'East', 'West', true, {}, 1)).toBe(translateLocal('workspace.tags.existingTagError'));
            expect(renamePolicyTag).not.toHaveBeenCalled();

            expect(renameTagInline(translateLocal, policyData, 'East', 'Sales', true, {}, 1)).toBeUndefined();
            expect(renamePolicyTag).toHaveBeenCalledWith(policyData, {oldName: 'East', newName: 'Sales'}, 1, true, {});
        });

        it('keeps the parent tags filter when saving a GL code, so only the edited dependent tag changes', () => {
            updateTagGLCodeInline({
                translate: translateLocal,
                policyID: POLICY_ID,
                tagName: 'East',
                orderWeight: 1,
                currentGLCode: undefined,
                newGLCode: '42',
                policyTags,
                parentTagsFilter: '^Sales$',
            });

            expect(setPolicyTagGLCode).toHaveBeenCalledWith({policyID: POLICY_ID, tagName: 'East', tagListIndex: 1, glCode: '42', policyTags, parentTagsFilter: '^Sales$'});
        });
    });

    describe('taxes', () => {
        it('refuses an empty or duplicate name and saves a valid one', () => {
            expect(renameTaxInline(translateLocal, policy, TAX_ID, ' ')).toBe(translateLocal('common.error.fieldRequired'));
            expect(renameTaxInline(translateLocal, policy, TAX_ID, 'GST')).toBe(translateLocal('workspace.taxes.error.taxRateAlreadyExists'));
            expect(renamePolicyTax).not.toHaveBeenCalled();

            expect(renameTaxInline(translateLocal, policy, TAX_ID, 'Sales tax')).toBeUndefined();
            expect(renamePolicyTax).toHaveBeenCalledWith(POLICY_ID, TAX_ID, 'Sales tax', taxRate, {});
        });

        it('refuses a value over 100, skips the same number typed another way and saves a new one', () => {
            expect(updateTaxValueInline(translateLocal, policy, TAX_ID, '101')).toBe(translateLocal('workspace.taxes.error.valuePercentageRange'));
            expect(updateTaxValueInline(translateLocal, policy, TAX_ID, '5.0')).toBeUndefined();
            expect(updatePolicyTaxValue).not.toHaveBeenCalled();

            expect(updateTaxValueInline(translateLocal, policy, TAX_ID, '7.5')).toBeUndefined();
            expect(updatePolicyTaxValue).toHaveBeenCalledWith(POLICY_ID, TAX_ID, 7.5, taxRate, {});
        });

        it('leaves a generated tax code alone when its empty field stays empty, but does not let a custom code be cleared', () => {
            expect(updateTaxCodeInline(translateLocal, policy, TAX_ID, '')).toBeUndefined();
            expect(updateTaxCodeInline(translateLocal, policy, 'CUSTOM', '')).toBe(translateLocal('common.error.fieldRequired'));
            expect(setPolicyTaxCode).not.toHaveBeenCalled();
        });

        it('refuses a tax code another rate uses and saves a new one', () => {
            expect(updateTaxCodeInline(translateLocal, policy, TAX_ID, 'CUSTOM')).toBe(translateLocal('workspace.taxes.error.taxCodeAlreadyExists'));
            expect(setPolicyTaxCode).not.toHaveBeenCalled();

            expect(updateTaxCodeInline(translateLocal, policy, TAX_ID, 'VAT-5')).toBeUndefined();
            expect(setPolicyTaxCode).toHaveBeenCalledWith(POLICY_ID, TAX_ID, 'VAT-5', taxRate, TAX_ID, TAX_ID, undefined, undefined);
        });
    });
});
