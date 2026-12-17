import type {InsightsCaptureRef} from '@pages/Insights/exportInsightsDashboard/types';

type CopyInsightsChartImage = (params: {
    /** The chart card to capture */
    captureRef: InsightsCaptureRef;

    /** Fills the corners the card's rounded background leaves uncovered */
    backgroundColor: string;
}) => Promise<void>;

export default CopyInsightsChartImage;
