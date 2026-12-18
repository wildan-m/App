/**
 * Validate-and-delegate helpers for inline edits on workspace settings tables and detail pages.
 * Pages call these instead of the canonical Policy/Card actions so sanitization
 * and no-op checks stay in one place. Persistence and rollback stay in those actions.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type PolicyData from '@hooks/usePolicyData/types';

import {
    getCardNameError,
    getCardNameErrorMessage,
    getExpensifyCardLimitError,
    getExpensifyCardLimitErrorMessage,
    getExpensifyCardNewAvailableSpend,
    shouldShowExpensifyCardFixedLimitType,
} from '@libs/CardUtils';
import {getCategoryNameError, getCategoryNameErrorMessage, getDecodedCategoryName} from '@libs/CategoryUtils';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import Parser from '@libs/Parser';
import {
    getDistanceRateNameError,
    getDistanceRateNameErrorMessage,
    getDistanceRateValueError,
    getDistanceRateValueErrorMessage,
    getTaxClaimableDisplayAmount,
    validateTaxClaimableValue,
} from '@libs/PolicyDistanceRatesUtils';
import {getPerDiemAmountError, getPerDiemAmountErrorMessage, getPerDiemNameError, getPerDiemNameErrorMessage} from '@libs/PolicyPerDiemUtils';
import {areRateAmountsEqual, getCleanedTagName, getDistanceRateCustomUnit, getTagListByOrderWeight, isTaxCodeCustomized} from '@libs/PolicyUtils';
import {getParsedComment} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {getTagNameError, getTagNameErrorMessage} from '@libs/TagUtils';
import {containsHtmlTag} from '@libs/ValidationUtils';

import {updateExpensifyCardLimit, updateExpensifyCardLimitType, updateExpensifyCardTitle} from '@userActions/Card';
import {updateCompanyCardName} from '@userActions/CompanyCards';
import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {renamePolicyTax, setPolicyTaxCode, updatePolicyTaxValue, validateTaxCode, validateTaxName, validateTaxValue} from '@userActions/TaxRate';

import CONST from '@src/CONST';
import type {Card, Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';
import type {CardLimitType} from '@src/types/onyx/Card';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CustomUnit, Rate} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {renamePolicyCategory, setPolicyCategoryGLCode, setPolicyCategoryPayrollCode, setWorkspaceCategoryDescriptionHint} from './Category';
import {updateDistanceTaxClaimableValue, updatePolicyDistanceRateName, updatePolicyDistanceRateValue} from './DistanceRate';
import {updateWorkspaceMembersRole} from './Member';
import {editPerDiemRateAmount, editPerDiemRateDestination, editPerDiemRateSubrate} from './PerDiem';
import {renamePolicyTag, setPolicyTagGLCode} from './Tag';

function renameCategoryInline(
    translate: LocalizedTranslate,
    policyData: PolicyData,
    currentName: string,
    newName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);
    const currentDisplayName = getDecodedCategoryName(currentName);

    if (sanitized === currentDisplayName) {
        return;
    }

    const categoryError = getCategoryNameError(policyData.categories, newName, currentDisplayName);
    if (categoryError) {
        return getCategoryNameErrorMessage(translate, categoryError, newName);
    }

    renamePolicyCategory(policyData, {oldName: currentName, newName: sanitized}, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData);
}

function renameTagInline(
    translate: LocalizedTranslate,
    policyData: PolicyData,
    oldName: string,
    newName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    orderWeight = 0,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);
    const currentDisplayName = getCleanedTagName(oldName);
    const {tags} = getTagListByOrderWeight(policyData.tags, orderWeight);

    if (sanitized === currentDisplayName) {
        return;
    }

    const tagError = getTagNameError(tags, newName, currentDisplayName);
    if (tagError) {
        return getTagNameErrorMessage(translate, tagError, newName);
    }

    renamePolicyTag(policyData, {oldName, newName: sanitized}, orderWeight, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData);
}

/** The error for a GL or payroll code edited outside its form, checked the way the form checks it, or `undefined` when the code can be saved. */
function getAccountingCodeError(translate: LocalizedTranslate, code: string): string | undefined {
    if (containsHtmlTag(code)) {
        return translate('common.error.invalidCharacter');
    }
    if (code.length > CONST.MAX_LENGTH_256) {
        return translate('common.error.characterLimitExceedCounter', code.length, CONST.MAX_LENGTH_256);
    }
}

function updateCategoryGLCodeInline(translate: LocalizedTranslate, policyID: string, categoryName: string, newGLCode: string, policyCategories: PolicyCategories): string | undefined {
    const trimmed = newGLCode.trim();
    if (trimmed === (policyCategories[categoryName]?.['GL Code'] ?? '')) {
        return;
    }

    const codeError = getAccountingCodeError(translate, trimmed);
    if (codeError) {
        return codeError;
    }

    setPolicyCategoryGLCode(policyID, categoryName, trimmed, policyCategories);
}

function updateCategoryPayrollCodeInline(
    translate: LocalizedTranslate,
    policyID: string,
    categoryName: string,
    newPayrollCode: string,
    policyCategories: PolicyCategories,
): string | undefined {
    const trimmed = newPayrollCode.trim();
    if (trimmed === (policyCategories[categoryName]?.['Payroll Code'] ?? '')) {
        return;
    }

    const codeError = getAccountingCodeError(translate, trimmed);
    if (codeError) {
        return codeError;
    }

    setPolicyCategoryPayrollCode(policyID, categoryName, trimmed, policyCategories);
}

/** Updates a category's description hint. `newHint` is the markdown the user typed, while the stored hint is HTML. */
function updateCategoryDescriptionHintInline(
    translate: LocalizedTranslate,
    policyID: string,
    categoryName: string,
    newHint: string,
    policyCategories: PolicyCategories,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const trimmed = newHint.trim();
    if (trimmed === Parser.htmlToMarkdown(policyCategories[categoryName]?.commentHint ?? '')) {
        return;
    }

    if (containsHtmlTag(trimmed)) {
        return translate('common.error.invalidCharacter');
    }

    setWorkspaceCategoryDescriptionHint(policyID, categoryName, getParsedComment(trimmed), policyCategories, reviewWorkspaceSettingsTaskData);
}

type UpdateTagGLCodeInlineParams = {
    translate: LocalizedTranslate;
    policyID: string;
    tagName: string;
    orderWeight: number;
    currentGLCode: string | undefined;
    newGLCode: string;
    policyTags: OnyxEntry<PolicyTagLists>;
    parentTagsFilter?: string;
};

function updateTagGLCodeInline({translate, policyID, tagName, orderWeight, currentGLCode = '', newGLCode, policyTags, parentTagsFilter}: UpdateTagGLCodeInlineParams): string | undefined {
    const trimmed = newGLCode.trim();
    if (trimmed === currentGLCode) {
        return;
    }

    const codeError = getAccountingCodeError(translate, trimmed);
    if (codeError) {
        return codeError;
    }

    setPolicyTagGLCode({policyID, tagName, tagListIndex: orderWeight, glCode: trimmed, policyTags, parentTagsFilter});
}

function renameTaxInline(
    translate: LocalizedTranslate,
    policy: Policy,
    taxID: string,
    newName: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const trimmed = newName.trim();
    const taxRate = policy.taxRates?.taxes[taxID];
    if (!taxRate || trimmed === taxRate.name) {
        return;
    }

    if (containsHtmlTag(trimmed, true)) {
        return translate('common.error.invalidCharacter');
    }
    const nameError = validateTaxName(policy, {name: trimmed}, translate).name;
    if (nameError) {
        return nameError;
    }

    renamePolicyTax(policy.id, taxID, trimmed, taxRate, reviewWorkspaceSettingsTaskData);
}

/** Updates a tax rate's value. `newValue` is the percentage the user typed, without the percent sign. */
function updateTaxValueInline(
    translate: LocalizedTranslate,
    policy: Policy,
    taxID: string,
    newValue: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const trimmed = newValue.trim();
    const taxRate = policy.taxRates?.taxes[taxID];
    if (!taxRate) {
        return;
    }

    const valueError = validateTaxValue({value: trimmed}, translate).value;
    if (valueError) {
        return valueError;
    }
    if (Number(trimmed) === Number(taxRate.value?.replace('%', ''))) {
        return;
    }

    updatePolicyTaxValue(policy.id, taxID, Number(trimmed), taxRate, reviewWorkspaceSettingsTaskData);
}

function updateTaxCodeInline(translate: LocalizedTranslate, policy: Policy, taxID: string, newTaxCode: string): string | undefined {
    const trimmed = newTaxCode.trim();
    const taxRate = policy.taxRates?.taxes[taxID];
    const isCustomized = isTaxCodeCustomized(taxID, policy);
    // A generated code shows as an empty field, so leaving the field empty keeps it.
    if (!taxRate || trimmed === (isCustomized ? taxID : '')) {
        return;
    }

    if (containsHtmlTag(trimmed)) {
        return translate('common.error.invalidCharacter');
    }
    const codeError = trimmed === taxID ? undefined : validateTaxCode(policy, {taxCode: trimmed}, translate).taxCode;
    if (codeError) {
        return codeError;
    }

    setPolicyTaxCode(
        policy.id,
        taxID,
        trimmed,
        taxRate,
        policy.taxRates?.foreignTaxDefault,
        policy.taxRates?.defaultExternalID,
        getDistanceRateCustomUnit(policy),
        policy.rules?.expenseRules,
    );
}

function renameCompanyCardInline(
    translate: LocalizedTranslate,
    domainOrWorkspaceAccountID: number,
    cardID: string,
    newName: string,
    bankName: CompanyCardFeedWithNumber,
    displayedName: string,
    storedName?: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === displayedName) {
        return;
    }

    const cardNameError = getCardNameError(newName);
    if (cardNameError) {
        return getCardNameErrorMessage(translate, cardNameError, newName);
    }

    updateCompanyCardName(domainOrWorkspaceAccountID, cardID, sanitized, bankName, storedName);
}

function renameExpensifyCardInline(translate: LocalizedTranslate, workspaceAccountID: number, cardID: number, newName: string, currentName: string): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const cardNameError = getCardNameError(newName);
    if (cardNameError) {
        return getCardNameErrorMessage(translate, cardNameError, newName);
    }

    updateExpensifyCardTitle(workspaceAccountID, cardID, sanitized, currentName);
}

function renameDistanceRateInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newName: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    // The cell edits the name without the hidden date suffix, so check and save the full name that gets stored
    const nameToSave = DistanceRequestUtils.getRateNameWithDateSuffix(rate, StringUtils.sanitizeName(newName));
    const currentName = rate.name ?? '';
    const existingRateNames = Object.values(customUnit.rates ?? {}).map((existingRate) => existingRate.name ?? '');

    if (nameToSave === currentName) {
        return;
    }

    const nameError = getDistanceRateNameError(existingRateNames, nameToSave, currentName);
    if (nameError) {
        return getDistanceRateNameErrorMessage(translate, nameError, nameToSave);
    }

    updatePolicyDistanceRateName(policyID, customUnit, [{...rate, name: nameToSave}], reviewWorkspaceSettingsTaskData);
}

function updateDistanceRateValueInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newRate: string,
    toLocaleDigit: (arg: string) => string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const rateError = getDistanceRateValueError(newRate, toLocaleDigit);
    if (rateError) {
        return getDistanceRateValueErrorMessage(translate, rateError);
    }

    const currentRateValue = (rate.rate ?? 0) / CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET;
    if (areRateAmountsEqual(newRate, currentRateValue)) {
        return;
    }

    updatePolicyDistanceRateValue(policyID, customUnit, [{...rate, rate: Number(newRate) * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET}], reviewWorkspaceSettingsTaskData);
}

function updateDistanceTaxClaimableValueInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newAmount: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const errors = validateTaxClaimableValue({taxClaimableValue: newAmount}, rate, translate);
    if (errors.taxClaimableValue) {
        return errors.taxClaimableValue;
    }

    const currentAmount = getTaxClaimableDisplayAmount(rate.attributes?.taxClaimablePercentage ?? 0, rate.rate ?? 0);
    if (areRateAmountsEqual(newAmount, currentAmount)) {
        return;
    }

    updateDistanceTaxClaimableValue(
        policyID,
        customUnit,
        [
            {
                ...rate,
                attributes: {
                    ...rate.attributes,
                    taxClaimablePercentage: rate.rate ? (Number(newAmount) * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET) / rate.rate : undefined,
                },
            },
        ],
        reviewWorkspaceSettingsTaskData,
    );
}

function updateMemberRoleInline(policy: OnyxEntry<Policy>, memberLogin: string, accountID: number, currentRole: string | undefined, newRole: ValueOf<typeof CONST.POLICY.ROLE>): void {
    if (!memberLogin || newRole === currentRole) {
        return;
    }

    updateWorkspaceMembersRole(policy, [memberLogin], [accountID], newRole);
}

/**
 * Whether an inline limit-type edit is persistable. The table page uses this to skip the confirm
 * modal for types the write path would no-op (unchanged, Single Use on physical, or Fixed when hidden).
 */
function canUpdateExpensifyCardLimitTypeInline(card: Card, newLimitType: CardLimitType, fallbackLimitType?: CardLimitType): boolean {
    if (newLimitType === card.nameValuePairs?.limitType) {
        return false;
    }

    if (newLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE && !card.nameValuePairs?.isVirtual) {
        return false;
    }

    return newLimitType !== CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED || shouldShowExpensifyCardFixedLimitType(card, fallbackLimitType);
}

function updateExpensifyCardLimitTypeInline(workspaceAccountID: number, card: Card, newLimitType: CardLimitType, fallbackLimitType?: CardLimitType): void {
    if (!canUpdateExpensifyCardLimitTypeInline(card, newLimitType, fallbackLimitType)) {
        return;
    }

    // Leave existing validity dates unchanged. Stored dates are UTC timestamps, not picker strings.
    updateExpensifyCardLimitType({
        workspaceAccountID,
        cardID: card.cardID,
        newLimitType,
        oldCardNameValuePairs: card.nameValuePairs,
        shouldSkipValidityDateUpdate: true,
    });
}

/**
 * Cents to persist from an inline dollar-string edit, or undefined when the value is invalid or unchanged.
 * The table page uses this to skip the confirm modal; the write path uses the same result so both stay in sync.
 */
function getExpensifyCardLimitInlineUpdate(card: Card, newLimit: string): number | undefined {
    if (getExpensifyCardLimitError(newLimit)) {
        return;
    }

    const nextLimit = convertToBackendAmount(Number(newLimit));
    if (nextLimit === (card.nameValuePairs?.unapprovedExpenseLimit ?? 0)) {
        return;
    }

    return nextLimit;
}

/** User-facing message for an invalid Expensify card limit, or undefined when the limit can be saved. */
function getExpensifyCardLimitInlineEditError(translate: LocalizedTranslate, newLimit: string): string | undefined {
    const limitError = getExpensifyCardLimitError(newLimit);
    if (!limitError) {
        return;
    }
    return getExpensifyCardLimitErrorMessage(translate, limitError);
}

/**
 * Updates an Expensify card limit from an inline table edit. `newLimit` is the dollar amount as a string.
 */
function updateExpensifyCardLimitInline(workspaceAccountID: number, card: Card, newLimit: string): void {
    const nextLimit = getExpensifyCardLimitInlineUpdate(card, newLimit);
    if (nextLimit === undefined) {
        return;
    }

    updateExpensifyCardLimit(
        workspaceAccountID,
        card.cardID,
        nextLimit,
        getExpensifyCardNewAvailableSpend(card, nextLimit),
        card.nameValuePairs?.unapprovedExpenseLimit ?? 0,
        card.availableSpend,
        card.nameValuePairs?.isVirtual,
    );
}

function renamePerDiemDestinationInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    customUnit: CustomUnit | undefined,
    currentName: string,
    newName: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const nameError = getPerDiemNameError(newName);
    if (nameError) {
        return getPerDiemNameErrorMessage(translate, nameError, newName);
    }

    editPerDiemRateDestination(policyID, rateID, customUnit, sanitized);
}

function renamePerDiemSubrateInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    subRateID: string,
    customUnit: CustomUnit | undefined,
    currentName: string,
    newName: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const nameError = getPerDiemNameError(newName);
    if (nameError) {
        return getPerDiemNameErrorMessage(translate, nameError, newName);
    }

    editPerDiemRateSubrate(policyID, rateID, subRateID, customUnit, sanitized);
}

/**
 * Updates a per diem amount from an inline table edit. `newAmount` is the frontend dollar string.
 */
function updatePerDiemAmountInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    subRateID: string,
    customUnit: CustomUnit | undefined,
    currentRate: number,
    newAmount: string,
): string | undefined {
    const amountError = getPerDiemAmountError(newAmount);
    if (amountError) {
        return getPerDiemAmountErrorMessage(translate, amountError);
    }

    const backendAmount = convertToBackendAmount(Number(newAmount));
    if (backendAmount === currentRate) {
        return;
    }

    editPerDiemRateAmount(policyID, rateID, subRateID, customUnit, backendAmount);
}

export {
    renameCategoryInline,
    renameTagInline,
    updateCategoryGLCodeInline,
    updateCategoryPayrollCodeInline,
    updateCategoryDescriptionHintInline,
    updateTagGLCodeInline,
    renameTaxInline,
    updateTaxValueInline,
    updateTaxCodeInline,
    renameCompanyCardInline,
    renameExpensifyCardInline,
    renameDistanceRateInline,
    updateDistanceRateValueInline,
    updateDistanceTaxClaimableValueInline,
    updateMemberRoleInline,
    canUpdateExpensifyCardLimitTypeInline,
    getExpensifyCardLimitInlineEditError,
    getExpensifyCardLimitInlineUpdate,
    updateExpensifyCardLimitTypeInline,
    updateExpensifyCardLimitInline,
    renamePerDiemDestinationInline,
    renamePerDiemSubrateInline,
    updatePerDiemAmountInline,
};
