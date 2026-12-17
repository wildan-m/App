/** Native builds have no browser clipboard, so the menu never offers the copy action there. */
import type CopyInsightsChartImage from './types';

/** Whether the browser clipboard can take a PNG */
function canCopyInsightsChartImage(): boolean {
    return false;
}

const copyInsightsChartImage: CopyInsightsChartImage = () => Promise.reject(new Error('Copying a chart image is not supported on this platform'));

export default copyInsightsChartImage;
export {canCopyInsightsChartImage};
