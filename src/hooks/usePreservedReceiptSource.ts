/**
 * Picks the receipt file this device kept after a scan, so a preview doesn't reload once the server copy arrives.
 * The server never sends or clears that local copy. The hook remembers which remote receipt it belongs to and drops it
 * when another device replaces the receipt.
 */
import ReceiptStorage from '@libs/ReceiptStorage';
import {getRemoteReceiptSource, isPreservedReceiptStale} from '@libs/ReceiptUtils';

import {clearPreservedReceipt, pairPreservedReceipt} from '@userActions/IOU/Receipt';

import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

/**
 * @param shouldUpdateTransaction - false when `transaction` is not the stored one, so nothing is written under its ID
 * @returns the local file to show, or undefined when the server receipt should be shown
 */
function usePreservedReceiptSource(transaction: OnyxEntry<Transaction>, shouldUpdateTransaction = true): string | undefined {
    const transactionID = transaction?.transactionID;
    const receipt = transaction?.receipt;
    const isStale = isPreservedReceiptStale(receipt);
    const preservedSource = isStale ? undefined : ReceiptStorage.resolve(receipt?.localSource);
    const unpairedRemoteSource = preservedSource && !receipt?.localSourcePairedWith ? getRemoteReceiptSource(receipt) : undefined;

    useEffect(() => {
        if (!transactionID || !shouldUpdateTransaction) {
            return;
        }
        if (isStale) {
            clearPreservedReceipt(transactionID);
            return;
        }
        if (unpairedRemoteSource) {
            pairPreservedReceipt(transactionID, unpairedRemoteSource);
        }
    }, [transactionID, shouldUpdateTransaction, isStale, unpairedRemoteSource]);

    return preservedSource;
}

export default usePreservedReceiptSource;
