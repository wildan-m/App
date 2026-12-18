/** Spacing, pending state and server errors shared by every field edited in place on a workspace detail page */
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {OfflineWithFeedbackProps} from '@components/OfflineWithFeedback';

import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';

import React from 'react';

type InlineFieldWrapperProps = Pick<OfflineWithFeedbackProps, 'pendingAction' | 'errors'> & {
    /** Dismisses the server error shown under the field */
    onCloseErrors?: () => void;

    /** The field */
    children: ReactNode;
};

function InlineFieldWrapper({pendingAction, errors, onCloseErrors, children}: InlineFieldWrapperProps) {
    const styles = useThemeStyles();

    return (
        <OfflineWithFeedback
            pendingAction={pendingAction}
            errors={errors}
            onClose={onCloseErrors}
            style={[styles.mh5, styles.mv2]}
        >
            {children}
        </OfflineWithFeedback>
    );
}

export default InlineFieldWrapper;
export type {InlineFieldWrapperProps};
