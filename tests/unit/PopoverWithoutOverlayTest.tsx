import {render} from '@testing-library/react-native';

import PopoverWithoutOverlay from '@components/PopoverWithoutOverlay';

import type {ComponentRef} from 'react';

import React, {createRef} from 'react';
import {View} from 'react-native';

const onModalShow = jest.fn();
const onModalHide = jest.fn();

function renderPopover(isVisible: boolean) {
    const anchorRef = createRef<ComponentRef<typeof View>>();
    const withoutOverlayRef = createRef<ComponentRef<typeof View>>();
    const getPopover = (visible: boolean) => (
        <PopoverWithoutOverlay
            isVisible={visible}
            onClose={() => {}}
            onModalShow={onModalShow}
            onModalHide={onModalHide}
            anchorPosition={{left: 0, top: 0}}
            anchorRef={anchorRef}
            withoutOverlayRef={withoutOverlayRef}
        >
            <View />
        </PopoverWithoutOverlay>
    );
    const {rerender} = render(getPopover(isVisible));
    return {setVisible: (visible: boolean) => rerender(getPopover(visible))};
}

describe('PopoverWithoutOverlay', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('does not run the hide callback when it mounts hidden', () => {
        // Given a popover that has never been shown
        // When it mounts hidden
        const {setVisible} = renderPopover(false);

        // Then nothing was hidden, so a caller's state is left alone
        expect(onModalHide).not.toHaveBeenCalled();

        // And showing it afterwards still does not report a hide
        setVisible(true);
        expect(onModalShow).toHaveBeenCalledTimes(1);
        expect(onModalHide).not.toHaveBeenCalled();
    });

    it('runs the hide callback once each time a shown popover hides', () => {
        // Given a visible popover
        const {setVisible} = renderPopover(true);

        // When it hides, shows and hides again
        setVisible(false);
        expect(onModalHide).toHaveBeenCalledTimes(1);
        setVisible(true);
        setVisible(false);

        // Then every real hide is reported once
        expect(onModalHide).toHaveBeenCalledTimes(2);
    });
});
