import { describe, expect, test, vi } from 'vitest';

import { getDefaultConfig } from '../helpers/get-default-config';
import { ICardHost } from '../lib/card-host.interface';
import { getCalendarDescriptionHTML, isUnsafeUrlScheme } from '../lib/common.html';
import EventClass from '../lib/event.class';
import { EventView } from '../lib/views/EventView';
import { PlannerView } from '../lib/views/PlannerView';
import { HomeAssistant } from '../types/homeassistant';
import { makeConfig, timedEvent } from './fixtures';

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
	test('blocks javascript:, data:, and vbscript: schemes regardless of case or whitespace', () => {
		expect(isUnsafeUrlScheme('javascript:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('  JaVaScRiPt:alert(1)')).toBe(true);
		expect(isUnsafeUrlScheme('data:text/html,<script>alert(1)</script>')).toBe(true);
		expect(isUnsafeUrlScheme('vbscript:msgbox(1)')).toBe(true);
	});

	test('allows safe schemes and relative URLs', () => {
		expect(isUnsafeUrlScheme('https://example.com')).toBe(false);
		expect(isUnsafeUrlScheme('mailto:user@example.com')).toBe(false);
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
});
