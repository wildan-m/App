import {act, renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';
import usePreservedReceiptSource from '@hooks/usePreservedReceiptSource';

import ReceiptStorage from '@libs/ReceiptStorage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_ID = '111';
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
const LOCAL_SOURCE = 'file:///receipts/scan.jpg';
const ORIGINAL_SOURCE = 'https://www.expensify.com/receipts/w_original.jpg';
const REPLACED_SOURCE = 'https://www.expensify.com/receipts/w_replaced.jpg';

const scannedTransaction: Transaction = {
    ...createRandomTransaction(1),
    transactionID: TRANSACTION_ID,
    receipt: {source: LOCAL_SOURCE, localSource: LOCAL_SOURCE, filename: 'scan.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
};

function renderPreservedReceiptSource(shouldUpdateTransaction?: boolean) {
    return renderHook(() => {
        const [transaction] = useOnyx(TRANSACTION_KEY);
        return {transaction, source: usePreservedReceiptSource(transaction, shouldUpdateTransaction)};
    });
}

async function mergeServerReceipt(source: string, receiptID: number) {
    await act(async () => {
        await Onyx.merge(TRANSACTION_KEY, {receipt: {source, receiptID}});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('usePreservedReceiptSource', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        ReceiptStorage.retain(LOCAL_SOURCE);
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(TRANSACTION_KEY, scannedTransaction);
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps the local file when the upload of the same receipt completes', async () => {
        // Given a scan that is still uploading, which has no remote receipt to compare with yet
        const {result} = renderPreservedReceiptSource();
        await waitForBatchedUpdatesWithAct();
        expect(result.current.source).toBe(LOCAL_SOURCE);
        expect(result.current.transaction?.receipt?.localSourcePairedWith).toBeUndefined();

        // When the server returns its copy of that receipt
        await mergeServerReceipt(ORIGINAL_SOURCE, 1);

        // Then the preview keeps the local file, so it does not reload, and remembers which remote receipt the file matches
        expect(result.current.source).toBe(LOCAL_SOURCE);
        expect(result.current.transaction?.receipt?.localSourcePairedWith).toBe(ORIGINAL_SOURCE);
    });

    it('drops the local file when another device replaces the receipt', async () => {
        // Given an uploaded scan whose local file is paired with the remote receipt
        const {result} = renderPreservedReceiptSource();
        await mergeServerReceipt(ORIGINAL_SOURCE, 1);
        expect(result.current.source).toBe(LOCAL_SOURCE);

        // When an admin replaces the receipt, and the server update leaves the client-only fields alone
        await mergeServerReceipt(REPLACED_SOURCE, 2);

        // Then the local file is no longer shown or stored, because it is a photo of the old receipt
        expect(result.current.source).toBeUndefined();
        expect(result.current.transaction?.receipt?.source).toBe(REPLACED_SOURCE);
        expect(result.current.transaction?.receipt?.localSource).toBeUndefined();
        expect(result.current.transaction?.receipt?.localSourcePairedWith).toBeUndefined();
    });

    it('drops the local file when the receipt was replaced while no preview was mounted', async () => {
        // Given a paired scan whose preview was closed
        const firstView = renderPreservedReceiptSource();
        await mergeServerReceipt(ORIGINAL_SOURCE, 1);
        firstView.unmount();

        // When the receipt is replaced and the preview is opened again
        await mergeServerReceipt(REPLACED_SOURCE, 2);
        const {result} = renderPreservedReceiptSource();
        await waitForBatchedUpdatesWithAct();

        // Then the stored pairing still reveals the replacement
        expect(result.current.source).toBeUndefined();
    });

    it('hides a stale local file without writing when the transaction is not the stored one', async () => {
        // Given a stale local file on a transaction the caller combined from two expenses
        await act(async () => {
            await Onyx.merge(TRANSACTION_KEY, {receipt: {source: REPLACED_SOURCE, localSourcePairedWith: ORIGINAL_SOURCE}});
        });

        // When the hook is told not to update the transaction
        const {result} = renderPreservedReceiptSource(false);
        await waitForBatchedUpdatesWithAct();

        // Then the old file is hidden, but the stored expense is left alone because the receipt may belong to another one
        expect(result.current.source).toBeUndefined();
        expect(result.current.transaction?.receipt?.localSource).toBe(LOCAL_SOURCE);
    });
});
