import getReturnValue from '@libs/getReturnValue';
import mergeRefs from '@libs/mergeRefs';

import CONST from '@src/CONST';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import type HoverableProps from './types';

type ActiveHoverableProps = Omit<HoverableProps, 'disabled'>;

function ActiveHoverable({onHoverIn, onHoverOut, shouldHandleScroll, isFocused = true, shouldFreezeCapture, children, ref}: ActiveHoverableProps) {
    const [isHovered, setIsHovered] = useState(false);
    const elementRef = useRef<HTMLElement | null>(null);
    const isScrollingRef = useRef(false);
    const isHoveredRef = useRef(false);
    const isVisibilityHidden = useRef(false);

    const updateIsHovered = (hovered: boolean) => {
        if (shouldFreezeCapture) {
            return;
        }

        isHoveredRef.current = hovered;
        isVisibilityHidden.current = false;

        if (shouldHandleScroll && isScrollingRef.current) {
            return;
        }

        setIsHovered(hovered);

        if (hovered) {
            onHoverIn?.();
        } else {
            onHoverOut?.();
        }
    };

    useEffect(() => {
        if (!shouldHandleScroll) {
            return;
        }

        const scrollingListener = DeviceEventEmitter.addListener(CONST.EVENTS.SCROLLING, (scrolling: boolean) => {
            isScrollingRef.current = scrolling;
            if (scrolling && isHoveredRef.current) {
                isHoveredRef.current = false;
                setIsHovered(false);
                onHoverOut?.();
            } else if (!scrolling && elementRef.current?.matches(':hover')) {
                isHoveredRef.current = true;
                setIsHovered(true);
                onHoverIn?.();
            }
        });

        return () => scrollingListener.remove();
    }, [shouldHandleScroll, onHoverIn, onHoverOut]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                isVisibilityHidden.current = true;
                setIsHovered(false);
            } else {
                isVisibilityHidden.current = false;
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, []);

    useEffect(() => {
        if (isFocused) {
            return;
        }
        setIsHovered(false);
    }, [isFocused]);

    // Keeps the DOM listeners stable while they still run the handler of the latest render.
    const updateIsHoveredRef = useRef(updateIsHovered);
    useLayoutEffect(() => {
        updateIsHoveredRef.current = updateIsHovered;
    });

    // React's onMouseEnter/onMouseLeave also follow portals rendered inside the child, which can strand the hover, so listen on the element itself.
    // Attaching from the ref keeps the listeners on the current element when the child replaces it.
    const trackElement = (element: HTMLElement | null) => {
        elementRef.current = element;
        if (!element) {
            return;
        }
        const handleMouseEnter = () => updateIsHoveredRef.current(true);
        const handleMouseLeave = () => updateIsHoveredRef.current(false);
        element.addEventListener('mouseenter', handleMouseEnter);
        element.addEventListener('mouseleave', handleMouseLeave);
        return () => {
            element.removeEventListener('mouseenter', handleMouseEnter);
            element.removeEventListener('mouseleave', handleMouseLeave);
            elementRef.current = null;
        };
    };

    const child = getReturnValue(children, isHovered);

    return (
        <child.type
            {...child.props}
            key={child.key}
            ref={mergeRefs(trackElement, ref, child.props.ref)}
        />
    );
}

export default ActiveHoverable;
