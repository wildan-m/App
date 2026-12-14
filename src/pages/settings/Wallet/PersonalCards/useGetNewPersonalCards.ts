import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardList} from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import {useEffect, useRef, useState} from 'react';

/**
 * Returns every card that was added (or re-imported) since the calling step mounted.
 * The card list is diffed against a snapshot frozen on the first render, because a single
 * bank connection can add several cards and they may arrive across separate Onyx updates.
 */
export default function useGetNewPersonalCards() {
    const [cardList = getEmptyObject<CardList>()] = useOnyx(ONYXKEYS.CARD_LIST);
    const [newCards, setNewCards] = useState<Card[]>([]);
    const initialCardListRef = useRef<Record<string, Card>>({});
    const isInitializedRef = useRef(false);

    useEffect(() => {
        if (!cardList) {
            return;
        }
        if (!isInitializedRef.current) {
            initialCardListRef.current = cardList;
            isInitializedRef.current = true;
            return;
        }

        // Find all cards that are either new or have a fresh import timestamp
        const latestChanges = Object.values(cardList).filter((card) => {
            const prev = initialCardListRef.current?.[card.cardID];
            return !prev || card.lastImportAttempt !== prev.lastImportAttempt;
        });

        if (latestChanges.length > 0) {
            setNewCards(latestChanges);
        }
    }, [cardList]);

    return newCards;
}
