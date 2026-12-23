import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import relativeTime from 'dayjs/plugin/relativeTime';
import { TemplateResult } from 'lit';
import { describe, expect, test, vi } from 'vitest';

import { ICardHost } from '../lib/card-host.interface';
import { EventView } from '../lib/views/EventView';
import { fetchDailyForecast, getWeatherHTML, getWeatherIcon, groupForecastByDay } from '../lib/weather';
import { HomeAssistant } from '../types/homeassistant';
import { makeConfig, timedEvent } from './fixtures';

dayjs.extend(isoWeek);
dayjs.extend(relativeTime);

/** Flattens a lit template (and nested templates/arrays) into plain text for assertions. */
function flatten(value: unknown): string {
	if (value === null || value === undefined || value === false) return '';
	if (Array.isArray(value)) return value.map(flatten).join('');
	if (typeof value === 'object' && 'strings' in (value as object)) {
		const tpl = value as TemplateResult;
		return tpl.strings.reduce((acc, s, i) => acc + s + (i < tpl.values.length ? flatten(tpl.values[i]) : ''), '');
	}
	return String(value);
}

function makeHost(): ICardHost {
	return {
		setLoading: vi.fn(),
		scheduleRender: vi.fn(),
		openEventDetail: vi.fn(),
	};
}

/** Lets the forecast request, which the view does not wait for, settle. */
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

function forecastResponse(entityId: string, condition: string) {
	return {
		response: {
			[entityId]: { forecast: [{ datetime: dayjs().hour(12).format(), condition, temperature: 12, templow: 2 }] },
		},
	};
}

describe('getWeatherIcon', () => {
	test('maps Home Assistant conditions to mdi icons', () => {
		expect(getWeatherIcon('sunny')).toBe('mdi:weather-sunny');
		expect(getWeatherIcon('partlycloudy')).toBe('mdi:weather-partly-cloudy');
		expect(getWeatherIcon('rainy')).toBe('mdi:weather-rainy');
		expect(getWeatherIcon('clear-night')).toBe('mdi:weather-night');
	});

	test('falls back to a generic icon for unknown or missing conditions', () => {
		expect(getWeatherIcon('something-new')).toBe('mdi:weather-cloudy');
		expect(getWeatherIcon(undefined)).toBe('mdi:weather-cloudy');
	});
});

describe('groupForecastByDay', () => {
	test('keys forecasts by local day and keeps the first entry of each day', () => {
		const byDay = groupForecastByDay([
			{ datetime: '2026-12-21T12:00:00', condition: 'sunny', temperature: 12, templow: 2 },
			{ datetime: '2026-12-21T18:00:00', condition: 'rainy', temperature: 8, templow: 1 },
			{ datetime: '2026-12-22T12:00:00', condition: 'cloudy', temperature: 10, templow: 4 },
		]);
		expect(byDay.size).toBe(2);
		expect(byDay.get('2026-12-21')?.condition).toBe('sunny');
		expect(byDay.get('2026-12-22')?.temperature).toBe(10);
	});

	test('uses the time zone of Home Assistant to find the day of a timestamp with an offset', () => {
		// Midnight in Madrid, sent as UTC and as local time
		for (const datetime of ['2026-12-22T23:00:00+00:00', '2026-12-23T00:00:00+01:00']) {
			const byDay = groupForecastByDay([{ datetime, condition: 'sunny' }], 'Europe/Madrid');
			expect([...byDay.keys()]).toEqual(['2026-12-23']);
		}
	});

	test('keeps the written day of a timestamp without an offset', () => {
		const byDay = groupForecastByDay([{ datetime: '2026-12-23T00:00:00' }], 'Pacific/Auckland');
		expect([...byDay.keys()]).toEqual(['2026-12-23']);
	});

	test('ignores entries without a valid datetime and tolerates a missing list', () => {
		expect(groupForecastByDay(undefined).size).toBe(0);
		const byDay = groupForecastByDay([
			{ datetime: 'not a date', condition: 'sunny' },
			{ datetime: '', condition: 'sunny' },
		]);
		expect(byDay.size).toBe(0);
	});
});

describe('fetchDailyForecast', () => {
	test('calls weather.get_forecasts with a daily type and reads the entity response', async () => {
		const callWS = vi.fn().mockResolvedValue({
			response: {
				'weather.home': {
					forecast: [{ datetime: '2026-12-23T12:00:00', condition: 'rainy', temperature: 9, templow: 6 }],
				},
			},
		});
		const hass = { callWS } as unknown as HomeAssistant;

		const byDay = await fetchDailyForecast(hass, 'weather.home');

		expect(callWS).toHaveBeenCalledWith({
			type: 'call_service',
			domain: 'weather',
			service: 'get_forecasts',
			service_data: { type: 'daily' },
			target: { entity_id: 'weather.home' },
			return_response: true,
		});
		expect(byDay.get('2026-12-23')?.condition).toBe('rainy');
	});
});

describe('getWeatherHTML', () => {
	const forecast = { condition: 'rainy', temperature: 9.4, templow: 5.6, precipitation_probability: 70 };

	test('renders the icon and rounded high and low temperatures', () => {
		const out = flatten(getWeatherHTML(makeConfig(), forecast));
		expect(out).toContain('mdi:weather-rainy');
		expect(out).toContain('9°');
		expect(out).toContain('6°');
		expect(out).not.toContain('70%');
	});

	test('shows the precipitation probability only when enabled and above zero', () => {
		expect(flatten(getWeatherHTML(makeConfig({ showWeatherPrecipitation: true }), forecast))).toContain('70%');
		expect(
			flatten(
				getWeatherHTML(makeConfig({ showWeatherPrecipitation: true }), { ...forecast, precipitation_probability: 0 }),
			),
		).not.toContain('event-weather-precipitation');
	});

	test('renders nothing when there is no forecast for the day', () => {
		expect(flatten(getWeatherHTML(makeConfig(), undefined))).toBe('');
	});
});

describe('EventView with weatherEntity', () => {
	const todayEvent = () => timedEvent(dayjs().startOf('day').format(), dayjs().endOf('day').format(), 'Dentist');

	test('does not request a forecast when weatherEntity is not set', async () => {
		const callWS = vi.fn();
		const hass = { states: {}, callApi: vi.fn().mockResolvedValue([]), callWS } as unknown as HomeAssistant;
		const view = new EventView(makeHost());

		await view.update(hass, makeConfig({ showNoEventDays: true, maxDaysToShow: 3 }));

		expect(callWS).not.toHaveBeenCalled();
	});

	test('shows the forecast under the date of each day, including days without events', async () => {
		const today = dayjs().startOf('day');
		const callWS = vi.fn().mockResolvedValue({
			response: {
				'weather.home': {
					forecast: [
						{ datetime: today.hour(12).format(), condition: 'sunny', temperature: 12, templow: 2 },
						{ datetime: today.add(1, 'day').hour(12).format(), condition: 'pouring', temperature: 8, templow: 5 },
					],
				},
			},
		});
		const hass = { states: {}, callApi: vi.fn().mockResolvedValue([]), callWS } as unknown as HomeAssistant;
		const view = new EventView(makeHost());

		await view.update(hass, makeConfig({ showNoEventDays: true, maxDaysToShow: 3, weatherEntity: 'weather.home' }));
		await flushPromises();
		const out = flatten(view.render());

		expect(out).toContain('event-date-weather');
		expect(out).toContain('mdi:weather-sunny');
		expect(out).toContain('mdi:weather-pouring');
		expect(out).toContain('12°');
	});

	test('still shows events when the forecast request fails', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const callWS = vi.fn().mockRejectedValue(new Error('entity not found'));
		const hass = { states: {}, callApi: vi.fn().mockResolvedValue([todayEvent()]), callWS } as unknown as HomeAssistant;
		const view = new EventView(makeHost());

		await view.update(hass, makeConfig({ maxDaysToShow: 3, weatherEntity: 'weather.missing' }));
		await flushPromises();
		const out = flatten(view.render());

		expect(warn).toHaveBeenCalled();
		expect(out).not.toContain('event-date-weather');
		expect(out).toContain('Dentist');
		warn.mockRestore();
	});

	test('shows events and stops loading while the forecast is still pending', async () => {
		const callWS = vi.fn().mockReturnValue(new Promise(() => undefined));
		const hass = { states: {}, callApi: vi.fn().mockResolvedValue([todayEvent()]), callWS } as unknown as HomeAssistant;
		const host = makeHost();
		const view = new EventView(host);

		await view.update(hass, makeConfig({ maxDaysToShow: 3, weatherEntity: 'weather.slow' }));

		expect(host.setLoading).toHaveBeenLastCalledWith(false);
		expect(flatten(view.render())).toContain('Dentist');
	});

	test('drops the forecast of the previous entity as soon as weatherEntity changes', async () => {
		const callWS = vi
			.fn()
			.mockResolvedValueOnce(forecastResponse('weather.first', 'sunny'))
			.mockReturnValueOnce(new Promise(() => undefined));
		const hass = { states: {}, callApi: vi.fn().mockResolvedValue([]), callWS } as unknown as HomeAssistant;
		const view = new EventView(makeHost());

		await view.update(hass, makeConfig({ showNoEventDays: true, weatherEntity: 'weather.first' }));
		await flushPromises();
		expect(flatten(view.render())).toContain('mdi:weather-sunny');

		await view.update(hass, makeConfig({ showNoEventDays: true, weatherEntity: 'weather.second' }));
		expect(flatten(view.render())).not.toContain('event-date-weather');
	});
});
