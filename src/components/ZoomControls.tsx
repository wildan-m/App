import Button from '@components/Button';
import Tooltip from '@components/Tooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type ZoomControlsProps = {
    /** Callback to zoom in one step */
    onZoomIn: () => void;

    /** Callback to zoom out one step */
    onZoomOut: () => void;

    /** Whether the content is already at its maximum zoom level */
    isZoomInDisabled: boolean;

    /** Whether the content is already at its minimum zoom level */
    isZoomOutDisabled: boolean;
};

/** Floating zoom controls overlaid on an attachment viewer, stepping the zoom level down or up */
function ZoomControls({onZoomIn, onZoomOut, isZoomInDisabled, isZoomOutDisabled}: ZoomControlsProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Minus', 'Plus']);
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <View style={styles.zoomControls}>
            <Tooltip text={translate('common.zoomOut')}>
                <Button
                    size={CONST.BUTTON_SIZE.SMALL}
                    innerStyles={styles.arrowIcon}
                    isDisabled={isZoomOutDisabled}
                    onPress={onZoomOut}
                    sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_CAROUSEL.ZOOM_OUT_BUTTON}
                >
                    <Button.Icon
                        src={icons.Minus}
                        fill={theme.text}
                        hoverFill={theme.text}
                    />
                </Button>
            </Tooltip>
            <Tooltip text={translate('common.zoomIn')}>
                <Button
                    size={CONST.BUTTON_SIZE.SMALL}
                    innerStyles={styles.arrowIcon}
                    isDisabled={isZoomInDisabled}
                    onPress={onZoomIn}
                    sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_CAROUSEL.ZOOM_IN_BUTTON}
                >
                    <Button.Icon
                        src={icons.Plus}
                        fill={theme.text}
                        hoverFill={theme.text}
                    />
                </Button>
            </Tooltip>
        </View>
    );
}

export default ZoomControls;
