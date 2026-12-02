/** Bills and their invoices name the vendor and receiver rather than describing an expense report submission. */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import {getBillPayHistoryMessage, getBillPayHistoryParticipantAccountID, getBillPayParticipants} from '@libs/BillPayReportActionUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import ONYXKEYS from '@src/ONYXKEYS';
import {getBillPayHistoryParticipantSelector} from '@src/selectors/ReportAction';
import type {PersonalDetails} from '@src/types/onyx';

import React from 'react';

type BillPayHistoryContentProps = {
    reportID: string | undefined;
    reportActionID: string;
};

function BillPayHistoryContent({reportID, reportActionID}: BillPayHistoryContentProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const [participants] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: getBillPayParticipants});
    const [historyParticipant] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (reportActions) => getBillPayHistoryParticipantSelector(reportActions, reportActionID),
    });

    const messageSelector = (personalDetails: PersonalDetails | undefined) =>
        getBillPayHistoryMessage({participants, historyParticipant, participantPersonalDetails: personalDetails, translate, formatPhoneNumber});
    const [message = ''] = usePersonalDetail(getBillPayHistoryParticipantAccountID(participants, historyParticipant), messageSelector);

    return <ReportActionItemBasicMessage message={message} />;
}

export default BillPayHistoryContent;
