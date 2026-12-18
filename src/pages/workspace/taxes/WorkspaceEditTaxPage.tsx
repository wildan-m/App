import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {renameTaxInline, updateTaxCodeInline, updateTaxValueInline} from '@libs/actions/Policy/InlineEdit';
import {clearTaxRateFieldError, deletePolicyTaxes, setPolicyTaxesEnabled} from '@libs/actions/TaxRate';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {canDisableOrDeleteTaxRate as canDisableOrDeleteTaxRateUtil, getCurrentTaxID, hasAccountingConnections, isControlPolicy, isTaxCodeCustomized} from '@libs/PolicyUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import InlineAmountField from '@pages/workspace/inlineFields/InlineAmountField';
import InlineTextField from '@pages/workspace/inlineFields/InlineTextField';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type WorkspaceEditTaxPageBaseProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TAX_EDIT>;

function WorkspaceEditTaxPage({
    route: {
        params: {policyID, taxID},
    },
    policy,
}: WorkspaceEditTaxPageBaseProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const currentTaxID = getCurrentTaxID(policy, taxID);
    const currentTaxRate = currentTaxID && policy?.taxRates?.taxes?.[currentTaxID];
    const {showConfirmModal} = useConfirmModal();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const {canWrite: canWriteTaxes, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAXES);
    const canDisableOrDeleteTaxRate = !!canWriteTaxes && !!policy && canDisableOrDeleteTaxRateUtil(policy, currentTaxID ?? taxID);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const shouldShowDeleteMenuItem = canDisableOrDeleteTaxRate && !hasAccountingConnections(policy);

    const toggleTaxRate = () => {
        if (!currentTaxRate) {
            return;
        }
        setPolicyTaxesEnabled(policy, [taxID], !!currentTaxRate.isDisabled);
    };

    useEffect(() => {
        if (currentTaxID === taxID || !currentTaxID) {
            return;
        }
        Navigation.setParams({taxID: currentTaxID});
    }, [taxID, currentTaxID]);

    useEffect(() => {
        if (currentTaxRate || !policy?.taxRates?.taxes) {
            return;
        }
        Navigation.goBack(ROUTES.WORKSPACE_TAXES.getRoute(policyID));
    }, [currentTaxRate, policy?.taxRates?.taxes, policyID]);

    const deleteTaxRate = () => {
        if (!policyID) {
            return;
        }
        deletePolicyTaxes(policy, [taxID], localeCompare, getReviewWorkspaceSettingsTaskCompletion());
        Navigation.goBack();
    };

    if (!currentTaxRate) {
        if (policy?.taxRates?.taxes) {
            return null;
        }
        return <NotFoundPage />;
    }
    const taxCodeToShow = isControlPolicy(policy) && isTaxCodeCustomized(taxID, policy) ? taxID : '';

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.TAXES}
        >
            <ScreenWrapper
                testID="WorkspaceEditTaxPage"
                style={styles.mb5}
            >
                <View style={[styles.h100, styles.flex1]}>
                    <HeaderWithBackButtonAndTitle title={currentTaxRate?.name} />
                    <OfflineWithFeedback
                        errors={getLatestErrorField(currentTaxRate, 'isDisabled')}
                        pendingAction={currentTaxRate?.pendingFields?.isDisabled}
                        errorRowStyles={styles.mh5}
                        onClose={() => clearTaxRateFieldError(policyID, taxID, 'isDisabled')}
                    >
                        <View style={[styles.mt2, styles.mh5]}>
                            <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                <Text
                                    accessible={false}
                                    aria-hidden
                                >
                                    {translate('workspace.taxes.actions.enable')}
                                </Text>
                                <Switch
                                    isOn={!currentTaxRate?.isDisabled}
                                    accessibilityLabel={translate('workspace.taxes.actions.enable')}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_ENABLE_SWITCH}
                                    onToggle={toggleTaxRate}
                                    disabled={!canDisableOrDeleteTaxRate}
                                    disabledAction={withReadOnlyFallback()}
                                    showLockIcon={!canDisableOrDeleteTaxRate}
                                />
                            </View>
                        </View>
                    </OfflineWithFeedback>
                    <InlineTextField
                        label={translate('common.name')}
                        value={currentTaxRate.name}
                        canEdit={canWriteTaxes}
                        onSave={(newName) => renameTaxInline(translate, policy, currentTaxID, newName, getReviewWorkspaceSettingsTaskCompletion())}
                        errors={getLatestErrorField(currentTaxRate, 'name')}
                        pendingAction={currentTaxRate.pendingFields?.name}
                        onCloseErrors={() => clearTaxRateFieldError(policyID, taxID, 'name')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_NAME}
                    />
                    <InlineAmountField
                        label={translate('workspace.taxes.value')}
                        value={currentTaxRate.value?.replace('%', '') ?? ''}
                        readOnlyValue={currentTaxRate.value}
                        canEdit={canWriteTaxes}
                        onSave={(newValue) => updateTaxValueInline(translate, policy, currentTaxID, newValue, getReviewWorkspaceSettingsTaskCompletion())}
                        decimals={CONST.MAX_TAX_RATE_DECIMAL_PLACES}
                        maxLength={CONST.MAX_TAX_RATE_INTEGER_PLACES}
                        errors={getLatestErrorField(currentTaxRate, 'value')}
                        pendingAction={currentTaxRate.pendingFields?.value}
                        onCloseErrors={() => clearTaxRateFieldError(policyID, taxID, 'value')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_VALUE}
                    >
                        <Text style={styles.textSupporting}>%</Text>
                    </InlineAmountField>
                    <InlineTextField
                        label={translate('workspace.taxes.taxCode')}
                        value={taxCodeToShow}
                        canEdit={canWriteTaxes}
                        onSave={(newTaxCode) => updateTaxCodeInline(translate, policy, currentTaxID, newTaxCode)}
                        onPress={
                            isControlPolicy(policy)
                                ? undefined
                                : () =>
                                      Navigation.navigate(
                                          ROUTES.WORKSPACE_UPGRADE.getRoute(
                                              policyID,
                                              CONST.UPGRADE_FEATURE_INTRO_MAPPING.taxCodes.alias,
                                              ROUTES.WORKSPACE_TAX_CODE.getRoute(policyID, taxID),
                                          ),
                                      )
                        }
                        errors={getLatestErrorField(currentTaxRate, 'code')}
                        pendingAction={currentTaxRate.pendingFields?.code}
                        onCloseErrors={() => clearTaxRateFieldError(policyID, taxID, 'code')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_TAX_CODE}
                    />
                    {!!shouldShowDeleteMenuItem && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.EDIT_DELETE}
                            icon={icons.Trashcan}
                            title={translate('common.delete')}
                            onPress={async () => {
                                const {action} = await showConfirmModal({
                                    title: translate('workspace.taxes.actions.delete'),
                                    prompt: translate('workspace.taxes.deleteTaxConfirmation'),
                                    confirmText: translate('common.delete'),
                                    cancelText: translate('common.cancel'),
                                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                                });
                                if (action === ModalActions.CONFIRM) {
                                    deleteTaxRate();
                                }
                            }}
                        />
                    )}
                </View>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceEditTaxPage);
