import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection} from 'react-native-onyx';

// Derive the ID from the collection key, since a partially written draft may not have a transactionID field
const getTransactionIDFromDraftKey = (key: string) => key.slice(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT.length);

const validTransactionDraftsSelector = (drafts: OnyxCollection<Transaction>): Record<string, Transaction> =>
    Object.entries(drafts ?? {}).reduce<Record<string, Transaction>>((acc, [key, draft]) => {
        if (draft) {
            acc[getTransactionIDFromDraftKey(key)] = draft;
        }
        return acc;
    }, {});

const validTransactionDraftIDsSelector = (drafts: OnyxCollection<Transaction>): string[] =>
    Object.entries(drafts ?? {}).reduce<string[]>((acc, [key, draft]) => {
        if (draft) {
            acc.push(getTransactionIDFromDraftKey(key));
        }
        return acc;
    }, []);

export {validTransactionDraftsSelector, validTransactionDraftIDsSelector};
