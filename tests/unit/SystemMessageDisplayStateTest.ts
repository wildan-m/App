import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import {
    getSortedReportActions,
    getSystemMessageDisplayState,
    isCollapsibleSystemMessageAction,
    isSimpleMessageAction,
    isSystemMessageAction,
    withDEWRoutedActionsArray,
} from '../../src/libs/ReportActionsUtils';
import {buildSystemAction} from '../utils/ReportTestUtils';

const makeAction = (reportActionID: string, actionName: ReportAction['actionName'], overrides: Partial<ReportAction> = {}) => buildSystemAction(reportActionID, {actionName, ...overrides});

const OLD_DOT_SYSTEM_MESSAGE_ACTION_TYPES = [
    CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
    CONST.REPORT.ACTIONS.TYPE.CHANGE_TYPE,
    CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
    CONST.REPORT.ACTIONS.TYPE.MANAGER_ATTACH_RECEIPT,
    CONST.REPORT.ACTIONS.TYPE.MANAGER_DETACH_RECEIPT,
    CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
    CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION,
    CONST.REPORT.ACTIONS.TYPE.OUTDATED_BANK_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACCOUNT_CHANGED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
    CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT,
    CONST.REPORT.ACTIONS.TYPE.SHARE,
    CONST.REPORT.ACTIONS.TYPE.STRIPE_PAID,
    CONST.REPORT.ACTIONS.TYPE.UNSHARE,
    CONST.REPORT.ACTIONS.TYPE.DELETED_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.DONATION,
    CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_QUICK_BOOKS,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
] as const;

const NON_COLLAPSIBLE_SYSTEM_MESSAGE_ACTION_TYPES = [
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
    CONST.REPORT.ACTIONS.TYPE.OUTDATED_BANK_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACCOUNT_CHANGED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
    CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP,
] as const;

describe('system message presentation', () => {
    describe('classification', () => {
        it.each([
            CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED,
            CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION,
            CONST.REPORT.ACTIONS.TYPE.MERGED_EXPENSE_DELETED,
            CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
        ])('retains the dedicated simple-message renderer for %s', (actionName) => {
            // Given an upstream action whose renderer was moved behind the shared classifier
            const action = makeAction('1', actionName);
            // When routing its content
            // Then preserve its dedicated renderer instead of generic fallback content
            expect(isSimpleMessageAction(action)).toBe(true);
        });

        it.each([
            CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
            CONST.REPORT.ACTIONS.TYPE.APPROVED,
            CONST.REPORT.ACTIONS.TYPE.FORWARDED,
            CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
            CONST.REPORT.ACTIONS.TYPE.HOLD,
            CONST.REPORT.ACTIONS.TYPE.REJECTED,
            CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM,
            CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
            CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
            CONST.REPORT.ACTIONS.TYPE.MOVED,
            CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION,
            CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE,
            CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE,
            CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS,
            CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION,
            CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
            CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN,
            CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN,
            CONST.REPORT.ACTIONS.TYPE.CARD_DEACTIVATED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
            CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED,
            CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_MATCH_VENDOR,
            CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
            CONST.REPORT.ACTIONS.TYPE.RENAMED,
            CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
            CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN,
            CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING,
            CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN,
            CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE,
            CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
            CONST.REPORT.ACTIONS.TYPE.REROUTE,
            CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER,
            CONST.REPORT.ACTIONS.TYPE.REMOVED_FROM_APPROVAL_CHAIN,
            CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED,
            CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
            CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
        ])('classifies the passive audit action %s as a system message', (actionName) => {
            // Given an explicitly supported audit action
            // When selecting its presentation
            // Then classify it as passive audit content
            expect(isSystemMessageAction(makeAction('1', actionName))).toBe(true);
        });

        it('classifies payment audit actions without sweeping in interactive money requests', () => {
            const paymentAction = makeAction('1', CONST.REPORT.ACTIONS.TYPE.IOU, {
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                },
            });
            const requestAction = makeAction('2', CONST.REPORT.ACTIONS.TYPE.IOU, {
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                },
            });

            expect(isSystemMessageAction(paymentAction)).toBe(true);
            expect(isCollapsibleSystemMessageAction(paymentAction)).toBe(true);
            expect(isSystemMessageAction(requestAction)).toBe(false);
            expect(isCollapsibleSystemMessageAction(requestAction)).toBe(false);
        });

        it.each(OLD_DOT_SYSTEM_MESSAGE_ACTION_TYPES)('classifies the legacy audit action %s as a system message', (actionName) => {
            // Given an explicitly supported audit action
            // When selecting its presentation
            // Then classify it as passive audit content
            expect(isSystemMessageAction(makeAction('1', actionName))).toBe(true);
        });

        it.each(NON_COLLAPSIBLE_SYSTEM_MESSAGE_ACTION_TYPES)('keeps error or reimbursement state %s outside collapsed runs', (actionName) => {
            // Given an error or reimbursement status the user must see
            const action = makeAction('1', actionName);
            // When deciding whether the audit row can collapse
            // Then preserve its standalone feedback
            expect(isSystemMessageAction(action)).toBe(true);
            expect(isCollapsibleSystemMessageAction(action)).toBe(false);
        });

        it.each([
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DISABLED_FIELDS,
            CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            CONST.REPORT.ACTIONS.TYPE.CREATED,
            CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            CONST.REPORT.ACTIONS.TYPE.IOU,
            CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW,
            CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
            CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER,
            CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED,
            CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE,
        ])('does not classify the chat, structural, task, or actionable row %s as a system message', (actionName) => {
            // Given an interactive, structural, or unsupported action
            // When selecting its presentation
            // Then do not absorb it into passive audit groups
            expect(isSystemMessageAction(makeAction('1', actionName))).toBe(false);
        });

        it.each<Partial<ReportAction>>([
            {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            {errors: {field: 'Could not update'}},
            {originalMessage: {reasoning: 'The expense was changed automatically.'}},
        ])('keeps a passive update standalone when it needs attention: %s', (overrides) => {
            // Given a passive update with pending state, an error, or an Explain control
            const action = makeAction('1', CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, overrides);
            // When classifying the row
            // Then its attention feedback must remain visible outside collapsed runs
            expect(isSystemMessageAction(action)).toBe(true);
            expect(isCollapsibleSystemMessageAction(action)).toBe(false);
        });
    });

    describe('display state', () => {
        const systemAction = (reportActionID: string, overrides: Partial<ReportAction> = {}) => makeAction(reportActionID, CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, overrides);
        const chatAction = (reportActionID: string) => makeAction(reportActionID, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);

        describe('without Array.prototype.toReversed', () => {
            let originalDescriptor: PropertyDescriptor | undefined;

            beforeEach(() => {
                originalDescriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'toReversed');
                Reflect.deleteProperty(Array.prototype, 'toReversed');
            });

            afterEach(() => {
                if (originalDescriptor) {
                    // eslint-disable-next-line no-extend-native -- Restore the exact native descriptor so the compatibility test cannot affect other tests.
                    Object.defineProperty(Array.prototype, 'toReversed', originalDescriptor);
                } else {
                    Reflect.deleteProperty(Array.prototype, 'toReversed');
                }
            });

            it.each([false, true].flatMap((newestFirst) => ['collapsed', 'expanded', 'linked', 'chat'].map((scenario) => ({newestFirst, scenario}))))(
                'preserves $scenario presentation and input references (newest first: $newestFirst)',
                ({newestFirst, scenario}) => {
                    // Given frozen input in either list direction on a browser without the newer array method
                    const chronologicalActions =
                        scenario === 'chat'
                            ? [chatAction('1'), chatAction('2'), chatAction('3'), chatAction('4'), chatAction('5')]
                            : [systemAction('1'), systemAction('2'), systemAction('3'), systemAction('4'), chatAction('5')];
                    const actions = newestFirst ? [...chronologicalActions].reverse() : [...chronologicalActions];
                    const originalActions = [...actions];
                    Object.freeze(actions);

                    // When grouping or expanding the updates without native toReversed support
                    expect(Array.prototype.toReversed).toBeUndefined();
                    const state = getSystemMessageDisplayState(actions, new Set(scenario === 'expanded' ? ['2'] : []), scenario === 'linked' ? ['2'] : []);

                    // Then preserve the boundaries, segment anchors, chronological members, display indices and caller-owned references
                    const anchorID = newestFirst ? '3' : '2';
                    const collapsedIDs = newestFirst ? ['5', '4', '3', '1'] : ['1', '2', '4', '5'];
                    const expectedIDs = scenario === 'collapsed' ? collapsedIDs : originalActions.map((action) => action.reportActionID);
                    expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(expectedIDs);
                    expect(state.reportActionIDToDisplayIndex.size).toBe(actions.length);
                    expect(state.runsByAnchorReportActionID.size).toBe(scenario === 'chat' ? 0 : 1);
                    if (scenario !== 'chat') {
                        expect(state.runsByAnchorReportActionID.get(anchorID)).toEqual({
                            reportActionIDs: ['2', '3'],
                            earliestReportAction: chronologicalActions.at(1),
                            isExpanded: scenario !== 'collapsed',
                        });
                        expect(state.runsByAnchorReportActionID.get(anchorID)?.earliestReportAction).toBe(chronologicalActions.at(1));
                    }
                    const hiddenIDs = new Set(scenario === 'collapsed' ? ['2', '3'] : []);
                    const anchorDisplayIndex = expectedIDs.indexOf(anchorID);
                    for (const [index, action] of actions.entries()) {
                        expect(action).toBe(originalActions.at(index));
                        const displayIndex = hiddenIDs.has(action.reportActionID) ? anchorDisplayIndex : expectedIDs.indexOf(action.reportActionID);
                        expect(state.reportActionIDToDisplayIndex.get(action.reportActionID)).toBe(displayIndex);
                        expect(state.displayReportActions.at(displayIndex)).toBe(hiddenIDs.has(action.reportActionID) ? chronologicalActions.at(newestFirst ? 2 : 1) : action);
                    }
                },
            );

            it.each([{actions: []}, {actions: [systemAction('1')]}])('preserves an empty or single-action report: %s', ({actions}) => {
                // Given too few actions to form a group, with mutation prohibited
                const originalActions = [...actions];
                Object.freeze(actions);

                // When presenting the report without the newer array method
                const state = getSystemMessageDisplayState(actions, new Set());

                // Then keep every original action and its display index without creating a group
                expect(state.displayReportActions).toEqual(originalActions);
                expect(state.runsByAnchorReportActionID.size).toBe(0);
                expect(state.reportActionIDToDisplayIndex.size).toBe(actions.length);
                for (const [index, action] of actions.entries()) {
                    expect(action).toBe(originalActions.at(index));
                    expect(state.displayReportActions.at(index)).toBe(action);
                    expect(state.reportActionIDToDisplayIndex.get(action.reportActionID)).toBe(index);
                }
            });
        });

        it.each([{actions: []}, {actions: [systemAction('1')]}])('does not collapse fewer than two updates: %s', ({actions}) => {
            // Given an empty list or one update
            // When constructing its presentation
            const state = getSystemMessageDisplayState(actions, new Set());
            // Then all actions stay visible without a summary
            expect(state.displayReportActions).toEqual(actions);
            expect(state.runsByAnchorReportActionID.size).toBe(0);
            expect(state.reportActionIDToDisplayIndex.size).toBe(actions.length);
        });

        it.each([CONST.REPORT.ACTIONS.TYPE.SUBMITTED, CONST.REPORT.ACTIONS.TYPE.FORWARDED])(
            'keeps a dynamic external workflow %s action separate from the Concierge routed action',
            (actionName) => {
                const sourceAction = makeAction('1', actionName, {
                    originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'workflow@example.com'},
                });
                const actions = withDEWRoutedActionsArray([sourceAction]);
                const collapsedState = getSystemMessageDisplayState(actions, new Set());
                const expandedState = getSystemMessageDisplayState(actions, new Set(['1DEW']));

                expect(actions.map((action) => action.actionName)).toEqual([actionName, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED]);
                expect(actions.every((action) => isSystemMessageAction(action))).toBe(true);
                expect(actions.every((action) => isCollapsibleSystemMessageAction(action))).toBe(true);
                expect(collapsedState.displayReportActions).toEqual(actions);
                expect(collapsedState.runsByAnchorReportActionID.size).toBe(0);
                expect(expandedState.displayReportActions).toEqual(actions);
            },
        );

        it('collapses only the interior of a run of three or more system messages', () => {
            // Given consecutive passive updates, including muted audit types and one whose thread was opened without any replies
            const actions = [
                systemAction('1', {childReportID: 'thread-report', childVisibleActionCount: 0, childCommenterCount: 0}),
                makeAction('2', CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION),
                makeAction('3', CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT),
                systemAction('4'),
                systemAction('5'),
            ];
            // When constructing their presentation
            const state = getSystemMessageDisplayState(actions, new Set());

            // Then the first and last updates stay visible and one summary represents only the interior members
            expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '5']);
            expect(state.runsByAnchorReportActionID.get('2')).toEqual({
                reportActionIDs: ['2', '3', '4'],
                earliestReportAction: actions.at(1),
                isExpanded: false,
            });
            expect([...state.reportActionIDToDisplayIndex.entries()]).toEqual([
                ['1', 0],
                ['2', 1],
                ['3', 1],
                ['4', 1],
                ['5', 2],
            ]);
        });

        it('leaves a group of two updates unchanged', () => {
            // Given only two consecutive passive updates
            const actions = [systemAction('1'), systemAction('2')];
            // When constructing their presentation
            const state = getSystemMessageDisplayState(actions, new Set());
            // Then both stay visible without a summary
            expect(state.displayReportActions).toEqual(actions);
            expect(state.runsByAnchorReportActionID.size).toBe(0);
        });

        it.each([false, true])('keeps short groups on either side of a chat message unchanged (newest first: %s)', (newestFirst) => {
            // Given two groups of two separated by a normal chat message
            const chronologicalActions = [systemAction('1'), systemAction('2'), chatAction('3'), systemAction('4'), systemAction('5')];
            const actions = newestFirst ? [...chronologicalActions].reverse() : chronologicalActions;
            // When constructing the display list in either report layout direction
            const state = getSystemMessageDisplayState(actions, new Set());
            // Then the chat message ends each group and groups of two remain unchanged
            expect(state.displayReportActions).toEqual(actions);
            expect(state.runsByAnchorReportActionID.size).toBe(0);
        });

        it.each(
            [
                systemAction('3', {error: 'Could not update'}),
                systemAction('3', {originalMessage: {reasoning: 'The expense was changed automatically.'}}),
                systemAction('3', {childReportID: 'thread-report', childVisibleActionCount: 1, childCommenterCount: 1}),
            ].flatMap((protectedAction) => [
                {protectedAction, newestFirst: false},
                {protectedAction, newestFirst: true},
            ]),
        )('keeps attention feedback visible inside a group, with a collapsed section on either side (newest first: $newestFirst): $protectedAction', ({protectedAction, newestFirst}) => {
            // Given one same-actor group whose middle member needs the user's attention
            const chronologicalActions = [systemAction('1'), systemAction('2'), protectedAction, systemAction('4'), systemAction('5')];
            const actions = newestFirst ? [...chronologicalActions].reverse() : chronologicalActions;
            // When constructing the display list in either report layout direction
            const state = getSystemMessageDisplayState(actions, new Set());
            // Then the attention row stays visible between two separately collapsible sections
            expect(isCollapsibleSystemMessageAction(protectedAction)).toBe(false);
            expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(newestFirst ? ['5', '4', '3', '2', '1'] : ['1', '2', '3', '4', '5']);
            expect([...state.runsByAnchorReportActionID.keys()].sort()).toEqual(['2', '4']);
            expect(state.runsByAnchorReportActionID.get('2')?.reportActionIDs).toEqual(['2']);
            expect(state.runsByAnchorReportActionID.get('4')?.reportActionIDs).toEqual(['4']);
        });

        it.each([false, true])('restores every member and display index when expanded (newest first: %s)', (newestFirst) => {
            // Given one group in either list direction
            const chronologicalActions = [systemAction('1'), systemAction('2'), systemAction('3'), systemAction('4')];
            const actions = newestFirst ? [...chronologicalActions].reverse() : chronologicalActions;
            // When a hidden member is expanded
            const state = getSystemMessageDisplayState(actions, new Set(['2']));
            // Then every original row returns in list order with its displayed index
            expect(state.displayReportActions).toEqual(actions);
            expect(state.runsByAnchorReportActionID.get(newestFirst ? '3' : '2')?.isExpanded).toBe(true);
            for (const [index, action] of actions.entries()) {
                expect(state.reportActionIDToDisplayIndex.get(action.reportActionID)).toBe(index);
            }
        });

        it('force-expands a collapsed section containing a linked target', () => {
            const actions = [systemAction('1'), systemAction('2'), systemAction('3'), systemAction('4')];
            const state = getSystemMessageDisplayState(actions, new Set(), ['3']);

            expect(state.displayReportActions).toEqual(actions);
            expect(state.runsByAnchorReportActionID.get('2')?.isExpanded).toBe(true);
            expect(state.reportActionIDToDisplayIndex.get('3')).toBe(2);
        });

        it.each([false, true])('groups updates regardless of elapsed time in either list direction (newest first: %s)', (newestFirst) => {
            // Given four same-actor updates spanning more than a week
            const actions = [
                systemAction('1', {created: '2026-07-28 00:00:00.000'}),
                systemAction('2', {created: '2026-07-30 20:00:00.000'}),
                systemAction('3', {created: '2026-08-02 16:00:00.000'}),
                systemAction('4', {created: '2026-08-05 17:00:00.000'}),
            ];
            // When constructing the display list in either report layout direction
            const state = getSystemMessageDisplayState(newestFirst ? [...actions].reverse() : actions, new Set());
            // Then elapsed time never splits the group: the boundaries stay visible around one interior summary
            expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(newestFirst ? ['4', '3', '1'] : ['1', '2', '4']);
            expect([...state.runsByAnchorReportActionID.values()].map((run) => run.reportActionIDs)).toEqual([['2', '3']]);
            expect(state.runsByAnchorReportActionID.get(newestFirst ? '3' : '2')?.earliestReportAction).toBe(actions.at(1));
            expect(state.reportActionIDToDisplayIndex.get('1')).toBe(newestFirst ? 2 : 0);
            expect(state.reportActionIDToDisplayIndex.get('3')).toBe(1);
        });

        it.each([false, true])('collapses updates when CREATED has a later timestamp (newest first: %s)', (newestFirst) => {
            const createdAction = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, {created: '2026-07-30 10:04:00.000'});
            const firstUpdate = systemAction('2', {created: '2026-07-30 10:00:00.000'});
            const secondUpdate = systemAction('3', {created: '2026-07-30 10:01:00.000'});
            const thirdUpdate = systemAction('4', {created: '2026-07-30 10:02:00.000'});
            const fourthUpdate = systemAction('5', {created: '2026-07-30 10:03:00.000'});
            const actions = getSortedReportActions([firstUpdate, createdAction, secondUpdate, thirdUpdate, fourthUpdate], newestFirst);
            const anchorID = newestFirst ? '4' : '3';
            const state = getSystemMessageDisplayState(actions, new Set());

            expect(state.displayReportActions).toEqual(newestFirst ? [fourthUpdate, thirdUpdate, firstUpdate, createdAction] : [createdAction, firstUpdate, secondUpdate, fourthUpdate]);
            expect(state.runsByAnchorReportActionID.size).toBe(1);
            expect(state.runsByAnchorReportActionID.get(anchorID)).toEqual({
                reportActionIDs: ['3', '4'],
                earliestReportAction: secondUpdate,
                isExpanded: false,
            });
            expect(state.reportActionIDToDisplayIndex.get('1')).toBe(newestFirst ? 3 : 0);
            expect(state.reportActionIDToDisplayIndex.get('2')).toBe(newestFirst ? 2 : 1);
            expect(state.reportActionIDToDisplayIndex.get('3')).toBe(newestFirst ? 1 : 2);
            expect(state.reportActionIDToDisplayIndex.get('4')).toBe(newestFirst ? 1 : 2);
            expect(state.reportActionIDToDisplayIndex.get('5')).toBe(newestFirst ? 0 : 3);

            const expandedState = getSystemMessageDisplayState(actions, new Set([anchorID]));

            expect(expandedState.displayReportActions).toEqual(actions);
            expect(expandedState.runsByAnchorReportActionID.get(anchorID)?.isExpanded).toBe(true);
            for (const [index, action] of actions.entries()) {
                expect(expandedState.reportActionIDToDisplayIndex.get(action.reportActionID)).toBe(index);
            }
        });

        const legacyDelegateMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>['originalMessage'] & {delegateAccountID: number} = {delegateAccountID: 2};
        const historySupportMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>['originalMessage'] & {supportAccountID: number} = {supportAccountID: 2};
        it.each([{actorAccountID: 2}, {delegateAccountID: 2}, {originalMessage: legacyDelegateMessage}, {supportAccountID: 2}, {originalMessage: historySupportMessage}])(
            'keeps different actor/delegate/support agent identities in separate runs: %s',
            (overrides) => {
                // Given updates attributed to different users, delegates or support agents acting as the customer
                const actions = [systemAction('1'), systemAction('2', overrides), systemAction('3', overrides), systemAction('4', overrides)];
                // When constructing same-user groups
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then the identity change starts a separate group and only the new group's interior collapses
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3', '4']);
                expect([...state.runsByAnchorReportActionID.keys()]).toEqual(['3']);
                expect(state.runsByAnchorReportActionID.get('3')?.reportActionIDs).toEqual(['3']);
            },
        );

        it('groups actions attributed to the same admin even when the raw submission actor differs', () => {
            const actions = [makeAction('1', CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {adminAccountID: 2}), systemAction('2', {actorAccountID: 2}), systemAction('3', {actorAccountID: 2})];
            const state = getSystemMessageDisplayState(actions, new Set());
            expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3']);
            expect(state.runsByAnchorReportActionID.get('2')?.reportActionIDs).toEqual(['2']);
        });

        it('does not combine admin-submitted or automated updates with a different displayed actor', () => {
            const actions = [
                makeAction('1', CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {adminAccountID: 2}),
                makeAction('2', CONST.REPORT.ACTIONS.TYPE.SUBMITTED),
                makeAction('3', CONST.REPORT.ACTIONS.TYPE.APPROVED, {originalMessage: {amount: 100, currency: CONST.CURRENCY.USD, expenseReportID: 'report', automaticAction: true}}),
            ];
            expect(getSystemMessageDisplayState(actions, new Set()).displayReportActions).toEqual(actions);
        });

        it('does not combine Concierge updates assisted by different human agents', () => {
            const firstMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>['originalMessage'] & {humanAgentAccountID: number} = {humanAgentAccountID: 2};
            const secondMessage: typeof firstMessage = {humanAgentAccountID: 3};
            const actions = [
                systemAction('1', {actorAccountID: CONST.ACCOUNT_ID.CONCIERGE, originalMessage: firstMessage}),
                systemAction('2', {actorAccountID: CONST.ACCOUNT_ID.CONCIERGE, originalMessage: secondMessage}),
            ];
            expect(getSystemMessageDisplayState(actions, new Set()).displayReportActions).toEqual(actions);
        });

        describe('exempt notice deduplication', () => {
            const failureAction = (reportActionID: string, overrides: Partial<ReportAction> = {}) =>
                makeAction(reportActionID, CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED, {
                    originalMessage: {message: 'Failed to submit the report'},
                    message: [{type: 'TEXT', html: 'Failed to submit the report', text: 'Failed to submit the report'}],
                    ...overrides,
                });

            it('collapses the middle of five identical exempt notices and keeps the boundaries visible', () => {
                // Given five consecutive identical submission-failure notices from the same actor, days apart
                const actions = ['1', '2', '3', '4', '5'].map((reportActionID, index) => failureAction(reportActionID, {created: `2026-07-${10 + index} 00:00:00.000`}));
                // When constructing their presentation
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then only the boundaries stay visible around one "3 additional updates" summary of the earlier duplicates
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '5']);
                expect(state.runsByAnchorReportActionID.get('2')?.reportActionIDs).toEqual(['2', '3', '4']);
            });

            it('keeps the last occurrence of each identical series of exempt notices visible', () => {
                // Given two different exempt notices repeating inside one same-actor group
                const otherNotice = (reportActionID: string) =>
                    failureAction(reportActionID, {
                        originalMessage: {message: 'Could not reach the accounting integration'},
                        message: [{type: 'TEXT', html: 'Could not reach the accounting integration', text: 'Could not reach the accounting integration'}],
                    });
                const actions = [failureAction('1'), failureAction('2'), otherNotice('3'), otherNotice('4'), failureAction('5')];
                // When constructing their presentation
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then only the earlier duplicate within a series collapses; the last of each series stays visible
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3', '4', '5']);
                expect([...state.runsByAnchorReportActionID.keys()]).toEqual(['3']);
                expect(state.runsByAnchorReportActionID.get('3')?.reportActionIDs).toEqual(['3']);
            });

            it('keeps a protected interior notice visible between separately collapsed sections', () => {
                // Given identical failure notices followed by further same-actor updates
                const actions = [failureAction('1'), failureAction('2'), failureAction('3'), systemAction('4'), systemAction('5'), systemAction('6')];
                // When constructing their presentation
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then the protected last duplicate stays visible with an expandable section on either side
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3', '4', '6']);
                expect([...state.runsByAnchorReportActionID.keys()]).toEqual(['2', '4']);
                expect(state.runsByAnchorReportActionID.get('2')?.reportActionIDs).toEqual(['2']);
                expect(state.runsByAnchorReportActionID.get('4')?.reportActionIDs).toEqual(['4', '5']);
            });

            it('treats notices as identical when only timestamps and identifiers differ', () => {
                // Given identical notices whose created and lastModified fields differ
                const staleFailureMessage = (lastModified: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>['originalMessage'] & {lastModified: string} => ({
                    message: 'Failed to submit the report',
                    lastModified,
                });
                const actions = [
                    failureAction('10', {created: '2026-07-01 00:00:00.000', originalMessage: staleFailureMessage('2026-07-01 00:00:00.000')}),
                    failureAction('20', {created: '2026-07-05 00:00:00.000', originalMessage: staleFailureMessage('2026-07-05 00:00:00.000')}),
                    failureAction('30', {created: '2026-07-09 00:00:00.000', originalMessage: staleFailureMessage('2026-07-09 00:00:00.000')}),
                    failureAction('40', {created: '2026-07-12 00:00:00.000'}),
                ];
                // When constructing their presentation
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then the volatile fields do not stop deduplication of the earlier duplicates
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['10', '20', '40']);
                expect(state.runsByAnchorReportActionID.get('20')?.reportActionIDs).toEqual(['20', '30']);
            });

            it('never hides an exempt duplicate that still carries pending or error feedback', () => {
                // Given an earlier duplicate that is still pending
                const actions = [failureAction('1'), failureAction('2', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}), failureAction('3'), failureAction('4')];
                // When constructing their presentation
                const state = getSystemMessageDisplayState(actions, new Set());
                // Then the pending duplicate stays visible and only the remaining interior duplicate collapses
                expect(state.displayReportActions.map((action) => action.reportActionID)).toEqual(['1', '2', '3', '4']);
                expect([...state.runsByAnchorReportActionID.keys()]).toEqual(['3']);
                expect(state.runsByAnchorReportActionID.get('3')?.reportActionIDs).toEqual(['3']);
            });
        });
    });
});
