import {act, renderHook} from '@testing-library/react-native';

import * as ReportActionsUtils from '@libs/ReportActionsUtils';

import useReportActionsPresentation from '@pages/inbox/report/useReportActionsPresentation';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import {buildSystemAction as makeAction} from '../utils/ReportTestUtils';

describe('useReportActionsPresentation', () => {
    const visibleReportActions = [makeAction('1'), makeAction('2'), makeAction('3'), makeAction('4'), makeAction('5')];

    it('expands once and keeps all members visible on repeated expansion', () => {
        // Given a group whose interior is collapsed behind the boundaries
        const {result} = renderHook(() => useReportActionsPresentation({visibleReportActions}));
        expect(result.current.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '5']);
        // When expanding the same section repeatedly
        act(() => result.current.expandSystemMessageRun(['2', '3', '4']));
        // Then every member stays visible without a re-collapse transition
        expect(result.current.displayReportActions).toEqual(visibleReportActions);
        act(() => result.current.expandSystemMessageRun(['2', '3', '4']));
        expect(result.current.displayReportActions).toEqual(visibleReportActions);
    });

    it('expands a newly linked run on the first render after a same-screen route change', () => {
        // Given two groups and an initial link into the first group's hidden interior
        const separatedVisibleReportActions = [
            makeAction('1'),
            makeAction('2'),
            makeAction('3'),
            makeAction('4'),
            {...makeAction('5'), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT},
            makeAction('6'),
            makeAction('7'),
            makeAction('8'),
            makeAction('9'),
        ];
        const initialProps: {linkedReportActionID?: string} = {linkedReportActionID: '2'};
        const {result, rerender} = renderHook(
            (props: {linkedReportActionID?: string}) =>
                useReportActionsPresentation({
                    visibleReportActions: separatedVisibleReportActions,
                    linkedReportActionID: props.linkedReportActionID,
                }),
            {initialProps},
        );

        expect(result.current.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3', '4', '5', '6', '7', '9']);
        expect(result.current.reportActionIDToDisplayIndex.get('2')).toBe(1);

        const displayStateSpy = jest.spyOn(ReportActionsUtils, 'getSystemMessageDisplayState');

        // When a same-screen link selects the second group's hidden interior
        rerender({linkedReportActionID: '8'});

        // Then reveal it on the first render and retain both groups after the link clears
        expect(displayStateSpy.mock.calls.at(0)?.at(2)).toEqual(['8']);
        expect(result.current.displayReportActions.map((reportAction) => reportAction.reportActionID)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
        expect(result.current.reportActionIDToDisplayIndex.get('8')).toBe(7);
        rerender({linkedReportActionID: undefined});
        expect(result.current.displayReportActions).toEqual(separatedVisibleReportActions);
        displayStateSpy.mockRestore();
    });

    it.each([false, true])('keeps revealed pagination members visible when older pages repartition same-actor groups (newest first: %s)', (newestFirst) => {
        const actions = [
            {...makeAction('1'), created: '2026-07-28 00:00:00.000'},
            {...makeAction('2'), created: '2026-07-30 20:00:00.000'},
            {...makeAction('3'), created: '2026-08-02 16:00:00.000'},
            {...makeAction('4'), created: '2026-08-05 17:00:00.000'},
            {...makeAction('5'), created: '2026-08-09 17:00:00.000'},
        ];
        const orderActions = (items: ReportAction[]) => (newestFirst ? items.toReversed() : items);
        const {result, rerender} = renderHook(({items}: {items: ReportAction[]}) => useReportActionsPresentation({visibleReportActions: items}), {
            initialProps: {items: orderActions(actions.slice(2))},
        });
        act(() => result.current.expandSystemMessageRun(['4']));
        rerender({items: orderActions(actions.slice(1))});
        expect(result.current.displayReportActions).toEqual(orderActions(actions.slice(1)));
        rerender({items: orderActions(actions)});
        expect(result.current.displayReportActions).toEqual(orderActions(actions));
    });

    it('keeps an unread member collapsed and maps its marker to the summary row', () => {
        const {result} = renderHook(() =>
            useReportActionsPresentation({
                visibleReportActions,
                unreadMarkerReportActionID: '3',
            }),
        );

        expect(result.current.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '5']);
        expect(result.current.runsByAnchorReportActionID.get('2')?.isExpanded).toBe(false);
        expect(result.current.unreadMarkerReportActionIndex).toBe(1);
    });
});
