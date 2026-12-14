import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import LoadingIndicator from '@components/LoadingIndicator';
import ScreenWrapper from '@components/ScreenWrapper';

import useImportPersonalPlaidAccounts from '@hooks/useImportPersonalPlaidAccounts';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';
import getUAForWebView from '@libs/getUAForWebView';

import PersonalCardsErrorConfirmation from '@pages/settings/Wallet/PersonalCards/PersonalCardsErrorConfirmation';
import useGetNewPersonalCards from '@pages/settings/Wallet/PersonalCards/useGetNewPersonalCards';
import usePromptAdminAboutCompanyCards from '@pages/settings/Wallet/PersonalCards/usePromptAdminAboutCompanyCards';

import {getPersonalCardBankConnection} from '@userActions/getCompanyCardBankConnection';
import {setAddNewPersonalCardStepAndData} from '@userActions/PersonalCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {WebViewNavigation} from 'react-native-webview';

import React, {useEffect, useRef, useState} from 'react';
import {WebView} from 'react-native-webview';

function BankConnection() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const webViewRef = useRef<WebView>(null);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const authToken = session?.authToken ?? null;
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
    const selectedBank = addNewCard?.data?.selectedBank;
    const bankName = addNewCard?.data?.plaidConnectedFeed ?? selectedBank;
    const plaidToken = addNewCard?.data?.publicToken;
    const isPlaid = !!plaidToken;
    const url = getPersonalCardBankConnection(bankName);
    const [isConnectionCompleted, setConnectionCompleted] = useState(false);
    const headerTitle = translate('workspace.companyCards.addCards');
    const onImportPlaidAccounts = useImportPersonalPlaidAccounts();
    const newCards = useGetNewPersonalCards();
    const {shouldPromptAdminAboutCompanyCards, isPromptBlocking, promptAdminAboutCompanyCards} = usePromptAdminAboutCompanyCards();
    const plaidAccountsCount = addNewCard?.data?.plaidAccounts?.length ?? 0;
    const isNewCardError = !isEmptyObject(addNewCard?.errors);
    const errorMessage = getLatestErrorMessage(addNewCard) || undefined;

    const renderLoading = () => <LoadingIndicator />;

    const handleBackButtonPress = () => {
        setAddNewPersonalCardStepAndData({step: CONST.PERSONAL_CARDS.STEP.SELECT_BANK});
    };

    useEffect(() => {
        if (!url && !isPlaid) {
            return;
        }

        if (isNewCardError) {
            return;
        }

        if (newCards.length > 0 && !isNewCardError) {
            if (shouldPromptAdminAboutCompanyCards(newCards.length)) {
                promptAdminAboutCompanyCards(newCards);
                return;
            }
            if (isPromptBlocking) {
                return;
            }
            setAddNewPersonalCardStepAndData({
                step: CONST.PERSONAL_CARDS.STEP.SUCCESS,
            });
        }
        if (isPlaid) {
            if (shouldPromptAdminAboutCompanyCards(plaidAccountsCount)) {
                promptAdminAboutCompanyCards();
                return;
            }
            if (isPromptBlocking) {
                return;
            }
            onImportPlaidAccounts();
        }
    }, [url, isPlaid, onImportPlaidAccounts, newCards, isNewCardError, isPromptBlocking, plaidAccountsCount, promptAdminAboutCompanyCards, shouldPromptAdminAboutCompanyCards]);

    const checkIfConnectionCompleted = (navState: WebViewNavigation) => {
        if (!navState.url.includes(ROUTES.BANK_CONNECTION_COMPLETE)) {
            return;
        }
        setConnectionCompleted(true);
    };

    return (
        <ScreenWrapper
            testID="BankConnection"
            shouldShowOfflineIndicator={false}
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={headerTitle}
                onBackButtonPress={handleBackButtonPress}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                {!!url && !isConnectionCompleted && !isPlaid && !isNewCardError && (
                    <WebView
                        ref={webViewRef}
                        source={{
                            uri: url,
                            headers: {
                                Cookie: `authToken=${authToken}`,
                            },
                        }}
                        userAgent={getUAForWebView()}
                        incognito
                        onNavigationStateChange={checkIfConnectionCompleted}
                        startInLoadingState
                        renderLoading={renderLoading}
                    />
                )}
                {(isConnectionCompleted || isPlaid) && !isNewCardError && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={styles.flex1}
                    />
                )}
                {isNewCardError && <PersonalCardsErrorConfirmation errorMessage={errorMessage} />}
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default BankConnection;
