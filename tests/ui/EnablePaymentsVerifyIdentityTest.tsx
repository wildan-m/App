import {act, render} from '@testing-library/react-native';

import Onfido from '@components/Onfido';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import EnablePaymentsPage from '@pages/EnablePayments/Wallet/EnablePayments';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createMock from '../utils/createMock';
import {getGlobalFetchMock} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockOnfidoMounted = jest.fn();

jest.mock('@components/Onfido', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    return jest.fn(() => {
        useEffect(() => {
            mockOnfidoMounted();
        }, []);
        return null;
    });
});
jest.mock('@components/PlaidLink', () => jest.fn(() => null));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));

type EnablePaymentsProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.ENABLE_PAYMENTS>;

const PROPS = createMock<EnablePaymentsProps>({route: {params: {page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.VERIFY_IDENTITY}}});

describe('Wallet VerifyIdentity', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it('does not start Onfido a second time after the identity check is submitted', async () => {
        // Given a wallet on the identity step with a token that is ready to use
        const mockFetch = createMock<MockFetch>(getGlobalFetchMock());
        global.fetch = mockFetch;
        mockFetch.mockAPICommand('VerifyIdentity', () => ({
            onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.USER_WALLET, value: {currentStep: CONST.WALLET.STEP.TERMS}}],
        }));
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: 1, email: 'test@test.com', authToken: 'token'},
                [ONYXKEYS.USER_WALLET]: {currentStep: CONST.WALLET.STEP.ONFIDO, tierName: CONST.WALLET.TIER_NAME.GOLD},
                // A payment method keeps the page from redirecting to the add bank account step
                [ONYXKEYS.FUND_LIST]: {card: {accountData: {additionalData: {isP2PDebitCard: true}}}},
                [ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA]: true,
                [ONYXKEYS.RAM_ONLY_WALLET_ONFIDO]: {sdkToken: 'sdk-token', applicantID: 'applicant', hasAcceptedPrivacyPolicy: true, isLoading: false},
            });
        });
        render(
            <EnablePaymentsPage
                route={PROPS.route}
                navigation={PROPS.navigation}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(mockOnfidoMounted).toHaveBeenCalledTimes(1);

        // When Onfido completes and the server moves the wallet to the next step, while this screen is still the one in the URL
        const onSuccess = jest.mocked(Onfido).mock.lastCall?.[0].onSuccess;
        await act(async () => {
            onSuccess?.({});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page moves on to the fees and terms step, and Onfido is not started again with the used token
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_ENABLE_PAYMENTS.getRoute({page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.FEES_AND_TERMS}), {forceReplace: true});
        expect(mockOnfidoMounted).toHaveBeenCalledTimes(1);
    });
});
