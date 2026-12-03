import Button from '@components/Button';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {hasDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {getMostRecentActiveDEWApproveFailedAction} from '@libs/ReportActionsUtils';
import {shouldShowMarkAsDone} from '@libs/ReportUtils';

import variables from '@styles/variables';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions, ReportMetadata} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {css, useReducedMotion} from 'react-native-reanimated';

/**
 * Replaces the report header's action button with a green result button while an approve, pay or submit action
 * reports success, so the feedback renders and dismisses independently of whichever action (if any) is available
 * next. On dynamic external workflow policies it shows a loading state until the backend validates the action, and
 * it dismisses without a success phase when that validation fails.
 */
type ActionSuccessFeedbackButtonProps = {
    /** The report the action was taken on */
    reportID: string | undefined;

    /** Keeps the space of the button this one replaces, so the buttons beside it stay in place */
    minWidth: number;
};

const hideAnimation = css.keyframes({
    from: {opacity: 1, transform: [{scale: 1}]},
    to: {opacity: 0, transform: [{scale: 0}]},
});

const pendingExpenseActionSelector = (reportMetadata: OnyxEntry<ReportMetadata>) => reportMetadata?.pendingExpenseAction;
const hasActiveDEWApproveFailedSelector = (reportActions: OnyxEntry<ReportActions>) => !!getMostRecentActiveDEWApproveFailedAction(reportActions);

function ActionSuccessFeedbackButton({reportID, minWidth}: ActionSuccessFeedbackButtonProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const isReducedMotionEnabled = useReducedMotion();
    const {isApprovedAnimationRunning, isPaidAnimationRunning, isSubmittingAnimationRunning, stopAnimation} = usePaymentAnimationsContext();
    const icons = useMemoizedLazyExpensifyIcons(['ThumbsUp', 'Checkmark', 'Send']);

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [pendingExpenseAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingExpenseActionSelector});
    // A blocked DEW approval is NOT an API failure (the approve request succeeds and `pendingExpenseAction` clears to
    // null exactly like a successful approval) — the backend signals the block with a DEW_APPROVE_FAILED report action.
    // So unlike submit, approval failure cannot be detected from `pendingExpenseAction`; we read the action instead.
    const [hasActiveDEWApproveFailed = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: hasActiveDEWApproveFailedSelector});
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    // Payments report success immediately; only approvals and submissions wait on DEW backend validation.
    const needsBackendValidation = hasDynamicExternalWorkflow(policy) && !isPaidAnimationRunning;

    // Latch that a DEW approval has actually reached the pending state. Success/failure is only evaluated after this,
    // otherwise the startup window (before the optimistic `pendingExpenseAction = APPROVE` is applied) would
    // prematurely complete the feedback and skip the loading state.
    const [hasEnteredPending, setHasEnteredPending] = useState(false);
    if (isApprovedAnimationRunning && needsBackendValidation && pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.APPROVE && !hasEnteredPending) {
        setHasEnteredPending(true);
    }

    const didApproveValidationFail = isApprovedAnimationRunning && needsBackendValidation && hasEnteredPending && !pendingExpenseAction && hasActiveDEWApproveFailed;
    const didSubmitValidationFail = isSubmittingAnimationRunning && needsBackendValidation && pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED;

    // Remember the failure after its metadata is cleared, without rendering a stale success phase first.
    const [hasFailed, setHasFailed] = useState(false);
    if ((didApproveValidationFail || didSubmitValidationFail) && !hasFailed) {
        setHasFailed(true);
    }

    useEffect(() => {
        // Clearing backend failure metadata writes to an external store, rather than deriving local display state.
        if (!didSubmitValidationFail) {
            return;
        }
        clearPendingExpenseAction(reportID);
    }, [didSubmitValidationFail, reportID]);

    // Non-DEW submissions show a loading phase synchronized with the clock; DEW actions wait for the backend instead.
    const [isShowingTimedLoading, setIsShowingTimedLoading] = useState(true);
    useEffect(() => {
        if (!isSubmittingAnimationRunning || needsBackendValidation) {
            return;
        }
        const timer = setTimeout(() => setIsShowingTimedLoading(false), CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION);
        return () => clearTimeout(timer);
    }, [isSubmittingAnimationRunning, needsBackendValidation]);

    const isApproveValidationPending = isApprovedAnimationRunning && needsBackendValidation && !(hasEnteredPending && !pendingExpenseAction);
    const isSubmitValidationPending = isSubmittingAnimationRunning && needsBackendValidation && !!pendingExpenseAction;
    const isTimedSubmitLoading = isSubmittingAnimationRunning && !needsBackendValidation && isShowingTimedLoading;
    const isLoading = !hasFailed && (isApproveValidationPending || isSubmitValidationPending || isTimedSubmitLoading);
    const shouldShowSuccess = !isLoading && !hasFailed;

    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({policy, report, isTrackIntentUser, rules});

    let icon = icons.Send;
    let successText = translate(shouldShowMarkAsDoneCopy ? 'common.markedAsDoneStatus' : 'common.submitted');
    if (isApprovedAnimationRunning) {
        icon = icons.ThumbsUp;
        successText = translate('iou.approved');
    } else if (isPaidAnimationRunning) {
        icon = icons.Checkmark;
        successText = translate('iou.paymentComplete');
    }
    // While loading or after a failure the submit feedback keeps the action's own label under the spinner, matching
    // the submit button it replaced; approve and pay feedback always carry their result label.
    const fallbackText = isSubmittingAnimationRunning ? translate(shouldShowMarkAsDoneCopy ? 'common.markAsDone' : 'common.submit') : successText;

    // The header stays mounted when the open report changes, so the feedback must not carry over to another report.
    const feedbackReportIDRef = useRef(reportID);
    const endFeedback = useEffectEvent(() => stopAnimation());
    useEffect(() => {
        if (feedbackReportIDRef.current === reportID) {
            return;
        }
        endFeedback();
    }, [reportID]);

    const visibleDelay = isSubmittingAnimationRunning ? CONST.ANIMATION_SUBMIT_SUBMITTED_STATE_VISIBLE_DURATION : CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY;
    let hideDuration: number = CONST.ANIMATION_PAID_DURATION;
    if (isApprovedAnimationRunning) {
        hideDuration = CONST.ANIMATION_THUMBS_UP_DURATION;
    } else if (isSubmittingAnimationRunning) {
        hideDuration = CONST.ANIMATION_SUBMIT_DURATION;
    }

    return (
        <View style={[styles.justifyContentCenter, StyleUtils.getHeight(variables.componentSizeNormal), StyleUtils.getMinimumWidth(minWidth)]}>
            <Animated.View
                // Unlike an exiting layout animation, CSS animation never retains this view after cancellation.
                style={{
                    animationName: isLoading ? 'none' : hideAnimation,
                    animationDelay: hasFailed ? 0 : visibleDelay,
                    animationDuration: isReducedMotionEnabled ? 0 : hideDuration,
                    animationTimingFunction: 'linear',
                    animationFillMode: 'forwards',
                }}
                onCSSAnimationEnd={({animationName}) => {
                    if (isLoading || animationName !== hideAnimation.name) {
                        return;
                    }
                    endFeedback();
                }}
            >
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    isLoading={isLoading}
                    isDisabled
                    stayNormalOnDisable
                >
                    {shouldShowSuccess && <Button.Icon src={icon} />}
                    <Button.Text>{shouldShowSuccess ? successText : fallbackText}</Button.Text>
                </Button>
            </Animated.View>
        </View>
    );
}

export default ActionSuccessFeedbackButton;
