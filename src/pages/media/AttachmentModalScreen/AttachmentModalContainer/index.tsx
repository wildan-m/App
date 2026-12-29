import DismissibleBackdrop from '@components/DismissibleBackdrop';
import ScreenWrapper from '@components/ScreenWrapper';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isHTMLElement from '@libs/isHTMLElement';
import Navigation from '@libs/Navigation/Navigation';

import AttachmentModalBaseContent from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent';
import AttachmentStateContextProvider from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import type {AttachmentModalScreenType} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';

import {SafeString} from 'expensify-common';
import React, {useContext, useEffect} from 'react';
import {View} from 'react-native';

import type AttachmentModalContainerProps from './types';

function AttachmentModalContainer<Screen extends AttachmentModalScreenType>({contentProps, navigation, onShow, onClose}: AttachmentModalContainerProps<Screen>) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const attachmentsContext = useContext(AttachmentModalContext);
    const {windowWidth, windowHeight} = useWindowDimensions();
    // The viewer keeps the geometry it had as a centered modal, which is gated on raw screen width (desktop vs mobile web), not on shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const testID = typeof contentProps.source === 'string' ? contentProps.source : SafeString(contentProps.source);

    const {modalStyle, modalContainerStyle} = StyleUtils.getModalStyles({
        type: CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE,
        windowDimensions: {windowWidth, windowHeight, isSmallScreenWidth, shouldUseNarrowLayout, isInLandscapeMode},
    });

    const resetAttachmentModalAndClose = () => {
        attachmentsContext.setCurrentAttachment(undefined);
        onClose?.();
    };

    const closeScreen = () => {
        Navigation.dismissModal();
        resetAttachmentModalAndClose();
    };

    useEffect(() => {
        onShow?.();

        return () => {
            resetAttachmentModalAndClose?.();
        };
    }, [resetAttachmentModalAndClose, onShow]);

    return (
        <DismissibleBackdrop
            onDismiss={closeScreen}
            style={modalStyle}
        >
            <View style={[styles.defaultModalContainer, modalContainerStyle]}>
                <ScreenWrapper
                    navigation={navigation}
                    testID={`attachment-modal-${testID}`}
                    includePaddingTop={false}
                    includeSafeAreaPaddingBottom={false}
                    enableEdgeToEdgeBottomSafeAreaPadding
                    shouldEnableKeyboardAvoidingView={false}
                    focusTrapSettings={{
                        focusTrapOptions: {
                            initialFocus: () => {
                                const submitElement = contentProps.submitRef?.current;
                                if (!isHTMLElement(submitElement)) {
                                    return false;
                                }
                                return submitElement;
                            },
                        },
                    }}
                >
                    <AttachmentStateContextProvider>
                        <AttachmentModalBaseContent
                            {...contentProps}
                            onClose={closeScreen}
                        />
                    </AttachmentStateContextProvider>
                </ScreenWrapper>
            </View>
        </DismissibleBackdrop>
    );
}

export default AttachmentModalContainer;
