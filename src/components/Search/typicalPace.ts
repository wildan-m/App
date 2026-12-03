import CONST from '@src/CONST';

import {addDays, addMonths, differenceInCalendarDays, differenceInCalendarMonths, format, isLastDayOfMonth, lastDayOfMonth, min, parseISO, subDays, subMonths} from 'date-fns';

/** How many months before the Date range the typical pace is built from */
const TYPICAL_PACE_HISTORY_MONTHS = 6;

/** The longest range, in months, that is compared against whole earlier periods. Longer ranges add up an average month instead. */
const TYPICAL_PACE_PERIOD_MAX_MONTHS = 3;

/** One day of spend before the Date range */
type TypicalPaceHistoryDay = {
    /** The day, as yyyy-MM-dd */
    date: string;

    /** Spend on that day, in the same units and currency as the chart's rows */
    total: number;
};

type TypicalPaceParams = {
    /** First and last day of the Date range, as yyyy-MM-dd */
    range: {start: string; end: string};

    /** Whether the range is a calendar month, quarter or year, which compares against the calendar periods before it. Weeks, rolling and custom ranges compare against back-to-back windows of the same number of days. */
    isCalendarRange: boolean;

    /** Whether the chart plots a point per month rather than per day, which decides how points pair up with the earlier periods */
    isMonthly: boolean;

    /** The last day each plotted point covers, oldest first, capped at the last day the graph draws */
    pointDates: string[];

    /** Daily spend in the months before the range. Days with no spend can be left out. */
    history: TypicalPaceHistoryDay[];

    /** Day of the earliest expense in the current filters, as yyyy-MM-dd. Periods and months starting before it are left out, so they don't read as $0. */
    earliestExpenseDate?: string;
};

type Period = {start: Date; end: Date};

const formatDate = (date: Date) => format(date, CONST.DATE.FNS_FORMAT_STRING);

/** Builds a lookup of the spend from a day back through the start of the history, so any stretch of days sums in constant time. */
function buildCumulativeSpend(history: TypicalPaceHistoryDay[]): (period: Period, through: Date) => number {
    const spendByDay = new Map<string, number>();
    for (const {date, total} of history) {
        spendByDay.set(date, (spendByDay.get(date) ?? 0) + total);
    }

    return ({start, end}, through) => {
        const last = min([through, end]);
        let sum = 0;
        for (let day = start; day <= last; day = addDays(day, 1)) {
            sum += spendByDay.get(formatDate(day)) ?? 0;
        }
        return sum;
    };
}

/** Returns the earlier periods of the range's own length that fit in the history window, newest first. */
function getEarlierPeriods(rangeStart: Date, rangeEnd: Date, isCalendarRange: boolean, historyStart: Date): Period[] {
    const periods: Period[] = [];
    if (isCalendarRange) {
        const monthsApart = differenceInCalendarMonths(rangeEnd, rangeStart) + 1;
        for (let start = subMonths(rangeStart, monthsApart); start >= historyStart; start = subMonths(start, monthsApart)) {
            periods.push({start, end: subDays(addMonths(start, monthsApart), 1)});
        }
        return periods;
    }

    const length = differenceInCalendarDays(rangeEnd, rangeStart) + 1;
    for (let start = subDays(rangeStart, length); start >= historyStart; start = subDays(start, length)) {
        periods.push({start, end: addDays(start, length - 1)});
    }
    return periods;
}

/** Returns the day of an earlier period at the same position as a point of the range: day N, or the same day of month N. A period with no such day gives its last day, so it counts its full total. */
function getCounterpartDay(pointDate: Date, rangeStart: Date, period: Period, isMonthly: boolean): Date {
    if (!isMonthly) {
        return min([addDays(period.start, differenceInCalendarDays(pointDate, rangeStart)), period.end]);
    }

    const counterpartMonth = addMonths(period.start, differenceInCalendarMonths(pointDate, rangeStart));
    const monthEnd = lastDayOfMonth(counterpartMonth);
    // A month the graph has drawn through pairs with the whole counterpart month, whatever its length
    const day = isLastDayOfMonth(pointDate) ? monthEnd : min([addDays(counterpartMonth, pointDate.getDate() - 1), monthEnd]);
    return min([day, period.end]);
}

/** Returns the mean of the values, or undefined when there are none */
function mean(values: number[]): number | undefined {
    return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;
}

/**
 * Builds the typical pace a running total is compared against: at each point, what spend usually adds up to by that point, from the 6 months before the range.
 * A range of 3 months or less averages what each earlier period had spent by the same point. A longer range adds the average month once per month,
 * plus what those months averaged by the same day of the month for a month still in progress. Returns undefined when no earlier spend counts.
 */
function buildTypicalPace({range, isCalendarRange, isMonthly, pointDates, history, earliestExpenseDate}: TypicalPaceParams): number[] | undefined {
    const rangeStart = parseISO(range.start);
    const rangeEnd = parseISO(range.end);
    const historyStart = subMonths(rangeStart, TYPICAL_PACE_HISTORY_MONTHS);
    const earliest = earliestExpenseDate ? parseISO(earliestExpenseDate) : undefined;
    const isTracked = (period: Period) => !earliest || period.start >= earliest;
    const getSpend = buildCumulativeSpend(history);
    const points = pointDates.map((date) => parseISO(date));

    if (differenceInCalendarMonths(rangeEnd, rangeStart) + 1 <= TYPICAL_PACE_PERIOD_MAX_MONTHS) {
        const periods = getEarlierPeriods(rangeStart, rangeEnd, isCalendarRange, historyStart).filter(isTracked);
        if (periods.length === 0) {
            return undefined;
        }
        return points.map((point) => mean(periods.map((period) => getSpend(period, getCounterpartDay(point, rangeStart, period, isMonthly)))) ?? 0);
    }

    // The months right before the range, as windows starting on the range's own day of the month
    const months: Period[] = Array.from({length: TYPICAL_PACE_HISTORY_MONTHS}, (_, index) => {
        const start = subMonths(rangeStart, index + 1);
        return {start, end: subDays(addMonths(start, 1), 1)};
    }).filter(isTracked);
    const averageMonth = mean(months.map((month) => getSpend(month, month.end)));
    if (averageMonth === undefined) {
        return undefined;
    }

    return points.map((point) => {
        // Whole months the graph has drawn through, counting the point's own month when the point is its last day
        const dayAfterPoint = addDays(point, 1);
        const monthsApart = differenceInCalendarMonths(dayAfterPoint, rangeStart);
        const fullMonths = addMonths(rangeStart, monthsApart) > dayAfterPoint ? monthsApart - 1 : monthsApart;
        const monthStart = addMonths(rangeStart, fullMonths);
        if (monthStart.getTime() === dayAfterPoint.getTime()) {
            return fullMonths * averageMonth;
        }
        const dayOfMonth = differenceInCalendarDays(point, monthStart);
        const averageSoFar = mean(months.map((month) => getSpend(month, addDays(month.start, dayOfMonth)))) ?? 0;
        return fullMonths * averageMonth + averageSoFar;
    });
}

export default buildTypicalPace;
export {TYPICAL_PACE_HISTORY_MONTHS, TYPICAL_PACE_PERIOD_MAX_MONTHS};
export type {TypicalPaceHistoryDay, TypicalPaceParams};
