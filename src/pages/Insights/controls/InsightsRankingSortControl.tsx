import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';

import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import InsightsGroupByPopup from './InsightsGroupByPopup';

type InsightsRankingSort = ValueOf<typeof CONST.INSIGHTS.RANKING_SORT>;

type InsightsRankingSortControlProps = {
    /** Whether the graph is showing its fastest people instead of its slowest */
    isFastest: boolean;

    onChange: (value: InsightsRankingSort) => void;
};

function InsightsRankingSortControl({isFastest, onChange}: InsightsRankingSortControlProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const selectedValue: InsightsRankingSort = isFastest ? CONST.INSIGHTS.RANKING_SORT.FASTEST : CONST.INSIGHTS.RANKING_SORT.SLOWEST;
    const optionGroups: Array<Array<{value: InsightsRankingSort; label: string}>> = [
        [
            {value: CONST.INSIGHTS.RANKING_SORT.SLOWEST, label: translate('insightsPage.rankingSort.slowest')},
            {value: CONST.INSIGHTS.RANKING_SORT.FASTEST, label: translate('insightsPage.rankingSort.fastest')},
        ],
    ];

    const rankingSortPopover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsGroupByPopup
            optionGroups={optionGroups}
            selectedValue={selectedValue}
            defaultValue={CONST.INSIGHTS.RANKING_SORT.SLOWEST}
            label={translate('insightsPage.rankingSort.label')}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.RANKING_SORT}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.RANKING_SORT}
            closeOverlay={closeOverlay}
            onChange={onChange}
        />
    );

    return (
        <DropdownButton
            // The pill reads the selection alone, so `label` only titles the popup
            label={translate(`insightsPage.rankingSort.${selectedValue}`)}
            value={null}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_RANKING_SORT}
            wrapperStyle={[styles.getWidgetHeaderButtonOverflowStyle(variables.componentSizeSmall), styles.flexShrink1]}
            innerStyles={styles.bgTransparent}
            hoverStyles={styles.widgetHeaderMenuButtonHovered}
            labelStyle={styles.textSupporting}
            popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            PopoverComponent={rankingSortPopover}
        />
    );
}

export default InsightsRankingSortControl;
export type {InsightsRankingSort};
