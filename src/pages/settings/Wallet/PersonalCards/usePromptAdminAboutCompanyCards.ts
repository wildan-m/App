import {ModalActions} from '@components/Modal/Global/ModalContext';

import useActiveAdminPolicies from '@hooks/useActiveAdminPolicies';
import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import Navigation from '@navigation/Navigation';

import {deletePersonalCard} from '@userActions/Card';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Card} from '@src/types/onyx';

import {useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type PromptState = 'idle' | 'pending' | 'continue' | 'redirected';

/**
 * Confirmation prompt shown to workspace admins when a single personal card connection is about to add
 * two or more cards — a strong signal that they are importing company cards. Lets the admin either keep
 * adding the cards as personal cards or go to Company Cards and reconnect there.
 *
 * The prompt is state-driven so the caller's effect can safely re-run while the modal is open:
 * - `shouldPromptAdminAboutCompanyCards` is true only before the prompt was ever shown,
 * - `isPromptBlocking` is true while the modal is open and after the admin chose Company Cards,
 * - once the admin chooses to continue, both become false and the caller proceeds as usual.
 */
export default function usePromptAdminAboutCompanyCards() {
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
    const hasSeenPersonalCardWarning = !!addNewCard?.data?.hasSeenPersonalCardWarning;
    const adminPolicies = useActiveAdminPolicies();
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();
    const [promptState, setPromptState] = useState<PromptState>('idle');
    const hasPromptedRef = useRef(false);

    /**
     * The prompt only applies when the user admins a workspace, the connection is adding two or more
     * cards, and the "Is this a personal card?" warning wasn't already shown during this attempt.
     */
    const shouldPromptAdminAboutCompanyCards = (cardCount: number) => adminPolicies.length > 0 && cardCount >= 2 && !hasSeenPersonalCardWarning && promptState === 'idle';

    const isPromptBlocking = promptState === 'pending' || promptState === 'redirected';

    const navigateToCompanyCards = () => {
        const adminPolicyID = adminPolicies.length === 1 ? adminPolicies.at(0)?.id : undefined;
        if (adminPolicyID) {
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(adminPolicyID));
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACES_LIST.route);
    };

    const removeImportedCards = async (cards: Card[]) => {
        // The cards were imported moments ago, so the one-shot reads below only serve to clean up any
        // transactions the import may have already scraped onto open reports.
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- one-shot read in a modal callback, no Search snapshot involved
        const allTransactions = await Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION);
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- one-shot read in a modal callback, no Search snapshot involved
        const allReports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
        for (const card of cards) {
            deletePersonalCard({cardID: card.cardID, card, allTransactions, allReports});
        }
    };

    /**
     * Shows the prompt. When the admin chooses Company Cards, the given already-imported cards (if any)
     * are removed and the admin is routed there to reconnect the feed; otherwise the state unblocks and
     * the caller proceeds with the personal card import.
     */
    const promptAdminAboutCompanyCards = (importedCards?: Card[]) => {
        if (hasPromptedRef.current) {
            return;
        }
        hasPromptedRef.current = true;
        setPromptState('pending');
        showConfirmModal({
            title: translate('personalCard.multipleCardsTitle'),
            prompt: translate('personalCard.multipleCardsPrompt'),
            buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
            confirmText: translate('personalCard.goToCompanyCards'),
            cancelText: translate('personalCard.addAsPersonalCards'),
        }).then(async (result) => {
            if (result.action !== ModalActions.CONFIRM) {
                setPromptState('continue');
                return;
            }
            setPromptState('redirected');
            if (importedCards && importedCards.length > 0) {
                await removeImportedCards(importedCards);
            }
            navigateToCompanyCards();
        });
    };

    return {shouldPromptAdminAboutCompanyCards, isPromptBlocking, promptAdminAboutCompanyCards};
}
