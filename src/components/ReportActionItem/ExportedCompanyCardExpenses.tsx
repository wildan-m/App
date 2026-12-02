import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import openExternalLink from '@libs/openExternalLink';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {getAmount, getCurrency, getMerchantOrDescription} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useState} from 'react';
import {View} from 'react-native';

type ExportedCompanyCardExpensesProps = {
    /** The export action whose original message maps each integration record to the exported transactions */
    action: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>>;
};

type ExportedCompanyCardExpenseRowProps = {
    /** ID of the exported transaction the row describes */
    transactionID: string;

    /** URL of the integration record that holds the exported transaction */
    url: string;
};

function ExportedCompanyCardExpenseRow({transactionID, url}: ExportedCompanyCardExpenseRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['NewWindow']);
    const {convertToDisplayString} = useCurrencyListActions();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

    if (!transaction) {
        return null;
    }

    const merchant = getMerchantOrDescription(transaction);
    const formattedAmount = convertToDisplayString(getAmount(transaction, true), getCurrency(transaction));

    return (
        <PressableWithFeedback
            onPress={() => openExternalLink(url)}
            role={CONST.ROLE.LINK}
            accessibilityLabel={`${merchant} ${formattedAmount}`}
            sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.EXPENSE_ROW}
        >
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.mt2]}>
                <Text
                    numberOfLines={1}
                    style={[styles.chatItemMessage, styles.flex1]}
                >
                    {merchant}
                </Text>
                <Text style={[styles.chatItemMessage, styles.ml2]}>{formattedAmount}</Text>
                <Icon
                    src={icons.NewWindow}
                    fill={theme.icon}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                    additionalStyles={styles.ml2}
                />
            </View>
        </PressableWithFeedback>
    );
}

/**
 * The list shown in a QuickBooks Online or Intuit Enterprise Suite export message's thread: one row per exported
 * company card expense, opening the integration record that holds it. Several rows can share a URL, since one
 * record can hold several expenses. The list shows the first rows and expands fully through the "Show all" row.
 */
function ExportedCompanyCardExpenses({action}: ExportedCompanyCardExpensesProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isExpanded, setIsExpanded] = useState(false);

    const originalMessage = getOriginalMessage(action);
    const nonReimbursableUrls = originalMessage?.nonReimbursableUrls ?? [];
    const nonReimbursableTransactionIDs = originalMessage?.nonReimbursableTransactionIDs ?? [];

    const rows = nonReimbursableUrls.flatMap((url, index) => (nonReimbursableTransactionIDs.at(index) ?? []).map((transactionID) => ({transactionID, url})));
    const visibleRows = isExpanded ? rows : rows.slice(0, CONST.EXPORTED_COMPANY_CARD_EXPENSES_PREVIEW_COUNT);

    return (
        <View>
            {visibleRows.map(({transactionID, url}) => (
                <ExportedCompanyCardExpenseRow
                    key={transactionID}
                    transactionID={transactionID}
                    url={url}
                />
            ))}
            {rows.length > visibleRows.length && (
                <PressableWithFeedback
                    onPress={() => setIsExpanded(true)}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={translate('report.actions.type.exportedToIntegration.showAllExpenses')}
                    sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.SHOW_ALL_EXPENSES}
                >
                    <Text style={[styles.link, styles.mt2]}>{translate('report.actions.type.exportedToIntegration.showAllExpenses')}</Text>
                </PressableWithFeedback>
            )}
        </View>
    );
}

export default ExportedCompanyCardExpenses;
