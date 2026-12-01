import type {ChartView, SearchView} from '@components/Search/types';

import useMultipleSnapshots from '@hooks/useMultipleSnapshots';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useTabFocusedRefresh from '@hooks/useTabFocusedRefresh';

import {getInsights} from '@libs/actions/Insights';
import {rand64} from '@libs/NumberUtils';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';

import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsQuery} from '@pages/Insights/insightsQueries';
import {hasDashboardResponse} from '@pages/Insights/resolveDashboardState';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import type {HomeInsightConfig} from './useHomeInsightConfigs';

function isChartView(view: SearchView): view is ChartView {
    return view === CONST.SEARCH.VIEW.BAR || view === CONST.SEARCH.VIEW.LINE || view === CONST.SEARCH.VIEW.PIE;
}

/** Joining a workspace adds its members' spend to the chart without touching any local expense. */
function policyIDsSelector(policies: OnyxCollection<Policy>): string {
    return Object.values(policies ?? {})
        .map((policy) => policy?.id)
        .filter((policyID): policyID is string => !!policyID)
        .sort()
        .join(',');
}

function useInsightData(config: HomeInsightConfig | undefined, insightsQuery: InsightsQuery | undefined, filters: InsightsFilters) {
    const chartQuery = config?.chartQuery;
    const queryJSON = chartQuery?.queryJSON;
    const {groupBy} = queryJSON ?? {};
    const view = queryJSON?.view && isChartView(queryJSON.view) ? queryJSON.view : CONST.SEARCH.VIEW.BAR;

    const [dashboard] = useOnyx(`${ONYXKEYS.COLLECTION.INSIGHTS}${CONST.INSIGHTS.DASHBOARD.SPEND}_${insightsQuery?.hash}`);
    const snapshots = useMultipleSnapshots(
        [queryJSON, chartQuery?.previousPeriodQueryJSON, chartQuery?.averageQueryJSON].flatMap((chartQueryJSON) => (chartQueryJSON ? [String(chartQueryJSON.hash)] : [])),
    );

    const {isOffline} = useNetwork();
    const [policyIDs] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: policyIDsSelector});

    const retry = () => {
        if (!insightsQuery || isOffline) {
            return;
        }
        // The request the Insights page sends for the same filters, so the response fills the dashboard record and snapshots both surfaces read.
        getInsights(
            CONST.INSIGHTS.DASHBOARD.SPEND,
            insightsQuery.hash,
            insightsQuery.jsonQuery,
            insightsQuery.snapshotHashes,
            INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].queryType,
            rand64(),
            insightsQuery.inputQuery,
        );
    };

    // One response covers every Home graph and all of its compare modes, so switching the widget's graph or toggling Compare on Insights needs no new request.
    useTabFocusedRefresh(SCREENS.HOME, [insightsQuery?.hash, insightsQuery?.snapshotHashes.join(','), isOffline, policyIDs ?? ''].join('|'), retry);

    const isDashboardLoaded = hasDashboardResponse(dashboard);
    const graph = isDashboardLoaded && chartQuery ? dashboard?.graphs?.[chartQuery.chart.graphKey] : undefined;
    const {data, state, comparison} = useInsightsChartData(
        {
            // The headline spec stands in until the configs resolve, while the widget renders nothing anyway.
            chart: chartQuery?.chart ?? INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].headlineChart,
            queryJSON,
            snapshot: queryJSON ? snapshots[queryJSON.hash] : undefined,
            previousPeriodQueryJSON: chartQuery?.previousPeriodQueryJSON,
            previousPeriodSnapshot: chartQuery?.previousPeriodQueryJSON ? snapshots[chartQuery.previousPeriodQueryJSON.hash] : undefined,
            averageQueryJSON: chartQuery?.averageQueryJSON,
            averageSnapshot: chartQuery?.averageQueryJSON ? snapshots[chartQuery.averageQueryJSON.hash] : undefined,
            average: {
                [CONST.SEARCH.CHART_METRIC.AMOUNT]: graph?.averageAmount,
                [CONST.SEARCH.CHART_METRIC.COUNT]: graph?.averageCount,
                [CONST.SEARCH.CHART_METRIC.DURATION]: graph?.averageDuration,
            },
            isAverageLoaded: isDashboardLoaded,
        },
        filters,
    );
    // A failed GetInsights only marks the dashboard record, so a chart still waiting on its snapshots surfaces the failure instead of loading forever.
    const hasDashboardErrors = !isOffline && Object.keys(dashboard?.errors ?? {}).length > 0;

    return {
        queryJSON,
        groupBy,
        view,
        data,
        state: hasDashboardErrors && state === INSIGHTS_CHART_STATE.LOADING ? INSIGHTS_CHART_STATE.ERROR : state,
        comparison,
        retry,
    };
}

export default useInsightData;
