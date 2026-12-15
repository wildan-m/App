import type {ScrollWithKeyboard} from '@hooks/useKeyboardDrivenScroll/types';

// Android's own scroll stops at the focused input, which leaves the submit button below it behind the keyboard.
function scrollToMultilineInput(scrollWithKeyboard: ScrollWithKeyboard, shouldScrollToMultilineInput: boolean, inputTopOffset: number) {
    if (!shouldScrollToMultilineInput) {
        return;
    }
    scrollWithKeyboard(inputTopOffset);
}

export default scrollToMultilineInput;
