import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import relativeTime from 'dayjs/plugin/relativeTime';
import { describe, expect, test, vi } from 'vitest';

import { getDefaultConfig } from '../helpers/get-default-config';
import { ICardHost } from '../lib/card-host.interface';
import { getCalendarDescriptionHTML, isUnsafeUrlScheme } from '../lib/common.html';
import EventClass from '../lib/event.class';
import { CalendarView } from '../lib/views/CalendarView';
import { EventView } from '../lib/views/EventView';
import { InlineCalendarView } from '../lib/views/InlineCalendarView';
import { PlannerView } from '../lib/views/PlannerView';
import { HomeAssistant } from '../types/homeassistant';
import { makeConfig, timedEvent } from './fixtures';

dayjs.extend(isoWeek);
dayjs.extend(relativeTime);

function makeHost(): ICardHost {
	return {
		setLoading: vi.fn(),
		scheduleRender: vi.fn(),
		openEventDetail: vi.fn(),
	};
}

describe('getDefaultConfig', () => {
	test('ignores non-calendar entities that happen to contain "calendar" in their id', () => {
		const hass = {
			states: {
				'sensor.my_calendar_count': {
					entity_id: 'sensor.my_calendar_count',
					state: '3',
					attributes: {},
				},
				'calendar.family': {
					entity_id: 'calendar.family',
					state: 'off',
					attributes: { icon: 'mdi:calendar' },
				},
			},
		} as unknown as HomeAssistant;

		const stub = getDefaultConfig(hass);
		expect(stub.entities[0].entity).toBe('calendar.family');
	});
});

describe('isUnsafeUrlScheme', () => {
	test('blocks javascript:, data:, and vbscript: schemes regardless of case, whitespace, or control chars', () => {
		expect(isUnsafeUrlScheme('javascript:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('  JaVaScRiPt:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('java\tscript:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('java\nscript:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('data:text/html,<script>alert(1)</script>')).toBe(true);
		expect(isUnsafeUrlScheme('vbscript:msgbox(1)')).toBe(true);
		expect(isUnsafeUrlScheme('file:///etc/passwd')).toBe(true);
	});

	test('allows safe schemes and relative URLs', () => {
		expect(isUnsafeUrlScheme('https://example.com')).toBe(false);
		expect(isUnsafeUrlScheme('mailto:user@example.com')).toBe(false);
		expect(isUnsafeUrlScheme('tel:+441234567890')).toBe(false);
		expect(isUnsafeUrlScheme('/calendar/event')).toBe(false);
	});
});

describe('getCalendarDescriptionHTML', () => {
	test('returns an empty template instead of a semicolon when description is missing', () => {
		const cfg = makeConfig();
		const ev = new EventClass(timedEvent('2026-04-25T10:00:00', '2026-04-25T11:00:00', 'No desc'), cfg);
		const tpl = getCalendarDescriptionHTML(cfg, ev);
		expect(tpl.strings.join('')).toBe('');
	});
});

describe('view hasEvents with empty placeholder days', () => {
	test('EventView.hasEvents is false when showNoEventDays fills only empty placeholders', async () => {
		const view = new EventView(makeHost());
		const hass = {
			states: {},
			callApi: vi.fn().mockResolvedValue([]),
		} as unknown as HomeAssistant;
		const cfg = makeConfig({ showNoEventDays: true, maxDaysToShow: 3 });

		await view.update(hass, cfg);
		expect(view.hasEvents).toBe(false);
	});

	test('PlannerView.hasEvents is false when calendar returns no events', async () => {
		const view = new PlannerView(makeHost());
		const hass = {
			states: {},
			callApi: vi.fn().mockResolvedValue([]),
		} as unknown as HomeAssistant;
		const cfg = makeConfig({ defaultMode: 'Planner', plannerDaysToShow: 3 });

		await view.update(hass, cfg);
		expect(view.hasEvents).toBe(false);
	});

	test('EventView inserts today placeholder when showNoEventsForToday is enabled on an empty calendar', async () => {
		const view = new EventView(makeHost());
		const hass = {
			states: {},
			callApi: vi.fn().mockResolvedValue([]),
		} as unknown as HomeAssistant;
		const cfg = makeConfig({ showNoEventsForToday: true, maxDaysToShow: 7 });

		await view.update(hass, cfg);
		expect(view.hasEvents).toBe(false);
		const tpl = view.render();
		expect(tpl.strings.join('')).toContain('hidden-events');
	});

	test('EventView discards stale in-flight fetch results when a newer update starts', async () => {
		const view = new EventView(makeHost());
		let resolveFirst!: (val: unknown[]) => void;
		const firstPromise = new Promise<unknown[]>((r) => {
			resolveFirst = r;
		});
		const callApi = vi.fn().mockReturnValueOnce(firstPromise).mockResolvedValueOnce([]);
		const hass = { states: {}, callApi } as unknown as HomeAssistant;

		const cfg1 = makeConfig({ maxDaysToShow: 7 });
		const cfg2 = makeConfig({ maxDaysToShow: 14 });

		const p1 = view.update(hass, cfg1);
		const p2 = view.update(hass, cfg2);
		await p2;
		resolveFirst([timedEvent('2026-04-25T10:00:00', '2026-04-25T11:00:00', 'Stale Event')]);
		await p1;

		expect(view.hasEvents).toBe(false);
	});
});

describe('view render before initial update', () => {
	test('EventView.render does not throw before update() is called', () => {
		const view = new EventView(makeHost());
		const tpl = view.render();
		expect(tpl.strings.join('')).toBe('');
		expect(tpl.values).toEqual([]);
	});

	test('PlannerView.render does not throw before update() is called', () => {
		const view = new PlannerView(makeHost());
		const tpl = view.render();
		expect(tpl.strings.join('')).toBe('');
		expect(tpl.values).toEqual([]);
	});

	test('CalendarView.render does not throw before update() is called', () => {
		const view = new CalendarView(makeHost());
		const tpl = view.render();
		expect(tpl.strings.join('')).toBe('');
		expect(tpl.values).toEqual([]);
	});

	test('InlineCalendarView.render does not throw before update() is called', () => {
		const view = new InlineCalendarView(makeHost());
		const tpl = view.render();
		expect(tpl.strings.join('')).toBe('');
		expect(tpl.values).toEqual([]);
	});
});
