import {renderHook, waitFor} from '@testing-library/react-native';

import useOptimisticDraftTransactions from '@hooks/useOptimisticDraftTransactions';

import {removeDraftTransactionsByIDs} from '@userActions/TransactionEdit';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import {validTransactionDraftIDsSelector, validTransactionDraftsSelector} from '@selectors/TransactionDraft';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const PARTIAL_DRAFT_ID = 'partialDraft';

function buildDraft(index: number, transactionID: string): Transaction {
    return {...createRandomTransaction(index), transactionID, currency: 'USD'};
}

describe('useOptimisticDraftTransactions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => Onyx.clear());

    it('ignores a partial draft without a currency next to a single real draft', async () => {
        const realDraft = buildDraft(1, 'realDraft');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}realDraft`, realDraft);
        // A partial draft only has the fields that were merged into a removed key
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${PARTIAL_DRAFT_ID}`, {isFromFloatingActionButton: true});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useOptimisticDraftTransactions(realDraft));

        await waitFor(() => {
            expect(result.current[1]).toHaveLength(2);
        });
        expect(result.current[0]).toEqual([realDraft]);
        expect(result.current[0].every((transaction) => !!transaction.currency)).toBe(true);
    });

    it('keeps every initialized draft when there are several', async () => {
        const firstDraft = buildDraft(1, 'firstDraft');
        const secondDraft = buildDraft(2, 'secondDraft');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}firstDraft`, firstDraft);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}secondDraft`, secondDraft);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${PARTIAL_DRAFT_ID}`, {isFromFloatingActionButton: true});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useOptimisticDraftTransactions(firstDraft));

        await waitFor(() => {
            expect(result.current[1]).toHaveLength(3);
        });
        expect(result.current[0]).toHaveLength(2);
        expect(result.current[0]).toEqual(expect.arrayContaining([firstDraft, secondDraft]));
    });
});

describe('TransactionDraft selectors', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => Onyx.clear());

    it('returns the key-derived ID for a draft without a transactionID field', () => {
        const realDraft = buildDraft(1, 'realDraft');
        const drafts = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}realDraft`]: realDraft,
            [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${PARTIAL_DRAFT_ID}`]: {isFromFloatingActionButton: true} as Transaction,
        };

        expect(validTransactionDraftIDsSelector(drafts)).toEqual(['realDraft', PARTIAL_DRAFT_ID]);
        expect(Object.keys(validTransactionDraftsSelector(drafts))).toEqual(['realDraft', PARTIAL_DRAFT_ID]);
    });

    it('lets the post-submit cleanup remove a partial draft', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}realDraft`, buildDraft(1, 'realDraft'));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${PARTIAL_DRAFT_ID}`, {isFromFloatingActionButton: true});
        await waitForBatchedUpdates();

        removeDraftTransactionsByIDs(validTransactionDraftIDsSelector(await Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT)));
        await waitForBatchedUpdates();

        const remainingDrafts = await Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);
        expect(Object.values(remainingDrafts ?? {}).filter(Boolean)).toHaveLength(0);
    });
});
