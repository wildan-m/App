/** The approver of a category or tag, picked from a searchable member list anchored to the field */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import DropdownField from '@components/DropdownField';
import WorkspaceMembersSelectionList from '@components/WorkspaceMembersSelectionList';

import type {Policy} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import InlineFieldWrapper from './InlineFieldWrapper';

type InlineApproverFieldProps = {
    /** Workspace whose members can be picked */
    policy: Policy;

    /** Name of the field */
    label: string;

    /** Login of the current approver, or an empty string when there is none */
    approver: string;

    /** Display name of the current approver */
    approverText: string | undefined;

    /** Whether the current user can change the approver */
    canEdit: boolean;

    /** Whether the field is inert, e.g. because the workspace has no approval workflow */
    isDisabled: boolean;

    /** Whether the list opens in place. Otherwise `onOpenPage` handles the press, e.g. to show the upgrade page */
    shouldOpenInDropdown: boolean;

    /** Opens the full-page member list, also used when there is no room for the list around the field */
    onOpenPage: () => void;

    /** Saves the picked member. Picking the current approver again clears it */
    onSelectApprover: (login: string) => void;

    sentryLabel: SentryLabel;
    backButtonSentryLabel: SentryLabel;
};

function InlineApproverField({
    policy,
    label,
    approver,
    approverText,
    canEdit,
    isDisabled,
    shouldOpenInDropdown,
    onOpenPage,
    onSelectApprover,
    sentryLabel,
    backButtonSentryLabel,
}: InlineApproverFieldProps) {
    return (
        <InlineFieldWrapper>
            <DropdownField
                name={label}
                value={approverText}
                isInteractive={canEdit}
                isDisabled={isDisabled}
                shouldOpenInDropdown={shouldOpenInDropdown}
                onPress={onOpenPage}
                renderDropdown={({onClose, ...popoverProps}) => (
                    <AnchoredSelectionListPopover
                        {...popoverProps}
                        onClose={onClose}
                        shouldFitContentHeight
                        optionCount={Object.keys(policy.employeeList ?? {}).length}
                        isSearchable
                        title={label}
                        backButtonSentryLabel={backButtonSentryLabel}
                    >
                        <WorkspaceMembersSelectionList
                            policyID={policy.id}
                            selectedApprover={approver}
                            setApprover={(login) => {
                                onSelectApprover(login);
                                onClose();
                            }}
                        />
                    </AnchoredSelectionListPopover>
                )}
                sentryLabel={sentryLabel}
            />
        </InlineFieldWrapper>
    );
}

export default InlineApproverField;
