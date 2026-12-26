import type {RefObject} from 'react';

/** Tracks which transaction is being checked, and when its IOU action was first found missing */
type MissingIOUActionCheck = {
    transactionID: string;
    startedAt: number;
};

/**
 * An expense without an IOU action is either a legacy one, or a new one whose IOU action has not reached this client yet.
 * Only a report load requested after the action was found missing can tell them apart, so request one load per transaction and wait for it.
 *
 * Call it from an effect that re-runs when `lastLoadRequestedAt` changes.
 *
 * @returns whether the server has confirmed that the IOU action does not exist
 */
function confirmMissingIOUAction(checkRef: RefObject<MissingIOUActionCheck | null>, transactionID: string, lastLoadRequestedAt: number | undefined, loadReport: () => void): boolean {
    if (checkRef.current?.transactionID !== transactionID) {
        // eslint-disable-next-line no-param-reassign -- the ref keeps the check between effect runs
        checkRef.current = {transactionID, startedAt: Date.now()};
        loadReport();
        return false;
    }

    return !!lastLoadRequestedAt && lastLoadRequestedAt >= checkRef.current.startedAt;
}

export default confirmMissingIOUAction;
export type {MissingIOUActionCheck};
