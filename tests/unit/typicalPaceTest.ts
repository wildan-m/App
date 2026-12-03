import buildTypicalPace from '@components/Search/typicalPace';
import type {TypicalPaceHistoryDay} from '@components/Search/typicalPace';

/** Spends the same amounts on the same days of every month in a list of yyyy-MM months */
function monthlySpend(months: string[], spendByDay: Record<number, number>): TypicalPaceHistoryDay[] {
    return months.flatMap((month) => Object.entries(spendByDay).map(([day, total]) => ({date: `${month}-${day.padStart(2, '0')}`, total})));
}

const JUN_TO_NOV_2025 = ['2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11'];
const JUL_TO_DEC_2025 = ['2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12'];
const THIS_MONTH = {start: '2025-12-01', end: '2025-12-31'};

describe('buildTypicalPace', () => {
    it('averages what each of the 6 earlier months had spent by the same day', () => {
        // Given rent paid on the 1st and a smaller expense on the 18th in each month from June through November
        const history = monthlySpend(JUN_TO_NOV_2025, {1: 1000, 18: 100});

        // When This month is plotted by day through December 18
        const pace = buildTypicalPace({range: THIS_MONTH, isCalendarRange: true, isMonthly: false, pointDates: ['2025-12-01', '2025-12-17', '2025-12-18'], history});

        // Then the rent shows up as a step on day 1 instead of reading as over pace, and day 18 adds the later expense
        expect(pace).toEqual([1000, 1000, 1100]);
    });

    it('counts the full total of an earlier month that has no matching day', () => {
        // Given March, whose 6 earlier months run September through February, and spend only on February 27
        const history: TypicalPaceHistoryDay[] = [{date: '2026-02-27', total: 600}];

        // When This month is plotted by day through March 30, a day February doesn't have
        const pace = buildTypicalPace({range: {start: '2026-03-01', end: '2026-03-31'}, isCalendarRange: true, isMonthly: false, pointDates: ['2026-03-30'], history});

        // Then February counts its whole total, averaged with the 5 other months
        expect(pace).toEqual([100]);
    });

    it('leaves out months from before the earliest expense', () => {
        // Given spend only from October on, with the first expense on October 1
        const history = monthlySpend(['2025-10', '2025-11'], {5: 300});

        // When This month in December is plotted
        const pace = buildTypicalPace({range: THIS_MONTH, isCalendarRange: true, isMonthly: false, pointDates: ['2025-12-05'], history, earliestExpenseDate: '2025-10-01'});

        // Then June through September don't read as $0 and drag the average down
        expect(pace).toEqual([300]);
    });

    it('returns nothing when no earlier period counts', () => {
        // Given a workspace whose first expense is in the month being shown
        // When This month is plotted
        const pace = buildTypicalPace({range: THIS_MONTH, isCalendarRange: true, isMonthly: false, pointDates: ['2025-12-05'], history: [], earliestExpenseDate: '2025-12-02'});

        // Then there is no curve to draw
        expect(pace).toBeUndefined();
    });

    it('compares a quarter month by month against the 2 quarters before it', () => {
        // Given spend on the 1st and the 31st of each month from April through September
        const history = monthlySpend(['2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09'], {1: 100, 31: 50});

        // When This quarter is plotted by month through December 18
        const pace = buildTypicalPace({
            range: {start: '2025-10-01', end: '2025-12-31'},
            isCalendarRange: true,
            isMonthly: true,
            pointDates: ['2025-10-31', '2025-11-30', '2025-12-18'],
            history,
        });

        // Then each point averages the running totals of the 2 earlier quarters, with November pairing with all of May and August, 31st included,
        // and December with June and September through the 18th. April, June and September have no 31st, so they only count their 1st.
        expect(pace).toEqual([125, 275, 375]);
    });

    it('compares a rolling range against back-to-back windows of the same length', () => {
        // Given $60 spent every day in the 6 months before the range
        const history = Array.from({length: 230}, (_, index) => ({date: new Date(Date.UTC(2025, 4, 1 + index)).toISOString().slice(0, 10), total: 60}));

        // When Last 30 days is plotted by day
        const pace = buildTypicalPace({range: {start: '2025-11-19', end: '2025-12-18'}, isCalendarRange: false, isMonthly: false, pointDates: ['2025-11-19', '2025-12-18'], history});

        // Then each point is the spend of that many days into a 30-day window
        expect(pace).toEqual([60, 1800]);
    });

    it('adds the average month once per month for a range longer than 3 months', () => {
        // Given $168,350.00 spent in each month from July through December 2025, most of it on the 1st
        const history = monthlySpend(JUL_TO_DEC_2025, {1: 10_000_000, 20: 6_835_000});
        const averageMonth = 16_835_000;

        // When This year is plotted by month through December 3
        const pace = buildTypicalPace({
            range: {start: '2026-01-01', end: '2026-12-31'},
            isCalendarRange: true,
            isMonthly: true,
            pointDates: ['2026-01-31', '2026-06-30', '2026-12-03'],
            history,
        });

        // Then June reads 6 average months, $1,010,100.00, and December adds what those months averaged by day 3 to 11 average months
        expect(pace).toEqual([averageMonth, 101_010_000, 11 * averageMonth + 10_000_000]);
    });
});
