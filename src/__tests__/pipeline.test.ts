import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { fetchEventModeEvents, fetchRawEvents, groupEventsByDay, processEvents } from '../lib/pipeline';
import { ENTITY, allDayEvent, makeConfig, timedEvent } from './fixtures';

const NOW = '2026-04-25T12:00:00';

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(NOW));
});

afterEach(() => {
	vi.useRealTimers();
});

describe('processEvents: filters', () => {
	test('passes through events with no filters set', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'A'),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'B'),
		];
		const [events, hidden] = processEvents(raw, cfg, 'Event');
		expect(events).toHaveLength(2);
		expect(hidden).toBe(0);
	});

	test('blocklist removes matching titles', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Standup', {
				entity: { ...ENTITY, blocklist: '^Standup$' },
			}),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'Lunch', {
				entity: { ...ENTITY, blocklist: '^Standup$' },
			}),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['Lunch']);
	});

	test('allowlist keeps only matching titles', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Important: A', {
				entity: { ...ENTITY, allowlist: '^Important' },
			}),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'Trivia', {
				entity: { ...ENTITY, allowlist: '^Important' },
			}),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['Important: A']);
	});

	test.each([
		['blocklistLocation', ['Party']],
		['allowlistLocation', ['Meeting']],
	])('%s matches a location with spaces', (option, expected) => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const entity = { ...ENTITY, [option]: '^Main Office' };
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Meeting', { entity, location: 'Main Office, Room 5' }),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'Party', { entity, location: 'Town Hall' }),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(expected);
	});

	// #1599: allowlist needs to match the original summary even when
	// titleReplace strips the matched prefix from the display title.
	test('allowlist matches rawTitle, then titleReplace strips for display', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Dinner = Sushi', {
				entity: {
					...ENTITY,
					allowlist: '^Dinner = ',
					titleReplace: [{ from: '^Dinner = ', to: '' }],
				},
			}),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'Standup', {
				entity: {
					...ENTITY,
					allowlist: '^Dinner = ',
					titleReplace: [{ from: '^Dinner = ', to: '' }],
				},
			}),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['Sushi']);
	});

	test('declined events filtered when showDeclined=false', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, showDeclined: false });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'A', {
				attendees: [{ self: true, responseStatus: 'declined' }],
			}),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'B'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['B']);
	});

	test('all-day events filtered when showAllDayEvents=false', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, showAllDayEvents: false });
		const raw = [
			allDayEvent('2026-04-25', '2026-04-26', 'AllDay'),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'Timed'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['Timed']);
	});

	test('finished events filtered when hideFinishedEvents=true', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, hideFinishedEvents: true });
		const raw = [
			timedEvent('2026-04-25T08:00:00', '2026-04-25T09:00:00', 'Finished'),
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Future'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['Future']);
	});

	test('maxEventCount trims and reports hidden', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, maxEventCount: 2 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'A'),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'B'),
			timedEvent('2026-04-27T14:00:00', '2026-04-27T15:00:00', 'C'),
			timedEvent('2026-04-28T14:00:00', '2026-04-28T15:00:00', 'D'),
		];
		const [events, hidden] = processEvents(raw, cfg, 'Event');
		expect(events).toHaveLength(2);
		expect(hidden).toBe(2);
	});

	test('softLimit allows overflow up to maxEventCount + softLimit', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, maxEventCount: 2, softLimit: 2 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'A'),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'B'),
			timedEvent('2026-04-27T14:00:00', '2026-04-27T15:00:00', 'C'),
			timedEvent('2026-04-28T14:00:00', '2026-04-28T15:00:00', 'D'),
		];
		const [events, hidden] = processEvents(raw, cfg, 'Event');
		// 4 events, maxEventCount=2, softLimit=2, threshold = 2+2 = 4. 4 > 4 is false, so no trim.
		expect(events).toHaveLength(4);
		expect(hidden).toBe(0);
	});

	test('hideDuplicates merges by title|start|end and joins origin names', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, hideDuplicates: true });
		const e1 = timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Sync', {
			entity: { entity: 'calendar.a', name: 'Calendar A' },
		});
		const e2 = timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Sync', {
			entity: { entity: 'calendar.b', name: 'Calendar B' },
		});
		const cfgWithBoth = makeConfig({
			maxDaysToShow: 7,
			hideDuplicates: true,
			entities: [
				{ entity: 'calendar.a', name: 'Calendar A' },
				{ entity: 'calendar.b', name: 'Calendar B' },
			],
		});
		const [events] = processEvents([e1, e2], cfgWithBoth, 'Event');
		expect(events).toHaveLength(1);
		expect(events[0].originName).toContain('Calendar A');
		expect(events[0].originName).toContain('Calendar B');
		void cfg;
	});

	test('multiday split applied when showMultiDay=true', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, showMultiDay: true });
		const raw = [timedEvent('2026-04-25T10:00:00', '2026-04-27T10:00:00', 'Trip')];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.length).toBeGreaterThan(1);
	});

	// Regression for #1658: entity-level showMultiDay should opt that calendar
	// into splitting even when the global setting is false. Allows swipe-card
	// per-day layouts where each card has maxDaysToShow=1 + a different
	// startDaysAhead and still surfaces in-progress multi-day events.
	test('entity-level showMultiDay splits even when global is false', () => {
		const cfg = makeConfig({
			maxDaysToShow: 1,
			startDaysAhead: 3,
			showMultiDay: false,
		});
		// Spans today+2..today+4 (NOW=2026-04-25 → 2026-04-27..2026-04-29 inclusive,
		// end exclusive 2026-04-30). The day-3 window covers 2026-04-28.
		const raw = [
			allDayEvent('2026-04-27', '2026-04-30', 'Trip', {
				entity: { ...ENTITY, showMultiDay: true },
			}),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events).toHaveLength(1);
		expect(events[0].title).toBe('Trip');
		// The surviving partial should sit on day 3 (2026-04-28), not the
		// original 2026-04-27 start.
		expect(events[0].startDateTime.format('YYYY-MM-DD')).toBe('2026-04-28');
	});

	test('Calendar mode does not apply maxDaysToShow window filter', () => {
		const cfg = makeConfig({ maxDaysToShow: 1 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today'),
			timedEvent('2026-05-15T14:00:00', '2026-05-15T15:00:00', 'FarFuture'),
		];
		const [events] = processEvents(raw, cfg, 'Calendar');
		expect(events).toHaveLength(2);
	});

	test('Event mode applies maxDaysToShow window filter', () => {
		const cfg = makeConfig({ maxDaysToShow: 2, startDaysAhead: 0 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today'),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'Tomorrow'),
			timedEvent('2026-04-30T14:00:00', '2026-04-30T15:00:00', 'TooFar'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).not.toContain('TooFar');
	});

	test('single-day window excludes all-day event on the following day (#1610)', () => {
		// today is 2026-04-25 per NOW. With startDaysAhead=3 and maxDaysToShow=1
		// the window covers 2026-04-28 only — the 2026-04-29 all-day event must not leak in.
		const cfg = makeConfig({ maxDaysToShow: 1, startDaysAhead: 3 });
		const raw = [
			timedEvent('2026-04-28T18:00:00', '2026-04-28T21:00:00', 'InWindow'),
			allDayEvent('2026-04-29', '2026-04-30', 'NextDayAllDay'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['InWindow']);
	});

	test('startTimeFilter / endTimeFilter restrict to time-of-day window', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const inWindow = timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'In', {
			entity: { ...ENTITY, startTimeFilter: '13:00', endTimeFilter: '17:00' },
		});
		const outWindow = timedEvent('2026-04-25T22:00:00', '2026-04-25T23:00:00', 'Out', {
			entity: { ...ENTITY, startTimeFilter: '13:00', endTimeFilter: '17:00' },
		});
		const [events] = processEvents([inWindow, outWindow], cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['In']);
	});

	test('Calendar mode keeps past all-day events within the visible month', () => {
		// Regression for Sourcery review on PR #1758: passesAllDayBeforeWindow
		// must not prune all-day events whose end is before now+startDaysAhead
		// when rendering a full month grid.
		const cfg = makeConfig({ maxDaysToShow: 7, startDaysAhead: 0 });
		const raw = [
			allDayEvent('2026-04-10', '2026-04-11', 'PastAllDayInMonth'),
			allDayEvent('2026-04-26', '2026-04-27', 'FutureAllDay'),
		];
		const [events] = processEvents(raw, cfg, 'Calendar');
		expect(events.map((e: { title: string }) => e.title)).toEqual(
			expect.arrayContaining(['PastAllDayInMonth', 'FutureAllDay']),
		);
	});

	test('Event mode still prunes all-day events that ended before the window starts', () => {
		const cfg = makeConfig({ maxDaysToShow: 7, startDaysAhead: 0 });
		const raw = [
			allDayEvent('2026-04-10', '2026-04-11', 'PastAllDay'),
			allDayEvent('2026-04-26', '2026-04-27', 'FutureAllDay'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		expect(events.map((e: { title: string }) => e.title)).toEqual(['FutureAllDay']);
	});

	// #1578 / #1600: showPastDaysOfWeek anchors the Event window to the start of
	// the current week so past days of this week stay visible. NOW = Saturday
	// 2026-04-25, firstDayOfWeek = 1 → window aligns Mon 2026-04-20 onwards.
	test('showPastDaysOfWeek keeps past timed events within the current week', () => {
		const cfg = makeConfig({
			maxDaysToShow: 7,
			startDaysAhead: 0,
			showPastDaysOfWeek: true,
			firstDayOfWeek: 1,
		});
		const raw = [
			timedEvent('2026-04-20T10:00:00', '2026-04-20T11:00:00', 'Monday'),
			timedEvent('2026-04-22T10:00:00', '2026-04-22T11:00:00', 'Wednesday'),
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today'),
			timedEvent('2026-04-26T10:00:00', '2026-04-26T11:00:00', 'Sunday'),
			timedEvent('2026-04-27T10:00:00', '2026-04-27T11:00:00', 'NextMonday'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['Monday', 'Wednesday', 'Today', 'Sunday']));
		expect(titles).not.toContain('NextMonday');
	});

	test('showPastDaysOfWeek keeps past all-day events within the current week', () => {
		const cfg = makeConfig({
			maxDaysToShow: 7,
			startDaysAhead: 0,
			showPastDaysOfWeek: true,
			firstDayOfWeek: 1,
		});
		const raw = [
			allDayEvent('2026-04-21', '2026-04-22', 'TuesdayAllDay'),
			allDayEvent('2026-04-13', '2026-04-14', 'LastWeekAllDay'),
			allDayEvent('2026-04-26', '2026-04-27', 'SundayAllDay'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['TuesdayAllDay', 'SundayAllDay']));
		expect(titles).not.toContain('LastWeekAllDay');
	});

	test('showPastDaysOfWeek respects firstDayOfWeek=0 (Sunday)', () => {
		const cfg = makeConfig({
			maxDaysToShow: 7,
			startDaysAhead: 0,
			showPastDaysOfWeek: true,
			firstDayOfWeek: 0,
		});
		// NOW = Saturday 2026-04-25 → with firstDayOfWeek=0, week is Sun 2026-04-19 – Sat 2026-04-25.
		const raw = [
			timedEvent('2026-04-19T10:00:00', '2026-04-19T11:00:00', 'Sunday'),
			timedEvent('2026-04-20T10:00:00', '2026-04-20T11:00:00', 'Monday'),
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today'),
			timedEvent('2026-04-26T10:00:00', '2026-04-26T11:00:00', 'NextSunday'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['Sunday', 'Monday', 'Today']));
		expect(titles).not.toContain('NextSunday');
	});
});

describe('Planner mode pipeline', () => {
	// NOW = 2026-04-25 (Saturday). With firstDayOfWeek=1 (Mon, default) and
	// plannerRollingWeek=false, the non-rolling planner aligns to Mon 2026-04-20
	// and ends Sun 2026-04-26.

	test('non-rolling planner enforces upper bound at the aligned week end', () => {
		// NOW = Saturday 2026-04-25, firstDayOfWeek = 1 → window aligns Mon 4/20 – Sun 4/26.
		// Lower-bound filtering is the responsibility of the HA API range query
		// (fetchRawEvents), so processEvents only enforces the upper bound here.
		const cfg = makeConfig({ plannerDaysToShow: 7, plannerRollingWeek: false, firstDayOfWeek: 1 });
		const raw = [
			timedEvent('2026-04-22T10:00:00', '2026-04-22T11:00:00', 'InsideMidWeek'),
			timedEvent('2026-04-26T10:00:00', '2026-04-26T11:00:00', 'InsideWeekEnd'),
			timedEvent('2026-04-27T10:00:00', '2026-04-27T11:00:00', 'AfterWeek'),
		];
		const [events] = processEvents(raw, cfg, 'Planner');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['InsideMidWeek', 'InsideWeekEnd']));
		expect(titles).not.toContain('AfterWeek');
	});

	test('rolling planner enforces upper bound at today + plannerDaysToShow', () => {
		// Rolling window: [today, today + plannerDaysToShow - 1].
		const cfg = makeConfig({ plannerDaysToShow: 7, plannerRollingWeek: true, firstDayOfWeek: 1 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today'),
			timedEvent('2026-05-01T10:00:00', '2026-05-01T11:00:00', 'Day7'),
			timedEvent('2026-05-02T10:00:00', '2026-05-02T11:00:00', 'Day8'),
		];
		const [events] = processEvents(raw, cfg, 'Planner');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['Today', 'Day7']));
		expect(titles).not.toContain('Day8');
	});

	test('entity-level maxDaysToShow narrows the planner window', () => {
		const cfg = makeConfig({ plannerDaysToShow: 7, plannerRollingWeek: true, firstDayOfWeek: 1 });
		const raw = [
			// Within global 7-day window but beyond the per-entity 2-day override.
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Today', {
				entity: { ...ENTITY, maxDaysToShow: 2 },
			}),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'Tomorrow', {
				entity: { ...ENTITY, maxDaysToShow: 2 },
			}),
			timedEvent('2026-04-28T14:00:00', '2026-04-28T15:00:00', 'BeyondEntityWindow', {
				entity: { ...ENTITY, maxDaysToShow: 2 },
			}),
		];
		const [events] = processEvents(raw, cfg, 'Planner');
		expect(events.map((e: { title: string }) => e.title)).not.toContain('BeyondEntityWindow');
	});

	test('entity-level maxDaysToShow narrows the event window', () => {
		const cfg = makeConfig({ maxDaysToShow: 14, startDaysAhead: 0 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Day0', {
				entity: { ...ENTITY, maxDaysToShow: 3 },
			}),
			timedEvent('2026-04-27T14:00:00', '2026-04-27T15:00:00', 'Day2', {
				entity: { ...ENTITY, maxDaysToShow: 3 },
			}),
			timedEvent('2026-04-30T14:00:00', '2026-04-30T15:00:00', 'BeyondEntityWindow', {
				entity: { ...ENTITY, maxDaysToShow: 3 },
			}),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		const titles = events.map((e: { title: string }) => e.title);
		expect(titles).toEqual(expect.arrayContaining(['Day0', 'Day2']));
		expect(titles).not.toContain('BeyondEntityWindow');
	});

	test('multiday split events are clamped to the planner window', () => {
		const cfg = makeConfig({
			plannerDaysToShow: 7,
			plannerRollingWeek: true,
			firstDayOfWeek: 1,
			showMultiDay: true,
		});
		// Spans 4 days starting today; without clamping all 4 partials would emit.
		// Set plannerDaysToShow lower than the span to assert clamping.
		const cfgNarrow = makeConfig({
			plannerDaysToShow: 2,
			plannerRollingWeek: true,
			firstDayOfWeek: 1,
			showMultiDay: true,
		});
		const raw = [timedEvent('2026-04-25T10:00:00', '2026-04-29T10:00:00', 'Trip')];
		const [events] = processEvents(raw, cfgNarrow, 'Planner');
		// Only the partials that start within today and tomorrow should remain.
		expect(events.length).toBeLessThan(4);
		expect(events.length).toBeGreaterThan(0);
		void cfg;
	});
});

describe('fetchRawEvents: API fetch window', () => {
	const DATE_FORMAT = 'YYYY-MM-DDTHH:mm:ss';
	const range = { start: dayjs('2026-04-01T00:00:00'), end: dayjs('2026-05-12T00:00:00') };
	const expectedFullStart = range.start.startOf('day').format(DATE_FORMAT);
	const expectedFullEnd = range.end.endOf('day').format(DATE_FORMAT);

	function makeHass() {
		const calls: string[] = [];
		const hass = {
			callApi: vi.fn((_method: string, url: string) => {
				calls.push(url);
				return Promise.resolve([]);
			}),
			states: {},
		};
		return { hass, calls };
	}

	test('Calendar mode ignores entity-level maxDaysToShow and uses full range', async () => {
		const cfg = makeConfig({ entities: [{ ...ENTITY, maxDaysToShow: 7 }] });
		const { hass, calls } = makeHass();

		await fetchRawEvents(hass, cfg, range, 'Calendar');

		expect(calls).toHaveLength(1);
		expect(calls[0]).toBe(`calendars/${ENTITY.entity}?start=${expectedFullStart}&end=${expectedFullEnd}`);
	});

	test('Event mode honours entity-level maxDaysToShow and truncates range', async () => {
		const cfg = makeConfig({ entities: [{ ...ENTITY, maxDaysToShow: 7 }] });
		const { hass, calls } = makeHass();

		await fetchRawEvents(hass, cfg, range, 'Event');

		const expectedTruncatedEnd = range.start.endOf('day').add(6, 'day').format(DATE_FORMAT);
		expect(calls).toHaveLength(1);
		expect(calls[0]).toBe(`calendars/${ENTITY.entity}?start=${expectedFullStart}&end=${expectedTruncatedEnd}`);
	});

	test('Planner mode honours entity-level maxDaysToShow and truncates range', async () => {
		const cfg = makeConfig({ entities: [{ ...ENTITY, maxDaysToShow: 3 }] });
		const { hass, calls } = makeHass();

		await fetchRawEvents(hass, cfg, range, 'Planner');

		const expectedTruncatedEnd = range.start.endOf('day').add(2, 'day').format(DATE_FORMAT);
		expect(calls).toHaveLength(1);
		expect(calls[0]).toBe(`calendars/${ENTITY.entity}?start=${expectedFullStart}&end=${expectedTruncatedEnd}`);
	});

	test('fetchEventModeEvents widens API window backwards when showPastDaysOfWeek is set', async () => {
		// NOW = Saturday 2026-04-25, firstDayOfWeek = 1 → start anchors to Mon 4/20.
		const cfg = makeConfig({
			maxDaysToShow: 7,
			startDaysAhead: 0,
			showPastDaysOfWeek: true,
			firstDayOfWeek: 1,
		});
		const { hass, calls } = makeHass();
		await fetchEventModeEvents(cfg, hass);
		expect(calls).toHaveLength(1);
		const expectedStart = dayjs('2026-04-20').startOf('day').format(DATE_FORMAT);
		expect(calls[0]).toContain(`start=${expectedStart}`);
	});

	test('raw events follow config.entities order regardless of response order', async () => {
		const first = { ...ENTITY, entity: 'calendar.first' };
		const second = { ...ENTITY, entity: 'calendar.second' };
		const cfg = makeConfig({ entities: [first, second] });
		const hass = {
			// The first calendar answers later than the second one.
			callApi: vi.fn((_method: string, url: string) =>
				url.startsWith('calendars/calendar.first')
					? new Promise((resolve) => setTimeout(() => resolve([{ summary: 'A' }]), 50))
					: Promise.resolve([{ summary: 'B' }]),
			),
			states: {},
		};

		const pending = fetchRawEvents(hass, cfg, range, 'Event');
		await vi.advanceTimersByTimeAsync(50);
		const { raw } = await pending;

		expect(raw.map((e: { calendarEntity: string }) => e.calendarEntity)).toEqual(['calendar.first', 'calendar.second']);
	});

	test('entity without maxDaysToShow uses full range in any mode', async () => {
		const cfg = makeConfig({ entities: [{ ...ENTITY }] });

		for (const mode of ['Calendar', 'Event', 'Planner'] as const) {
			const { hass, calls } = makeHass();
			await fetchRawEvents(hass, cfg, range, mode);
			expect(calls).toHaveLength(1);
			expect(calls[0]).toBe(`calendars/${ENTITY.entity}?start=${expectedFullStart}&end=${expectedFullEnd}`);
		}
	});
});

describe('groupEventsByDay', () => {
	test('groups by daysToSort key', () => {
		const cfg = makeConfig({ maxDaysToShow: 7 });
		const raw = [
			timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'A'),
			timedEvent('2026-04-25T16:00:00', '2026-04-25T17:00:00', 'B'),
			timedEvent('2026-04-26T14:00:00', '2026-04-26T15:00:00', 'C'),
		];
		const [events] = processEvents(raw, cfg, 'Event');
		const groups = groupEventsByDay(events);
		expect(groups).toHaveLength(2);
		expect(groups[0]).toHaveLength(2);
		expect(groups[1]).toHaveLength(1);
	});

	// Regression for #1754: in Planner mode with rolling week, a multi-day event
	// that started in the past is clamped to today by startTimeToShow and bucketed
	// under today's daysToSort. The view derives its row label from this same
	// startTimeToShow so the label matches the bucket (not the event's real
	// past start date).
	test('past-starting multi-day events use startTimeToShow for the date label', () => {
		const cfg = makeConfig({
			plannerDaysToShow: 7,
			plannerRollingWeek: true,
			firstDayOfWeek: 1,
			showMultiDay: false,
		});
		const raw = [allDayEvent('2026-04-07', '2026-05-30', 'Trip')];
		const [events] = processEvents(raw, cfg, 'Planner');
		const groups = groupEventsByDay(events);
		expect(groups).toHaveLength(1);
		const today = dayjs('2026-04-25').startOf('day');
		const first = groups[0][0] as unknown as {
			startTimeToShow: dayjs.Dayjs;
			startDateTime: dayjs.Dayjs;
		};
		expect(first.startTimeToShow.format('YYYY-MM-DD')).toBe(today.format('YYYY-MM-DD'));
		expect(first.startDateTime.format('YYYY-MM-DD')).toBe('2026-04-07');
	});
});
