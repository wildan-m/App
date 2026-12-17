/** Copies one Insights chart card to the clipboard as a PNG without leaving the user gesture Safari requires. */
import type CopyInsightsChartImage from './types';

/** Whether the browser clipboard can take a PNG */
function canCopyInsightsChartImage(): boolean {
    return typeof ClipboardItem !== 'undefined' && typeof navigator?.clipboard?.write === 'function';
}

const copyInsightsChartImage: CopyInsightsChartImage = ({captureRef, backgroundColor}) => {
    const card = captureRef.current;
    if (!(card instanceof HTMLElement)) {
        return Promise.reject(new Error('Insights chart is not mounted'));
    }
    const image = (async () => {
        // Let React clear the closed menu's hover and pressed states before the snapshot.
        await new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        const {default: captureInsightsElement} = await import('@pages/Insights/exportInsightsDashboard/captureElement');
        const canvas = await captureInsightsElement(card, backgroundColor);
        return new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode Insights chart image'))), 'image/png');
        });
    })();
    // Safari only honors clipboard writes issued inside a user gesture, but accepts a promise-backed ClipboardItem,
    // so the write starts now and the capture fills it in.
    return navigator.clipboard.write([
        new ClipboardItem({
            // eslint-disable-next-line @typescript-eslint/naming-convention -- Clipboard MIME types are the required keys.
            'image/png': image,
        }),
    ]);
};

export default copyInsightsChartImage;
export {canCopyInsightsChartImage};
