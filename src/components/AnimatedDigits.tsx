/**
 * Text that rolls changed digits like an odometer when its formatted value changes while mounted.
 * The first render, and every render with reduced motion on, draws the value as plain text, so
 * appearing content and accessibility behave exactly like a regular Text.
 */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import type {TextVariant} from '@styles/typography';
import {textVariants} from '@styles/typography';

import type {StyleProp, TextStyle} from 'react-native';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';

/** How long one digit's roll takes */
const ROLL_DURATION = 500;

/** Gap between one changed digit starting and the next one to its left */
const DIGIT_STAGGER = 40;

/** Fallback cross-fade, used when the value gained or lost characters */
const FADE_DURATION = 500;

/** How far the fading values slide */
const FADE_SLIDE_DISTANCE = 6;

const EASING = Easing.inOut(Easing.ease);

type RollSegment = {type: 'static'; char: string} | {type: 'roll'; fromChar: string; toChar: string; delay: number};

type AnimationPlan = {key: number; type: 'roll'; segments: RollSegment[]; isUp: boolean; totalDuration: number} | {key: number; type: 'fade'; from: string; totalDuration: number};

type AnimatedDigitsProps = {
    /** The formatted value to show, e.g. "$301,249.91" or "348 expenses · $865.66 per expense" */
    value: string;

    variant?: TextVariant;

    color?: string;

    style?: StyleProp<TextStyle>;

    /** Milliseconds the whole animation waits before starting, so secondary values follow the main one */
    startDelay?: number;

    /** Hides the value from accessibility, for values a parent already labels */
    'aria-hidden'?: boolean;
};

function isDigit(char: string): boolean {
    return char >= '0' && char <= '9';
}

/** Compares the values by their digits alone, so "$1,024.50" and "$987.60" compare as 102450 and 98760 */
function isValueIncreasing(from: string, to: string): boolean {
    const fromDigits = from.replace(/[^0-9]/g, '');
    const toDigits = to.replace(/[^0-9]/g, '');
    const length = Math.max(fromDigits.length, toDigits.length);
    return toDigits.padStart(length, '0') > fromDigits.padStart(length, '0');
}

/** The digits a roll passes through, first to last, wrapping through 9 or 0 in the roll's direction */
function buildDigitSequence(fromChar: string, toChar: string, isUp: boolean): string[] {
    const sequence = [fromChar];
    let current = Number(fromChar);
    const target = Number(toChar);
    while (current !== target) {
        current = isUp ? (current + 1) % 10 : (current + 9) % 10;
        sequence.push(String(current));
    }
    return sequence;
}

function buildPlan(from: string, to: string, startDelay: number, key: number): AnimationPlan {
    const fadePlan: AnimationPlan = {key, type: 'fade', from, totalDuration: startDelay + FADE_DURATION};
    // A value that gained or lost characters fades and slides instead of rolling
    if (from.length !== to.length) {
        return fadePlan;
    }
    const changedIndices: number[] = [];
    for (let index = 0; index < to.length; index++) {
        if (from[index] === to[index]) {
            continue;
        }
        // A changed character that isn't a digit on both sides (currency symbol, separator, a word) can't roll
        if (!isDigit(from[index]) || !isDigit(to[index])) {
            return fadePlan;
        }
        changedIndices.push(index);
    }
    if (changedIndices.length === 0) {
        return fadePlan;
    }
    const isUp = isValueIncreasing(from, to);
    // Changed digits start from the right, each one DIGIT_STAGGER after the one before it
    const delayByIndex = new Map<number, number>();
    for (const [order, index] of [...changedIndices].reverse().entries()) {
        delayByIndex.set(index, startDelay + order * DIGIT_STAGGER);
    }
    const segments: RollSegment[] = [...to].map((char, index) => {
        const delay = delayByIndex.get(index);
        return delay === undefined ? {type: 'static', char} : {type: 'roll', fromChar: from[index], toChar: char, delay};
    });
    return {key, type: 'roll', segments, isUp, totalDuration: startDelay + (changedIndices.length - 1) * DIGIT_STAGGER + ROLL_DURATION};
}

type SegmentTextProps = {
    variant?: TextVariant;
    color?: string;
    style?: StyleProp<TextStyle>;
};

function RollingDigit({
    fromChar,
    toChar,
    isUp,
    delay,
    lineHeight,
    variant,
    color,
    style,
}: SegmentTextProps & {fromChar: string; toChar: string; isUp: boolean; delay: number; lineHeight: number}) {
    const styles = useThemeStyles();
    const progress = useSharedValue(0);
    const [fromWidth, setFromWidth] = useState<number | undefined>(undefined);
    const [toWidth, setToWidth] = useState<number | undefined>(undefined);
    const sequence = buildDigitSequence(fromChar, toChar, isUp);
    const steps = sequence.length - 1;

    useEffect(() => {
        progress.set(withDelay(delay, withTiming(1, {duration: ROLL_DURATION, easing: EASING})));
    }, [delay, progress]);

    const columnStyle = useAnimatedStyle(() => ({
        transform: [{translateY: -progress.get() * steps * lineHeight}],
    }));
    // The digit's space eases between the old and new glyph's own widths, so neighbors shift smoothly
    const containerStyle = useAnimatedStyle(() => {
        if (fromWidth === undefined || toWidth === undefined) {
            return {};
        }
        return {width: fromWidth + (toWidth - fromWidth) * progress.get()};
    });

    return (
        <Animated.View style={[{height: lineHeight}, styles.overflowHidden, containerStyle]}>
            <Animated.View style={columnStyle}>
                {sequence.map((char, index) => (
                    <Text
                        // eslint-disable-next-line react/no-array-index-key -- the sequence can repeat a digit, and it never reorders
                        key={index}
                        variant={variant}
                        color={color}
                        style={style}
                    >
                        {char}
                    </Text>
                ))}
            </Animated.View>
            <Text
                variant={variant}
                color={color}
                style={[style, styles.pAbsolute, styles.opacity0]}
                onLayout={(event) => setFromWidth(event.nativeEvent.layout.width)}
            >
                {fromChar}
            </Text>
            <Text
                variant={variant}
                color={color}
                style={[style, styles.pAbsolute, styles.opacity0]}
                onLayout={(event) => setToWidth(event.nativeEvent.layout.width)}
            >
                {toChar}
            </Text>
        </Animated.View>
    );
}

function FadeSwapValue({from, to, delay, variant, color, style}: SegmentTextProps & {from: string; to: string; delay: number}) {
    const styles = useThemeStyles();
    const progress = useSharedValue(0);

    useEffect(() => {
        progress.set(withDelay(delay, withTiming(1, {duration: FADE_DURATION, easing: EASING})));
    }, [delay, progress]);

    const incomingStyle = useAnimatedStyle(() => ({
        opacity: progress.get(),
        transform: [{translateY: FADE_SLIDE_DISTANCE * (1 - progress.get())}],
    }));
    const outgoingStyle = useAnimatedStyle(() => ({
        opacity: 1 - progress.get(),
        transform: [{translateY: -FADE_SLIDE_DISTANCE * progress.get()}],
    }));

    return (
        <View>
            <Animated.View style={incomingStyle}>
                <Text
                    variant={variant}
                    color={color}
                    style={style}
                >
                    {to}
                </Text>
            </Animated.View>
            <Animated.View style={[styles.pAbsolute, outgoingStyle]}>
                <Text
                    variant={variant}
                    color={color}
                    style={style}
                >
                    {from}
                </Text>
            </Animated.View>
        </View>
    );
}

function AnimatedDigits({value, variant, color, style, startDelay = 0, 'aria-hidden': ariaHidden}: AnimatedDigitsProps) {
    const styles = useThemeStyles();
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    const [state, setState] = useState<{text: string; plan: AnimationPlan | null; counter: number}>({text: value, plan: null, counter: 0});

    // Derived-state adjustment: a value that changed while mounted starts an animation from what is on screen.
    // An update that lands mid-animation replans from the running animation's target, so it never restarts from the old value.
    if (value !== state.text) {
        setState((previous) => ({
            text: value,
            plan: isReducedMotionEnabled ? null : buildPlan(previous.text, value, startDelay, previous.counter + 1),
            counter: previous.counter + 1,
        }));
    }

    // Settle back to plain text once the animation has played out
    const plan = state.plan;
    useEffect(() => {
        if (!plan) {
            return;
        }
        const timeout = setTimeout(() => {
            setState((previous) => (previous.plan === plan ? {...previous, plan: null} : previous));
        }, plan.totalDuration);
        return () => clearTimeout(timeout);
    }, [plan]);

    if (!plan || isReducedMotionEnabled) {
        return (
            <Text
                variant={variant}
                color={color}
                style={style}
                aria-hidden={ariaHidden}
            >
                {state.text}
            </Text>
        );
    }

    if (plan.type === 'fade') {
        return (
            <FadeSwapValue
                key={plan.key}
                from={plan.from}
                to={state.text}
                delay={startDelay}
                variant={variant}
                color={color}
                style={style}
            />
        );
    }

    return (
        <View
            style={styles.flexRow}
            accessible={!ariaHidden}
            accessibilityLabel={ariaHidden ? undefined : state.text}
            aria-hidden={ariaHidden}
        >
            {plan.segments.map((segment, index) =>
                segment.type === 'static' ? (
                    <Text
                        // eslint-disable-next-line react/no-array-index-key -- segments map 1:1 onto the value's character positions
                        key={`${plan.key}-${index}`}
                        variant={variant}
                        color={color}
                        style={style}
                        aria-hidden
                    >
                        {segment.char}
                    </Text>
                ) : (
                    <RollingDigit
                        // eslint-disable-next-line react/no-array-index-key -- segments map 1:1 onto the value's character positions
                        key={`${plan.key}-${index}`}
                        fromChar={segment.fromChar}
                        toChar={segment.toChar}
                        isUp={plan.isUp}
                        delay={segment.delay}
                        lineHeight={textVariants[variant ?? 'text'].lineHeight}
                        variant={variant}
                        color={color}
                        style={style}
                    />
                ),
            )}
        </View>
    );
}

export default AnimatedDigits;
export type {AnimatedDigitsProps};
