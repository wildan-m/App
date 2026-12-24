import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import type {ComponentRef, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports -- type only
import type {NativeScrollEvent, NativeSyntheticEvent, View} from 'react-native';
import type {AnimatedRef} from 'react-native-reanimated';

import {useRef} from 'react';
import {useAnimatedRef} from 'react-native-reanimated';

import type {KeyboardScrollable} from './useKeyboardDrivenScroll/types';

/**
 * Keeps a form's multiline input and the submit controls below it visible while the keyboard is open.
 *
 * The screen only shrinks for the keyboard, and Android's own scroll to the focused child runs once and stops as soon
 * as part of the input is visible, so the controls below the input stay behind the keyboard and the line being typed
 * slides behind it as the input grows. The form has to scroll itself instead: to the input on focus and when the
 * keyboard reopens for an input that kept focus, and back to it when typing grows it out of sight. The scroll stops at
 * the end of the content, so the submit controls below the input also stay in view when they fit.
 *
 * Pass the returned scroll view ref to the form with shouldScrollChildToFocus disabled, as the form scrolls to the
 * input itself and Android's own scroll would move the page a second time. Attach the container ref and the measure
 * callback to the view directly around the input, and the scroll callbacks to the input and the form.
 */
import useFocusWithoutPan from './useFocusWithoutPan';
import useKeyboardDrivenScroll from './useKeyboardDrivenScroll';
import useScrollOnKeyboardReopen from './useScrollOnKeyboardReopen';

type ScrollPosition = {
    offset: number;
    visibleHeight: number;
};

type MultilineInputKeyboardScroll = {
    /** Pass to the form provider, together with shouldScrollChildToFocus={false} */
    scrollViewRef: AnimatedRef<KeyboardScrollable>;

    /** Attach to the view directly around the multiline input */
    inputContainerRef: RefObject<ComponentRef<typeof View> | null>;

    /** Attach to the input container's onLayout so growth and moved content re-measure the scroll target */
    measureInputContainer: () => void;

    /** Attach to the form provider's onScroll */
    rememberScrollPosition: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    /** Attach to the input's onFocus */
    scrollToFocusedInput: () => void;

    /** Attach to the input's onBlur */
    resetScrollOnKeyboardReopen: () => void;

    /** Attach to the input's onValueChange */
    scrollToInputAfterChange: () => void;
};

/** Scrolls a form with the keyboard so its multiline input, and the submit controls below it when they fit, stay visible. */
function useMultilineInputKeyboardScroll(inputRef: RefObject<{isFocused: () => boolean} | null>, isActive = true): MultilineInputKeyboardScroll {
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const inputContainerRef = useRef<ComponentRef<typeof View> | null>(null);
    const inputTopOffsetRef = useRef(0);
    const inputHeightRef = useRef(0);
    const scrollPositionRef = useRef<ScrollPosition | undefined>(undefined);

    // The form scrolls to the input itself, so Safari mustn't pan the page too
    useFocusWithoutPan(inputRef, isActive);

    // The keyboard reopens for an input that kept focus, so a drag since that focus must not cancel the scroll
    const resetScrollOnKeyboardReopen = useScrollOnKeyboardReopen(inputRef, () => scrollWithKeyboard(inputTopOffsetRef.current, {shouldIgnoreEarlierDrag: true}), isActive);

    // The input can sit below other content inside a nested view, so its offset is measured against the scroll
    // content instead of being read from its own layout, which is relative to its direct parent only.
    const measureInputContainer = () => {
        const innerView = scrollViewRef.current?.getInnerViewRef?.();
        const container = inputContainerRef.current;
        if (!container || !innerView) {
            return;
        }
        container.measureLayout(innerView, (_x, y, _width, height) => {
            inputTopOffsetRef.current = y;
            inputHeightRef.current = height;
        });
    };

    const rememberScrollPosition = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollPositionRef.current = {offset: event.nativeEvent.contentOffset.y, visibleHeight: event.nativeEvent.layoutMeasurement.height};
    };

    // On iOS and Android, the keyboard covers the focused input unless the form scrolls to it. The scroll stops at the
    // end of the content, therefore the submit button below the input also stays in view when it fits.
    const scrollToFocusedInput = () => {
        // A genuine focus event already scrolls, so the corresponding keyboard show must not scroll again.
        resetScrollOnKeyboardReopen();
        scrollWithKeyboard(inputTopOffsetRef.current);
    };

    // Typing sends no new focus, so the first change after a scroll brings back an input that fits but is partly hidden
    const scrollToInputAfterChange = () => {
        const scrollPosition = scrollPositionRef.current;
        // Browsers already scroll the caret into view on typing, so a second scroll would make the page jump
        if (!scrollPosition || getPlatform() === CONST.PLATFORM.WEB) {
            return;
        }
        scrollPositionRef.current = undefined;
        const inputTop = inputTopOffsetRef.current;
        const inputBottom = inputTop + inputHeightRef.current;
        const isInputVisible = inputTop >= scrollPosition.offset && inputBottom <= scrollPosition.offset + scrollPosition.visibleHeight;
        // An input taller than the screen can't fit, and scrolling to its top would hide the line being typed
        const canInputFit = inputHeightRef.current <= scrollPosition.visibleHeight;
        if (isInputVisible || !canInputFit) {
            return;
        }
        scrollWithKeyboard(inputTop, {shouldIgnoreEarlierDrag: true});
    };

    return {scrollViewRef, inputContainerRef, measureInputContainer, rememberScrollPosition, scrollToFocusedInput, resetScrollOnKeyboardReopen, scrollToInputAfterChange};
}

export default useMultilineInputKeyboardScroll;
