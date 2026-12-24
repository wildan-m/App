import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useMultilineInputKeyboardScroll from '@hooks/useMultilineInputKeyboardScroll';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import Parser from '@libs/Parser';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {updateCustomRules} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/RulesCustomForm';

import React, {useState} from 'react';
import {View} from 'react-native';

type RulesCustomPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_CUSTOM>;

function RulesCustomPage({
    route: {
        params: {policyID},
    },
}: RulesCustomPageProps) {
    const policy = usePolicy(policyID);

    const {inputCallbackRef, inputRef} = useAutoFocusInput();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {scrollViewRef, inputContainerRef, measureInputContainer, rememberScrollPosition, scrollToFocusedInput, resetScrollOnKeyboardReopen, scrollToInputAfterChange} =
        useMultilineInputKeyboardScroll(inputRef);

    const [customRulesValue, setCustomRulesValue] = useState(() => Parser.htmlToMarkdown(policy?.customRules ?? ''));

    const onChangeCustomRules = (newValue: string) => {
        setCustomRulesValue(newValue);
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="RulesCustomPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.customRules.title')} />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.RULES_CUSTOM_FORM}
                    onSubmit={({customRules}) => {
                        updateCustomRules(policyID, customRules, policy?.customRules);
                        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
                    }}
                    submitButtonText={translate('workspace.editor.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                    scrollViewRef={scrollViewRef}
                    // The form scrolls to the rules input itself, so Android's own scroll to the focused child would move the page twice
                    shouldScrollChildToFocus={false}
                    onScroll={rememberScrollPosition}
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={styles.mb4}
                    >
                        {(maxAutoGrowHeight) => (
                            <View
                                ref={inputContainerRef}
                                onLayout={measureInputContainer}
                            >
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.CUSTOM_RULES}
                                    label={translate('workspace.rules.customRules.title')}
                                    role={CONST.ROLE.PRESENTATION}
                                    value={customRulesValue}
                                    onChangeText={onChangeCustomRules}
                                    onValueChange={scrollToInputAfterChange}
                                    onFocus={scrollToFocusedInput}
                                    onBlur={resetScrollOnKeyboardReopen}
                                    ref={inputCallbackRef}
                                    type="markdown"
                                    autoGrowHeight
                                    shouldSubmitForm
                                    maxLength={CONST.DESCRIPTION_LIMIT}
                                    maxAutoGrowHeight={maxAutoGrowHeight}
                                />
                            </View>
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default RulesCustomPage;
