import type {ScrollWithKeyboard} from '@hooks/useKeyboardDrivenScroll/types';

// Web no-op. Only the native apps scroll the form with the keyboard.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function scrollToMultilineInput(scrollWithKeyboard: ScrollWithKeyboard, shouldScrollToMultilineInput: boolean, inputTopOffset: number) {}

export default scrollToMultilineInput;
