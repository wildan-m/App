import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActiveHoverable from '@components/Hoverable/ActiveHoverable';

import type {HTMLAttributes, Ref} from 'react';

import React from 'react';

type HoverTargetProps = HTMLAttributes<HTMLElement> & {
    testID: string;
    element: HTMLElement;
    ref?: Ref<HTMLElement>;
};

/** Hands the hoverable a real DOM element, which the test renderer does not have. */
function HoverTarget({ref, element, ...props}: HoverTargetProps) {
    React.useImperativeHandle(ref, () => element, [element]);
    return React.createElement('hover-target', props);
}

function dispatch(element: HTMLElement, type: 'mouseenter' | 'mouseleave') {
    act(() => {
        element.dispatchEvent(new MouseEvent(type));
    });
}

describe('ActiveHoverable', () => {
    it('should keep the child props and refs while adding hover handling', () => {
        // Given a child with its own ref and mouse handler, and a ref passed to the hoverable
        const element = document.createElement('div');
        const childRef = React.createRef<HTMLElement>();
        const hoverableRef = React.createRef<HTMLElement>();
        const onChildMouseEnter = jest.fn();
        const onHoverIn = jest.fn();
        render(
            <ActiveHoverable
                ref={hoverableRef}
                onHoverIn={onHoverIn}
            >
                {(isHovered) => (
                    <HoverTarget
                        ref={childRef}
                        element={element}
                        testID={isHovered ? 'hovered' : 'idle'}
                        aria-label="Row"
                        onMouseEnter={onChildMouseEnter}
                    />
                )}
            </ActiveHoverable>,
        );

        // When the pointer enters the child's element
        dispatch(element, 'mouseenter');

        // Then the hover state reaches the child and both refs point at its element
        const hoveredChild = screen.getByTestId('hovered');
        expect(hoveredChild.props['aria-label']).toBe('Row');
        expect(onHoverIn).toHaveBeenCalledTimes(1);
        expect(childRef.current).toBe(element);
        expect(hoverableRef.current).toBe(element);

        // And the child's own React handler still runs, once
        fireEvent(hoveredChild, 'mouseEnter', {});
        expect(onChildMouseEnter).toHaveBeenCalledTimes(1);
    });

    it('should ignore React mouse events, which also follow portals rendered inside the child', () => {
        // Given a hoverable whose element the pointer is not over
        const element = document.createElement('div');
        const onHoverIn = jest.fn();
        render(
            <ActiveHoverable onHoverIn={onHoverIn}>
                {(isHovered) => (
                    <HoverTarget
                        element={element}
                        testID={isHovered ? 'hovered' : 'idle'}
                    />
                )}
            </ActiveHoverable>,
        );

        // When only React reports a mouseenter, as it does for a portaled menu
        fireEvent(screen.getByTestId('idle'), 'mouseEnter', {});

        // Then the child is not hovered
        expect(screen.getByTestId('idle')).toBeTruthy();
        expect(onHoverIn).not.toHaveBeenCalled();
    });

    it('should follow the element when the child replaces it', () => {
        // Given a hoverable whose child swaps its element without changing the hover handlers
        const firstElement = document.createElement('div');
        const secondElement = document.createElement('div');
        const onHoverIn = jest.fn();
        const renderWith = (element: HTMLElement) => (
            <ActiveHoverable onHoverIn={onHoverIn}>
                <HoverTarget
                    element={element}
                    testID="target"
                />
            </ActiveHoverable>
        );
        const {rerender} = render(renderWith(firstElement));
        rerender(renderWith(secondElement));

        // When the pointer enters the old element, then the new one
        dispatch(firstElement, 'mouseenter');
        expect(onHoverIn).not.toHaveBeenCalled();
        dispatch(secondElement, 'mouseenter');

        // Then only the new element drives the hover
        expect(onHoverIn).toHaveBeenCalledTimes(1);
    });

    it('should run the hover callbacks and freeze state of the latest render', () => {
        // Given a hovered child whose callbacks change and whose capture is then frozen
        const element = document.createElement('div');
        const staleHoverOut = jest.fn();
        const latestHoverOut = jest.fn();
        const renderWith = (onHoverOut: () => void, shouldFreezeCapture: boolean) => (
            <ActiveHoverable
                onHoverOut={onHoverOut}
                shouldFreezeCapture={shouldFreezeCapture}
            >
                <HoverTarget
                    element={element}
                    testID="target"
                />
            </ActiveHoverable>
        );
        const {rerender} = render(renderWith(staleHoverOut, false));
        dispatch(element, 'mouseenter');
        rerender(renderWith(latestHoverOut, true));

        // When the pointer leaves while frozen, nothing happens
        dispatch(element, 'mouseleave');
        expect(latestHoverOut).not.toHaveBeenCalled();

        // Then, once unfrozen, a leave runs the latest callback only
        rerender(renderWith(latestHoverOut, false));
        dispatch(element, 'mouseleave');
        expect(latestHoverOut).toHaveBeenCalledTimes(1);
        expect(staleHoverOut).not.toHaveBeenCalled();
    });
});
