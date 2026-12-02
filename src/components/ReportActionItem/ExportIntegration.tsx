import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetailsWithoutSnapshots} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToAndOpenChildReport} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getParticipantsPersonalDetails} from '@libs/PersonalDetailsUtils';
import {getExportIntegrationActionFragments, getExportIntegrationMessageHTML, getOriginalMessage, hasReasoning, shouldListExportedCompanyCardExpenses} from '@libs/ReportActionsUtils';

import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {personalDetailsListSelector} from '@src/selectors/PersonalDetails';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {getStableReportSelector} from '@selectors/Report';
/* eslint-disable react/no-array-index-key */
import React from 'react';
import {View} from 'react-native';

import ExportedCompanyCardExpenses from './ExportedCompanyCardExpenses';

type ExportIntegrationProps = {
    action: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>>;

    /** Original report from which the given reportAction is first created */
    originalReport: OnyxEntry<Report>;

    /** Whether the action renders as the parent action of the thread being displayed */
    isThreadReportParentAction?: boolean;
};

function ExportIntegration({action, originalReport, isThreadReportParentAction = false}: ExportIntegrationProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(action?.childReportID)}`);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`, {selector: getStableReportSelector});
    const participantAccountIDs = [currentUserAccountID, Number(action?.actorAccountID)];
    const [personalDetails] = useAllPersonalDetailsWithoutSnapshots(personalDetailsListSelector(participantAccountIDs));
    const selectableStyle = !canUseTouchScreen() || !shouldUseNarrowLayout ? styles.userSelectText : styles.userSelectNone;
    const integrationName = getOriginalMessage(action)?.label;
    const shouldShowExportedExpenses = isThreadReportParentAction && shouldListExportedCompanyCardExpenses(action);

    const openExportedExpensesThread = () => {
        if (!action) {
            return;
        }
        const participantsPersonalDetails = getParticipantsPersonalDetails(participantAccountIDs, personalDetails);
        navigateToAndOpenChildReport(childReport, action, originalReport, currentUserAccountID, introSelected, participantsPersonalDetails, isSelfTourViewed, conciergeChat);
    };

    if (hasReasoning(action)) {
        // Omit the period inside the expense link because AskToExplain supplies it.
        const message = getExportIntegrationMessageHTML(translate, action, integrationName, true);
        return (
            <ReportActionItemMessageWithExplain
                message={message}
                action={action}
                childReport={childReport}
                originalReport={originalReport}
            />
        );
    }

    const fragments = getExportIntegrationActionFragments(translate, action, integrationName);

    const message = (
        <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.flexWrap]}>
            {fragments.map((fragment, index) => {
                if (fragment.shouldOpenExportedExpensesThread) {
                    return (
                        <TextLink
                            key={index}
                            onPress={openExportedExpensesThread}
                            sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.MESSAGE_LINK}
                        >
                            {fragment.text}{' '}
                        </TextLink>
                    );
                }

                if (!fragment.url) {
                    return (
                        <Text
                            key={index}
                            style={[styles.chatItemMessage, styles.colorMuted, selectableStyle]}
                        >
                            {fragment.text}{' '}
                        </Text>
                    );
                }

                return (
                    <TextLink
                        key={index}
                        href={fragment.url}
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.MESSAGE_LINK}
                    >
                        {fragment.text}{' '}
                    </TextLink>
                );
            })}
        </View>
    );

    if (!shouldShowExportedExpenses) {
        return message;
    }

    return (
        <View style={styles.flex1}>
            {message}
            <ExportedCompanyCardExpenses action={action} />
        </View>
    );
}

export default ExportIntegration;
