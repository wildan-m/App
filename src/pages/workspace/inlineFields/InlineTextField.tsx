/** A text setting edited in place on a workspace detail page and saved when the input is left or Enter is pressed */
import DropdownFieldRow from '@components/DropdownFieldRow';
import TextInput from '@components/TextInput';
import type {BaseTextInputProps} from '@components/TextInput/BaseTextInput/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useMirroredInputValue from '@hooks/useMirroredInputValue';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React, {useState} from 'react';

import type {InlineFieldWrapperProps} from './InlineFieldWrapper';

import InlineFieldWrapper from './InlineFieldWrapper';

type InlineTextFieldProps = Omit<InlineFieldWrapperProps, 'children'> &
    Pick<BaseTextInputProps, 'type' | 'autoGrowHeight' | 'maxAutoGrowHeight' | 'excludedMarkdownStyles' | 'submitBehavior' | 'hint'> & {
        /** Name of the field */
        label: string;

        /** Saved value */
        value: string;

        /** Value shown when the field can't be edited, when it differs from what the input would hold */
        readOnlyValue?: string;

        /** Whether the current user can change the value */
        canEdit: boolean;

        /** Whether a lock marks the read-only field as managed elsewhere, e.g. by an accounting connection */
        isLocked?: boolean;

        /** Validates and saves what the user typed. Returns the error to show when the value is refused */
        onSave: (newValue: string) => string | undefined;

        /** Cleans up the typed value the way `onSave` does, so the input shows what was saved */
        sanitizeValue?: (value: string) => string;

        /** Opens another screen instead of editing in place, e.g. the upgrade page for a setting the plan doesn't include */
        onPress?: () => void;

        sentryLabel: SentryLabel;
    };

function InlineTextField({
    label,
    value,
    readOnlyValue = value,
    canEdit,
    isLocked = false,
    onSave,
    sanitizeValue = (typedValue) => typedValue.trim(),
    onPress,
    pendingAction,
    errors,
    onCloseErrors,
    sentryLabel,
    ...inputProps
}: InlineTextFieldProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Lock']);
    const [inputError, setInputError] = useState('');
    const {inputValue, setInputValue, startEditing, finishEditing} = useMirroredInputValue(value, () => setInputError(''));

    const saveValue = () => {
        const typedValue = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedValue === undefined) {
            setInputError('');
            return;
        }
        const error = onSave(typedValue);
        setInputError(error ?? '');
        if (!error) {
            setInputValue(sanitizeValue(typedValue));
        }
    };

    const renderField = () => {
        if (isLocked) {
            return (
                <TextInput
                    value={readOnlyValue}
                    label={label}
                    accessibilityLabel={label}
                    icon={icons.Lock}
                    disabled
                    sentryLabel={sentryLabel}
                />
            );
        }
        if (!canEdit || onPress) {
            return (
                <DropdownFieldRow
                    name={label}
                    value={readOnlyValue}
                    isInteractive={canEdit}
                    onPress={onPress}
                    sentryLabel={sentryLabel}
                />
            );
        }
        return (
            <TextInput
                {...inputProps}
                value={inputValue}
                onChangeText={setInputValue}
                onFocus={startEditing}
                onBlur={saveValue}
                label={label}
                accessibilityLabel={label}
                errorText={inputError}
                sentryLabel={sentryLabel}
            />
        );
    };

    return (
        <InlineFieldWrapper
            pendingAction={pendingAction}
            errors={errors}
            onCloseErrors={onCloseErrors}
        >
            {renderField()}
        </InlineFieldWrapper>
    );
}

export default InlineTextField;
