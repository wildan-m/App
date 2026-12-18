import DropdownFieldRow from '@components/DropdownFieldRow';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import useExpenseDefaultConditionNames from '@hooks/useExpenseDefaultConditionNames';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMembersNeedCategoryModal from '@hooks/useMembersNeedCategoryModal';
import useNetwork from '@hooks/useNetwork';
import useOnboardingTaskInformation from '@hooks/useOnboardingTaskInformation';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import {renameCategoryInline, updateCategoryDescriptionHintInline, updateCategoryGLCodeInline, updateCategoryPayrollCodeInline} from '@libs/actions/Policy/InlineEdit';
import getCategoryContextualRules from '@libs/CategoryContextualRulesUtils';
import {getCategoryApproverRule, getDecodedCategoryName, getMembersWithoutVisibleCategories, isCategoryVisibleToMember} from '@libs/CategoryUtils';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isDisablingOrDeletingLastEnabledCategory} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {arePolicyRulesEnabled, getWorkflowApprovalsUnavailable, hasTags, isControlPolicy, tryNavigateToControlPolicyUpgrade} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';
import {startSpan} from '@libs/telemetry/activeSpans';

import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import InlineApproverField from '@pages/workspace/inlineFields/InlineApproverField';
import InlineFieldWrapper from '@pages/workspace/inlineFields/InlineFieldWrapper';
import InlineTextField from '@pages/workspace/inlineFields/InlineTextField';

import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import {clearCategoryErrors, deleteWorkspaceCategories, setPolicyCategoryApprover, setWorkspaceCategoryEnabled} from '@userActions/Policy/Category';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {authTokenTypeSelector} from '@src/selectors/Session';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect} from 'react';
import {View} from 'react-native';

type CategorySettingsPageProps =
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_SETTINGS>
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_SETTINGS>;

function CategorySettingsPage({route: {params, name}, navigation}: CategorySettingsPageProps) {
    const {policyID, categoryName} = params;
    const backTo = 'backTo' in params && typeof params.backTo === 'string' ? params.backTo : undefined;
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Trashcan', 'Plus', 'Bolt']);
    const {showConfirmModal} = useConfirmModal();
    const {policyMemberAccountIDs, showMembersNeedCategoryModal} = useMembersNeedCategoryModal(policyID);
    const policyData = usePolicyData(policyID);
    const {policy, categories: policyCategories} = policyData;
    const {canWrite: canWriteCategories, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.CATEGORIES);
    const {canWrite: canWriteRules} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const {environmentURL} = useEnvironment();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();
    // This page can be reached directly before the workspace's rules have loaded.
    useRulesPrefetch(policyID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const policyCategory = policyCategories?.[categoryName] ?? Object.values(policyCategories).find((category) => category.previousCategoryName === categoryName);
    const decodedCategoryName = getDecodedCategoryName(policyCategory?.name ?? '');
    const categoryRulesEnabled = arePolicyRulesEnabled(policy, policyCategories);
    const conditionNames = useExpenseDefaultConditionNames(policy);

    const contextualRules = !policyCategory
        ? []
        : getCategoryContextualRules({
              policy,
              policyRules: rules,
              category: policyCategory,
              categoryName: policyCategory.name,
              translate,
              convertToDisplayString,
              convertToDisplayStringWithoutCurrency,
              isOffline,
              conditionNames,
          });

    const shouldPreventDisableOrDelete = isDisablingOrDeletingLastEnabledCategory(policy, policyData.categories, [policyCategory]);
    const isQuickSettingsFlow = name === SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_SETTINGS;
    const settingsBackPath = useDynamicBackPath(DYNAMIC_ROUTES.SETTINGS_CATEGORY_SETTINGS.path);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {
        taskReport: setupCategoryTaskReport,
        taskParentReport: setupCategoryTaskParentReport,
        isOnboardingTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
        hasOutstandingChildTask,
        parentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES);

    const {
        taskReport: setupCategoriesAndTagsTaskReport,
        taskParentReport: setupCategoriesAndTagsTaskParentReport,
        isOnboardingTaskParentReportArchived: isSetupCategoriesAndTagsTaskParentReportArchived,
        hasOutstandingChildTask: setupCategoriesAndTagsHasOutstandingChildTask,
        parentReportAction: setupCategoriesAndTagsParentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES_AND_TAGS);

    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const policyHasTags = hasTags(policyTags);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const navigateBack = () => {
        Navigation.goBack(isQuickSettingsFlow ? settingsBackPath : undefined);
    };

    const isFocused = useIsFocused();

    useEffect(() => {
        if (policyCategory?.name === categoryName || !isFocused) {
            return;
        }
        navigation.setParams({categoryName: policyCategory?.name});
    }, [categoryName, navigation, policyCategory?.name, isFocused]);

    const categoryApprover = getCategoryApproverRule(policy?.rules?.approvalRules ?? [], categoryName)?.approver ?? '';
    const approverText = usePersonalDetailByLogin(categoryApprover, (personalDetails) => formatPhoneNumber(personalDetails?.displayName ?? categoryApprover));

    // eslint-disable-next-line rulesdir/no-negated-variables
    const showCannotDeleteOrDisableLastCategoryModal = () => {
        showConfirmModal({
            title: translate('workspace.categories.cannotDeleteOrDisableAllCategories.title'),
            prompt: translate('workspace.categories.cannotDeleteOrDisableAllCategories.description'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const updateWorkspaceCategoryEnabled = (value: boolean) => {
        if (shouldPreventDisableOrDelete) {
            showCannotDeleteOrDisableLastCategoryModal();
            return;
        }

        // Only Control supports category visibility per member; Collect permits disabling all categories when categorization is optional.
        if (!value && isControlPolicy(policy)) {
            const membersWithoutVisibleCategories = getMembersWithoutVisibleCategories(policyCategories, [policyCategory.name], policyMemberAccountIDs);
            if (membersWithoutVisibleCategories.length > 0) {
                showMembersNeedCategoryModal(membersWithoutVisibleCategories, [policyCategory.name]);
                return;
            }
        }
        setWorkspaceCategoryEnabled({
            isVendorMatchingBetaEnabled,
            policyData,
            categoriesToUpdate: {[policyCategory.name]: {name: policyCategory.name, enabled: value}},
            isSetupCategoriesTaskParentReportArchived: isSetupCategoryTaskParentReportArchived,
            setupCategoryTaskReport,
            setupCategoryTaskParentReport,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            hasOutstandingChildTask,
            parentReportAction,
            setupCategoriesAndTagsTaskReport,
            setupCategoriesAndTagsTaskParentReport,
            isSetupCategoriesAndTagsTaskParentReportArchived,
            setupCategoriesAndTagsHasOutstandingChildTask,
            setupCategoriesAndTagsParentReportAction,
            policyHasTags,
            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
        });
    };

    const navigateToCodesUpgrade = (codeRoute: Route) => {
        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.glAndPayrollCodes.alias, codeRoute));
    };

    const navigateToVisibleTo = () => {
        startSpan(CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO, {
            name: CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO,
            op: CONST.TELEMETRY.SPAN_OPEN_CATEGORY_VISIBLE_TO,
        });
        Navigation.navigate(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_VISIBLE_TO.path));
    };

    const deleteCategory = () => {
        deleteWorkspaceCategories(
            policyData,
            [categoryName],
            isSetupCategoryTaskParentReportArchived,
            setupCategoryTaskReport,
            setupCategoryTaskParentReport,
            currentUserPersonalDetails.accountID,
            hasOutstandingChildTask,
            parentReportAction,
            isVendorMatchingBetaEnabled,
            getReviewWorkspaceSettingsTaskCompletion(),
        );
        navigateBack();
    };

    const isThereAnyAccountingConnection = Object.keys(policy?.connections ?? {}).length !== 0;
    const workflowApprovalsUnavailable = getWorkflowApprovalsUnavailable(policy);
    const approverDisabled = !policy?.areWorkflowsEnabled || workflowApprovalsUnavailable;

    /** Collect sees this section but every destination is Control-only, so upgrade instead of hitting Not Found. */
    const navigateToCategoryRule = (dynamicRouteSuffix: string) => {
        const ruleRoute = buildDynamicRoute(dynamicRouteSuffix);
        if (tryNavigateToControlPolicyUpgrade(policy, CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias, ruleRoute)) {
            return;
        }
        Navigation.navigate(ruleRoute);
    };

    if (!policyCategory) {
        return <NotFoundPage />;
    }

    // A missing visibleTo means every member can use the category. visibleTo can still hold removed members, members pending
    // removal and optimistic invite IDs, so only current members are counted, which matches the checked rows on the Visible to page.
    const visibleToMemberCount = policyMemberAccountIDs.filter((accountID) => isCategoryVisibleToMember(policyCategory, accountID)).length;
    const visibleToText = policyCategory.visibleTo ? translate('workspace.categories.membersCount', {count: visibleToMemberCount}) : translate('workspace.common.everyone');

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.CATEGORIES}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="CategorySettingsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={decodedCategoryName}
                    onBackButtonPress={navigateBack}
                />
                <ScrollView
                    contentContainerStyle={[styles.flexGrow1]}
                    addBottomSafeAreaPadding
                    keyboardShouldPersistTaps="handled"
                >
                    <OfflineWithFeedback
                        errors={getLatestErrorMessageField(policyCategory)}
                        pendingAction={policyCategory?.pendingFields?.enabled}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearCategoryErrors(policyID, categoryName, policyCategories)}
                    >
                        <View style={[styles.mt2, styles.mh5]}>
                            <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                <Text
                                    style={[styles.flexShrink1, styles.mr2]}
                                    accessible={false}
                                    aria-hidden
                                >
                                    {translate('workspace.categories.enableCategory')}
                                </Text>
                                <Switch
                                    isOn={policyCategory.enabled}
                                    accessibilityLabel={translate('workspace.categories.enableCategory')}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_ENABLE_SWITCH}
                                    onToggle={updateWorkspaceCategoryEnabled}
                                    disabled={!canWriteCategories}
                                    disabledAction={withReadOnlyFallback()}
                                    showLockIcon={!canWriteCategories || shouldPreventDisableOrDelete}
                                />
                            </View>
                        </View>
                    </OfflineWithFeedback>
                    <InlineTextField
                        label={translate('common.name')}
                        value={decodedCategoryName}
                        canEdit={canWriteCategories}
                        onSave={(newName) =>
                            renameCategoryInline(translate, policyData, policyCategory.name, newName, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion())
                        }
                        sanitizeValue={StringUtils.sanitizeName}
                        pendingAction={policyCategory.pendingFields?.name}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_NAME}
                    />
                    {isControlPolicy(policy) && (
                        <InlineFieldWrapper pendingAction={policyCategory.pendingFields?.visibleTo}>
                            <DropdownFieldRow
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_VISIBLE_TO}
                                name={translate('workspace.categories.visibleTo')}
                                value={visibleToText}
                                // The server rejects visibility changes on a disabled category, so the row is read-only until it's enabled again.
                                isInteractive={canWriteCategories && policyCategory.enabled}
                                onPress={navigateToVisibleTo}
                            />
                        </InlineFieldWrapper>
                    )}
                    <InlineTextField
                        label={translate('workspace.categories.glCode')}
                        value={policyCategory['GL Code'] ?? ''}
                        canEdit={canWriteCategories}
                        onSave={(newGLCode) => updateCategoryGLCodeInline(translate, policyID, policyCategory.name, newGLCode, policyCategories)}
                        onPress={
                            isControlPolicy(policy)
                                ? undefined
                                : () =>
                                      navigateToCodesUpgrade(
                                          isQuickSettingsFlow
                                              ? ROUTES.SETTINGS_CATEGORY_GL_CODE.getRoute(policyID, policyCategory.name, backTo)
                                              : buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_GL_CODE.path),
                                      )
                        }
                        pendingAction={policyCategory.pendingFields?.['GL Code']}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_GL_CODE}
                    />
                    <InlineTextField
                        label={translate('workspace.categories.payrollCode')}
                        value={policyCategory['Payroll Code'] ?? ''}
                        canEdit={canWriteCategories}
                        onSave={(newPayrollCode) => updateCategoryPayrollCodeInline(translate, policyID, policyCategory.name, newPayrollCode, policyCategories)}
                        onPress={isControlPolicy(policy) ? undefined : () => navigateToCodesUpgrade(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_PAYROLL_CODE.path))}
                        pendingAction={policyCategory.pendingFields?.['Payroll Code']}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_PAYROLL_CODE}
                    />
                    {categoryRulesEnabled && (
                        <>
                            <InlineTextField
                                label={translate('workspace.rules.categoryRules.descriptionHint')}
                                value={Parser.htmlToMarkdown(policyCategory.commentHint ?? '')}
                                readOnlyValue={Parser.htmlToText(policyCategory.commentHint ?? '')}
                                canEdit={canWriteCategories}
                                onSave={(newHint) =>
                                    updateCategoryDescriptionHintInline(translate, policyID, policyCategory.name, newHint, policyCategories, getReviewWorkspaceSettingsTaskCompletion())
                                }
                                onPress={isControlPolicy(policy) ? undefined : () => navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_DESCRIPTION_HINT.path)}
                                type="markdown"
                                autoGrowHeight
                                maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                                excludedMarkdownStyles={['mentionReport']}
                                submitBehavior={canUseTouchScreen() ? 'newline' : 'blurAndSubmit'}
                                hint={translate('workspace.rules.categoryRules.descriptionHintDescription', decodedCategoryName)}
                                pendingAction={policyCategory.pendingFields?.commentHint}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_DESCRIPTION_HINT}
                            />
                            {!!policy && (
                                <InlineApproverField
                                    policy={policy}
                                    label={translate('workspace.rules.categoryRules.approver')}
                                    approver={categoryApprover}
                                    approverText={approverText}
                                    canEdit={canWriteCategories}
                                    isDisabled={approverDisabled}
                                    shouldOpenInDropdown={isControlPolicy(policy)}
                                    onOpenPage={() => navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_APPROVER.path)}
                                    onSelectApprover={(login) => setPolicyCategoryApprover(policyID, policyCategory.name, login, policy.rules?.approvalRules ?? [])}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_APPROVER}
                                    backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_APPROVER_DROPDOWN_BACK_BUTTON}
                                />
                            )}
                            {approverDisabled && (
                                <MenuItem.HelpTextHTML>
                                    {Parser.replace(translate('workspace.rules.categoryRules.enableWorkflows', `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID)}`))}
                                </MenuItem.HelpTextHTML>
                            )}
                        </>
                    )}
                    {canWriteCategories && !isThereAnyAccountingConnection && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_DELETE}
                            icon={expensifyIcons.Trashcan}
                            title={translate('workspace.categories.deleteCategory')}
                            onPress={async () => {
                                if (shouldPreventDisableOrDelete) {
                                    showCannotDeleteOrDisableLastCategoryModal();
                                    return;
                                }
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.categories.deleteCategory'),
                                    prompt: translate('workspace.categories.deleteCategoryPrompt'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    deleteCategory();
                                }
                            }}
                        />
                    )}

                    {categoryRulesEnabled && (contextualRules.length > 0 || canWriteRules) && (
                        <>
                            <View style={[styles.mh5, styles.pt3, styles.borderTop]}>
                                <Text style={[styles.textNormal, styles.textStrong, styles.mv3]}>{translate('workspace.rules.categoryRules.title')}</Text>
                            </View>
                            {contextualRules.map((rule) => (
                                <OfflineWithFeedback
                                    key={rule.key}
                                    pendingAction={rule.pendingAction}
                                >
                                    <MenuItem.Root
                                        sentryLabel={rule.sentryLabel}
                                        onPress={rule.isDisabled ? undefined : callIfAuthenticated(() => navigateToCategoryRule(rule.dynamicRoutePath), session)}
                                        isDisabled={rule.isDisabled}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <MenuItem.Icon src={expensifyIcons.Bolt} />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title
                                                    numberOfLines={3}
                                                    style={FontUtils.fontFamily.platform.EXP_NEUE}
                                                >
                                                    {rule.summary}
                                                </MenuItem.Title>
                                                {!!rule.conditionSummary && <MenuItem.Description>{rule.conditionSummary}</MenuItem.Description>}
                                            </MenuItem.Content>
                                            {!rule.isDisabled && (
                                                <MenuItem.Trailing>
                                                    <MenuItem.Chevron />
                                                </MenuItem.Trailing>
                                            )}
                                        </MenuItem.Row>
                                    </MenuItem.Root>
                                </OfflineWithFeedback>
                            ))}
                            {canWriteRules && (
                                <MenuItemAction
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_CREATE_RULE}
                                    icon={expensifyIcons.Plus}
                                    title={translate('workspace.rules.categoryRules.createNewRule')}
                                    onPress={() => navigateToCategoryRule(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_NEW.path)}
                                />
                            )}
                        </>
                    )}
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default CategorySettingsPage;
