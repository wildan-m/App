/**
 * Grows the card by its child note's height when the note appears, and shrinks it back when the note goes away,
 * so the cards beneath move smoothly instead of jumping by a full line. Appearing with the card (first load)
 * and reduced motion render the note in place with no animation.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

const EASING = Easing.inOut(Easing.ease);

type InsightsCollapsibleNoteProps = {
    /** Whether the note has data to show. A flip while mounted animates the card's height. */
    isShown: boolean;

    children: ReactNode;
};

function InsightsCollapsibleNote({isShown, children}: InsightsCollapsibleNoteProps) {
    const styles = useThemeStyles();
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    // The note's data is gone by the time it collapses, so the last shown content stays rendered while it shrinks
    const [cachedChildren, setCachedChildren] = useState<ReactNode>(isShown ? children : null);
    const [isCollapsing, setIsCollapsing] = useState(false);
    const [contentHeight, setContentHeight] = useState<number | null>(null);
    const progress = useSharedValue(isShown ? 1 : 0);
    const hasMountedRef = useRef(false);

    useEffect(() => {
        if (isShown) {
            setCachedChildren(children);
        }
    }, [isShown, children]);

    useEffect(() => {
        // Appearing together with the card is a first load, which doesn't animate
        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            return;
        }
        if (isReducedMotionEnabled) {
            progress.set(isShown ? 1 : 0);
            setIsCollapsing(false);
            return;
        }
        if (isShown) {
            setIsCollapsing(false);
            progress.set(withTiming(1, {duration: CONST.INSIGHTS.PUSHED_UPDATE_ANIMATION.NOTE_DURATION, easing: EASING}));
            return;
        }
        setIsCollapsing(true);
        progress.set(
            withTiming(0, {duration: CONST.INSIGHTS.PUSHED_UPDATE_ANIMATION.NOTE_DURATION, easing: EASING}, () => {
                scheduleOnRN(setIsCollapsing, false);
            }),
        );
    }, [isShown, isReducedMotionEnabled, progress]);

    const animatedStyle = useAnimatedStyle(() => {
        if (contentHeight === null) {
            return {opacity: progress.get()};
        }
        return {opacity: progress.get(), height: progress.get() * contentHeight};
    });

    if (!isShown && !isCollapsing) {
        return null;
    }
    const content = isShown ? children : cachedChildren;
    if (isReducedMotionEnabled) {
        // eslint-disable-next-line react/jsx-no-useless-fragment -- wraps a ReactNode into a returnable element
        return <>{content}</>;
    }

    return (
        <Animated.View style={[styles.overflowHidden, animatedStyle]}>
            <View onLayout={(event) => setContentHeight(event.nativeEvent.layout.height)}>{content}</View>
        </Animated.View>
    );
}

export default InsightsCollapsibleNote;
