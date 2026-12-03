/** Summary section of the Details panel: the spend, how it compares to the average, and its tiles. */
import Badge from '@components/Badge';
import ChartOfflineState from '@components/Search/ChartOfflineState';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {format as formatNumber} from '@libs/NumberFormatUtils';
import {formatPercentOfTotal} from '@libs/PercentageUtils';

import InsightsChangeBadge from '@pages/Insights/InsightsChangeBadge';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsDetailsSummary, InsightsGraphKey} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsAverageComparison} from './getInsightsAverageComparison';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import getInsightsAverageComparison, {INSIGHTS_AVERAGE_COMPARISON, MAX_CHIP_PERCENTAGE} from './getInsightsAverageComparison';
import {getPeriodTitle} from './insightsDetailsItem';
import InsightsDetailsSectionHeader from './InsightsDetailsSectionHeader';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';
import InsightsSummarySkeleton from './InsightsSummarySkeleton';

/** Periods the average is shown for */
type AveragePeriodGroupBy = Exclude<InsightsTimeGroupBy, typeof CONST.SEARCH.GROUP_BY.YEAR>;

const MORE_THAN_AVERAGE_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.moreThanAverageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.moreThanAverageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.moreThanAverageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.moreThanAverageQuarter',
} as const satisfies Record<AveragePeriodGroupBy, TranslationPaths>;

const LESS_THAN_AVERAGE_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.lessThanAverageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.lessThanAverageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.lessThanAverageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.lessThanAverageQuarter',
} as const satisfies Record<AveragePeriodGroupBy, TranslationPaths>;

const SAME_AS_AVERAGE_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.sameAsAverageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.sameAsAverageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.sameAsAverageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.sameAsAverageQuarter',
} as const satisfies Record<AveragePeriodGroupBy, TranslationPaths>;

const AVERAGE_TILE_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.averageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.averageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.averageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.averageQuarter',
} as const satisfies Record<AveragePeriodGroupBy, TranslationPaths>;

const SHARE_OF_SPEND_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.shareOfDaySpend',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.shareOfWeekSpend',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.shareOfMonthSpend',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.shareOfQuarterSpend',
    [CONST.SEARCH.GROUP_BY.YEAR]: 'insightsPage.summary.shareOfYearSpend',
} as const satisfies Record<InsightsTimeGroupBy, TranslationPaths>;

type InsightsSummaryProps = {
    query: InsightsDetailsQuery;

    /** The graph the item was clicked on, which decides the section's header */
    graphKey: InsightsGraphKey;

    currency: string;
    summary: InsightsDetailsSummary | undefined;
    state: InsightsDetailsSectionState;
};

type SummaryTileProps = {
    label: string;
    value: string;
};

/** A labeled value in the Summary's grid */
function SummaryTile({label, value}: SummaryTileProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flex1, styles.gap1]}>
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {label}
            </Text>
            <Text>{value}</Text>
        </View>
    );
}

type SummaryChangeLineProps = {
    /** The comparison to the average, once there is enough history for one */
    comparison: Exclude<InsightsAverageComparison, {type: typeof INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY}>;

    periodGroupBy: AveragePeriodGroupBy;
    currency: string;
};

/** Chip and sentence comparing the summarized period's spend to the item's average */
function SummaryChangeLine({comparison, periodGroupBy, currency}: SummaryChangeLineProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const {translate, preferredLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    // A $0 average means either no spend before or spend and refunds cancelling out, so there is no percentage to show
    if (comparison.type === INSIGHTS_AVERAGE_COMPARISON.ZERO_AVERAGE) {
        return (
            <Badge
                text={translate('common.new')}
                badgeStyles={[styles.ml0, styles.alignSelfStart, StyleUtils.getBackgroundAndBorderStyle(theme.badgeInfoBG)]}
                textStyles={StyleUtils.getColorStyle(theme.badgeInfoText)}
            />
        );
    }

    if (comparison.difference === 0) {
        return <Text style={styles.textSupporting}>{translate(SAME_AS_AVERAGE_KEYS[periodGroupBy])}</Text>;
    }

    const isIncrease = comparison.difference > 0;
    const amount = convertToDisplayString(Math.abs(comparison.difference), currency);
    // Changes this large read as noise as a percentage, so only the amount is shown, as on the AI insight cards
    const shouldShowChip = comparison.percentage < MAX_CHIP_PERCENTAGE;

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.flexWrap, styles.gap2]}>
            {shouldShowChip && (
                <InsightsChangeBadge
                    text={formatPercentOfTotal(comparison.percentage, comparison.difference, preferredLocale)}
                    isIncrease={isIncrease}
                />
            )}
            <Text style={[styles.flexShrink1, styles.textSupporting]}>{translate(isIncrease ? MORE_THAN_AVERAGE_KEYS[periodGroupBy] : LESS_THAN_AVERAGE_KEYS[periodGroupBy], amount)}</Text>
        </View>
    );
}

/** Summary section of the Details panel: the summarized period's spend and how it compares to the item's average */
function InsightsSummary({query, graphKey, currency, summary, state}: InsightsSummaryProps) {
    const styles = useThemeStyles();
    const {translate, preferredLocale, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {period, periodGroupBy, isPeriodInProgress} = query;
    const isSpendOverTime = graphKey === CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME;
    const comparison = summary ? getInsightsAverageComparison(summary) : undefined;
    // The average covers the 12 months before the period, which never hold enough complete years to compare
    const averagePeriodGroupBy = periodGroupBy === CONST.SEARCH.GROUP_BY.YEAR ? undefined : periodGroupBy;
    const averageComparison = !!averagePeriodGroupBy && !!comparison && comparison.type !== INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY ? comparison : undefined;

    const periodTitle = getPeriodTitle(periodGroupBy, period, dateFnsLocale);

    return (
        <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>
            {/* Spend over time's panel already names the period, while the ranking graphs' panels name only the item */}
            {!isSpendOverTime && <InsightsDetailsSectionHeader title={isPeriodInProgress ? translate('search.periodSoFar', {period: periodTitle}) : periodTitle} />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && <InsightsSummarySkeleton />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.READY && !!summary && (
                <>
                    <View style={[styles.p4, styles.gap2, styles.borderBottom]}>
                        <View style={styles.gap1}>
                            <Text
                                variant="label"
                                style={styles.textSupporting}
                            >
                                {translate('common.spend')}
                            </Text>
                            <Text variant="h1">{convertToDisplayString(summary.total, currency)}</Text>
                        </View>
                        {!!averagePeriodGroupBy && !!averageComparison && (
                            <SummaryChangeLine
                                comparison={averageComparison}
                                periodGroupBy={averagePeriodGroupBy}
                                currency={currency}
                            />
                        )}
                    </View>
                    <View style={[styles.flexRow, styles.gap5, styles.p4, styles.borderBottom]}>
                        {!!averagePeriodGroupBy && !!averageComparison && (
                            <SummaryTile
                                label={translate(AVERAGE_TILE_KEYS[averagePeriodGroupBy])}
                                value={convertToDisplayString(summary.average ?? 0, currency)}
                            />
                        )}
                        <SummaryTile
                            label={translate('common.expenses')}
                            value={formatNumber(preferredLocale, summary.count)}
                        />
                    </View>
                    <View style={[styles.flexRow, styles.p4]}>
                        <SummaryTile
                            label={translate(SHARE_OF_SPEND_KEYS[periodGroupBy])}
                            value={formatPercentOfTotal(summary.shareOfTotal, summary.total, preferredLocale)}
                        />
                    </View>
                </>
            )}
        </View>
    );
}

export default InsightsSummary;
