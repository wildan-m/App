/** Bill intake records creation and submission under the vendor or receiver rather than the person who created the bill. */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {PersonalDetails, Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';

/** Sender and receiver read from the bill or invoice */
type BillPayParticipants = {
    isInvoice: boolean;
    senderAccountID: number | undefined;
    receiverAccountID: number | undefined;
};

/** Participant details read from the creation or submission action */
type BillPayHistoryParticipant = {
    isCreatedAction: boolean;
    senderLogin: string | undefined;
    receiverLogin: string | undefined;
    receiverAccountID: number | undefined;
};

function isBillPayReport(report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    return report?.type === CONST.REPORT.UNSUPPORTED_TYPE.BILL || (report?.type === CONST.REPORT.TYPE.INVOICE && isInvoiceLinkedToBill);
}

function isBillPayHistoryAction(action: OnyxEntry<ReportAction>, report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    if (
        action?.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED &&
        action?.actionName !== CONST.REPORT.ACTIONS.TYPE.SUBMITTED &&
        action?.actionName !== CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED
    ) {
        return false;
    }
    return isBillPayReport(report, isInvoiceLinkedToBill);
}

// Bill Pay history replaces the stored creation and submission actors.
// Keep separate actor headers for these actions and the actions immediately before and after them.
function shouldKeepBillPayActorHeader(action: OnyxEntry<ReportAction>, previousAction: OnyxEntry<ReportAction>, report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    return isBillPayHistoryAction(action, report, isInvoiceLinkedToBill) || isBillPayHistoryAction(previousAction, report, isInvoiceLinkedToBill);
}

// The vendor owns the invoice, and bill intake submits it to the receiver. The receiver owns the bill, and Auth sends the
// invoice's owner as the bill's sender.
function getBillPayParticipants(report: OnyxEntry<Report>): BillPayParticipants {
    const isInvoice = report?.type === CONST.REPORT.TYPE.INVOICE;
    return {
        isInvoice,
        senderAccountID: isInvoice ? report?.ownerAccountID : report?.billSenderAccountID,
        receiverAccountID: isInvoice ? report?.managerID : report?.ownerAccountID,
    };
}

/** The account named by a Bill Pay history row: the sender for the creation, the receiver for the submission */
function getBillPayHistoryParticipantAccountID(participants: BillPayParticipants | undefined, historyParticipant: BillPayHistoryParticipant | undefined): number | undefined {
    if (historyParticipant?.isCreatedAction) {
        return participants?.senderAccountID;
    }
    return historyParticipant?.receiverAccountID ?? participants?.receiverAccountID;
}

/** The text of a Bill Pay history row, shared by the row and the copy action so they always match */
function getBillPayHistoryMessage({
    participants,
    historyParticipant,
    participantPersonalDetails,
    translate,
    formatPhoneNumber,
}: {
    participants: BillPayParticipants | undefined;
    historyParticipant: BillPayHistoryParticipant | undefined;
    participantPersonalDetails: PersonalDetails | undefined;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}): string {
    const isCreatedAction = historyParticipant?.isCreatedAction;

    // The API can omit names and logins from personal details for the other company. The submission already includes both emails.
    const participant = temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: participantPersonalDetails,
        defaultValue: formatPhoneNumber((isCreatedAction ? historyParticipant?.senderLogin : historyParticipant?.receiverLogin) ?? ''),
        translate,
        formatPhoneNumber,
    });

    if (isCreatedAction) {
        return participants?.isInvoice ? translate('billPay.invoiceCreated', {sender: participant}) : translate('billPay.billCreated', {sender: participant});
    }
    return participants?.isInvoice ? translate('billPay.invoiceSubmitted', {receiver: participant}) : translate('billPay.billSubmitted', {receiver: participant});
}

export {getBillPayHistoryMessage, getBillPayHistoryParticipantAccountID, getBillPayParticipants, isBillPayHistoryAction, isBillPayReport, shouldKeepBillPayActorHeader};
export type {BillPayHistoryParticipant, BillPayParticipants};
