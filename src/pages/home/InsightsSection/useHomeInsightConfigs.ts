import useOnyx from '@hooks/useOnyx';

import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';

import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS, {getPoliciesInScope, getVisibleCharts} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {isShowingRunningTotal} from '@pages/Insights/insightsGroupByUtils';
import type {InsightsChartQuery, InsightsQuery} from '@pages/Insights/insightsQueries';
import buildInsightsJsonQuery from '@pages/Insights/insightsQueries';
import useInsightsFilters from '@pages/Insights/useInsightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsGraphKey} from '@src/types/onyx';
import type {SentryLabel, WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

// Home only shows Spend charts, which also exist as Search menu items
type HomeInsightGraphKey = Extract<
    InsightsGraphKey,
    | typeof CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME
    | typeof CONST.INSIGHTS.GRAPH.TOP_SPENDERS
    | typeof CONST.INSIGHTS.GRAPH.TOP_MERCHANTS
    | typeof CONST.INSIGHTS.GRAPH.TOP_CATEGORIES
    | typeof CONST.INSIGHTS.GRAPH.TOP_TAGS
>;

type HomeInsightChartSpec = InsightsChartSpec & {graphKey: HomeInsightGraphKey};

type HomeInsightChartQuery = InsightsChartQuery & {chart: HomeInsightChartSpec};

/** A Home insight, with the label of its item in the title dropdown and its chart's Spend dashboard queries. */
type HomeInsightConfig = Pick<SearchTypeMenuItem, 'key' | 'translationPath' | 'icon'> & WithRequiredSentryLabel & {chartQuery: HomeInsightChartQuery};

const HOME_INSIGHT_ICONS: Record<HomeInsightGraphKey, SearchTypeMenuItem['icon']> = {
    [CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: 'CalendarSolid',
    [CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: 'User',
    [CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]: 'Basket',
    [CONST.INSIGHTS.GRAPH.TOP_CATEGORIES]: 'Folder',
    [CONST.INSIGHTS.GRAPH.TOP_TAGS]: 'Tag',
};

const HOME_INSIGHT_SENTRY_LABELS: Record<HomeInsightGraphKey, SentryLabel> = {
    [CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.SPEND_OVER_TIME,
    [CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_SPENDERS,
    [CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_MERCHANTS,
    [CONST.INSIGHTS.GRAPH.TOP_CATEGORIES]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_CATEGORIES,
    [CONST.INSIGHTS.GRAPH.TOP_TAGS]: CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN_ITEM.TOP_TAGS,
};

/** Whether the chart query belongs to a chart Home can show. */
function isHomeInsightChartQuery(chartQuery: InsightsChartQuery): chartQuery is HomeInsightChartQuery {
    return chartQuery.chart.graphKey in HOME_INSIGHT_ICONS;
}

/** Builds a Home insight around the chart's Spend dashboard queries. */
function buildInsightConfig(chartQuery: HomeInsightChartQuery): HomeInsightConfig {
    return {
        key: chartQuery.chart.graphKey,
        translationPath: chartQuery.chart.titleKey,
        icon: HOME_INSIGHT_ICONS[chartQuery.chart.graphKey],
        sentryLabel: HOME_INSIGHT_SENTRY_LABELS[chartQuery.chart.graphKey],
        chartQuery,
    };
}

/**
 * Builds the configs for the Home insights the current user should see, in display order.
 * Home's supported charts use the Insights dashboard filters and visibility.
 */
function useHomeInsightConfigs(): {configs: HomeInsightConfig[]; insightsQuery: InsightsQuery | undefined; filters: InsightsFilters; shouldShowRunningTotal: boolean} {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    // Home has no tag level picker, so it leaves out the workspaces that would make the filters load and check tag lists.
    // That takes one request per workspace, which large accounts cannot afford on every Home load. Home uses the saved
    // tag level as is, and the Insights page corrects a level that no longer exists.
    const {filters} = useInsightsFilters(CONST.INSIGHTS.DASHBOARD.SPEND);

    const {supportingCharts} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];
    const eligibleCharts = getVisibleCharts(supportingCharts, getPoliciesInScope(policies, filters.policyIDs), session?.email);
    // The request the Spend dashboard builds for the same filters, so Home reads and warms the same dashboard record and chart snapshots, comparison periods and averages included.
    const insightsQuery = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, eligibleCharts);
    const configs = insightsQuery ? [insightsQuery.headlineChart, ...insightsQuery.supportingCharts].filter(isHomeInsightChartQuery).map(buildInsightConfig) : [];
    return {
        configs,
        insightsQuery,
        filters,
        shouldShowRunningTotal: isShowingRunningTotal(filters),
    };
}

export default useHomeInsightConfigs;
export type {HomeInsightConfig};
