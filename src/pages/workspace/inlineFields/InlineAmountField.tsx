/** A number setting edited in place on a workspace detail page and saved when the input is left or Enter is pressed */
import AmountFormField from '@components/AmountFormField';
import DropdownFieldRow from '@components/DropdownFieldRow';

import useMirroredInputValue from '@hooks/useMirroredInputValue';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';

import React, {useState} from 'react';

import type {InlineFieldWrapperProps} from './InlineFieldWrapper';

import InlineFieldWrapper from './InlineFieldWrapper';

type InlineAmountFieldProps = Omit<InlineFieldWrapperProps, 'children'> & {
    /** Name of the field */
    label: string;

    /** Saved value, with a period as its decimal separator */
    value: string;

    /** Value shown when the field can't be edited, formatted for reading */
    readOnlyValue?: string;

    /** Whether the current user can change the value */
    canEdit: boolean;

    /** Validates and saves what the user typed. Returns the error to show when the value is refused */
    onSave: (newValue: string) => string | undefined;

    /** How many decimals the value can have */
    decimals: number;

    /** How many digits the value can have before its decimals */
    maxLength?: number;

    allowNegative?: boolean;

    sentryLabel: SentryLabel;

    /** Rendered at the end of the input, e.g. a percent sign */
    children?: ReactNode;
};

function InlineAmountField({
    label,
    value,
    readOnlyValue = value,
    canEdit,
    onSave,
    decimals,
    maxLength,
    allowNegative = false,
    pendingAction,
    errors,
    onCloseErrors,
    sentryLabel,
    children,
}: InlineAmountFieldProps) {
    const [inputError, setInputError] = useState('');
    const [resetCount, setResetCount] = useState(0);
    // The amount input keeps its own text, so it is remounted whenever the saved value replaces what the user typed.
    const remountInput = () => setResetCount((count) => count + 1);
    const {inputValue, setInputValue, startEditing, finishEditing} = useMirroredInputValue(value, () => {
        setInputError('');
        remountInput();
    });

    const saveValue = () => {
        const typedValue = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedValue === undefined) {
            setInputError('');
            return;
        }
        const error = onSave(typedValue);
        setInputError(error ?? '');
        // The same number typed another way saves nothing, so the stored value never changes to bring the input back to it.
        if (!error && Number(typedValue) === Number(value)) {
            setInputValue(value);
            remountInput();
        }
    };

    return (
        <InlineFieldWrapper
            pendingAction={pendingAction}
            errors={errors}
            onCloseErrors={onCloseErrors}
        >
            {canEdit ? (
                <AmountFormField
                    key={resetCount}
                    value={inputValue}
                    onInputChange={setInputValue}
                    decimals={decimals}
                    maxLength={maxLength}
                    allowNegative={allowNegative}
                    errorText={inputError}
                >
                    <AmountFormField.Input
                        label={label}
                        accessibilityLabel={label}
                        onFocus={startEditing}
                        onBlur={saveValue}
                        submitBehavior="blurAndSubmit"
                        sentryLabel={sentryLabel}
                    >
                        {children}
                        <AmountFormField.SignFlipButton shouldUseBorderlessStyle />
                    </AmountFormField.Input>
                </AmountFormField>
            ) : (
                <DropdownFieldRow
                    name={label}
                    value={readOnlyValue}
                    isInteractive={false}
                    sentryLabel={sentryLabel}
                />
            )}
        </InlineFieldWrapper>
    );
}

export default InlineAmountField;
