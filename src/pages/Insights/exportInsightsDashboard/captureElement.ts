/** Captures one live dashboard element without depending on WebGL's discarded drawing buffers. */
import type {ISkiaViewApiWeb} from 'react-native-skia/lib/module/specs/NativeSkiaModule.web';

import {INSIGHTS_EXPORT_SCALE} from './types';

async function captureInsightsElement(element: HTMLElement, backgroundColor: string): Promise<HTMLCanvasElement> {
    const {domToCanvas} = await import('modern-screenshot');
    await document.fonts.ready;

    // Redraw every Skia view so each canvas holds its latest frame when it is copied below. Skia paints a redraw in a
    // microtask, so the copy waits for one.
    const skia = (globalThis as typeof globalThis & {SkiaViewApi?: ISkiaViewApiWeb}).SkiaViewApi;
    for (const view of Object.values(skia?.views ?? {})) {
        view.redraw();
    }
    await Promise.resolve();
    const chartImages = Array.from(element.querySelectorAll('canvas, img'), (canvas) => {
        if (!(canvas instanceof HTMLCanvasElement)) {
            return undefined;
        }
        const {width, height} = canvas.getBoundingClientRect();
        return {src: canvas.toDataURL('image/png'), width, height};
    });

    return domToCanvas(element, {
        scale: INSIGHTS_EXPORT_SCALE,
        backgroundColor,
        // Use the browser's layout and embed fonts/images instead of reconstructing text on a canvas.
        onCloneNode: (elementClone) => {
            if (!(elementClone instanceof HTMLElement)) {
                throw new Error('Insights content could not be cloned');
            }
            // The renderer turns canvases into images. Count avatars too so chart indices stay aligned.
            const clonedImages = elementClone.querySelectorAll('canvas, img');
            for (const [imageIndex, chartImage] of chartImages.entries()) {
                if (!chartImage) {
                    continue;
                }
                const canvas = clonedImages.item(imageIndex);
                if (!(canvas instanceof HTMLElement)) {
                    throw new Error('Insights charts changed during capture');
                }
                const image = elementClone.ownerDocument.createElement('img');
                image.style.cssText = canvas.style.cssText;
                // Images have different intrinsic dimensions from canvases; keep the measured CSS size so the clone cannot reflow.
                image.style.width = `${chartImage.width}px`;
                image.style.height = `${chartImage.height}px`;
                image.src = chartImage.src;
                canvas.replaceWith(image);
            }
        },
    });
}

export default captureInsightsElement;
