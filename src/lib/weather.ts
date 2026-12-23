import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { TemplateResult, html } from 'lit';

import { atomicCardConfig } from '../types/config';
import { HomeAssistant } from '../types/homeassistant';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface DailyForecast {
	condition?: string;
	temperature?: number;
	templow?: number;
	precipitation_probability?: number;
}

/** Daily forecasts keyed by calendar day (`YYYY-MM-DD`). */
export type ForecastByDay = Map<string, DailyForecast>;

interface ForecastItem extends DailyForecast {
	datetime: string;
}

interface GetForecastsResponse {
	response?: Record<string, { forecast?: ForecastItem[] }>;
}

const CONDITION_ICONS: Record<string, string> = {
	'clear-night': 'mdi:weather-night',
	cloudy: 'mdi:weather-cloudy',
	exceptional: 'mdi:alert-circle-outline',
	fog: 'mdi:weather-fog',
	hail: 'mdi:weather-hail',
	lightning: 'mdi:weather-lightning',
	'lightning-rainy': 'mdi:weather-lightning-rainy',
	partlycloudy: 'mdi:weather-partly-cloudy',
	pouring: 'mdi:weather-pouring',
	rainy: 'mdi:weather-rainy',
	snowy: 'mdi:weather-snowy',
	'snowy-rainy': 'mdi:weather-snowy-rainy',
	sunny: 'mdi:weather-sunny',
	windy: 'mdi:weather-windy',
	'windy-variant': 'mdi:weather-windy-variant',
};

export function getWeatherIcon(condition: string | undefined): string {
	return (condition && CONDITION_ICONS[condition]) || 'mdi:weather-cloudy';
}

export function dayKey(date: dayjs.Dayjs): string {
	return date.format('YYYY-MM-DD');
}

/** The calendar day a forecast is for, in Home Assistant's time zone whatever the time zone of the browser. */
function forecastDayKey(datetime: string, timeZone: string | undefined): string | undefined {
	const date = dayjs(datetime);
	if (!date.isValid()) return undefined;
	const hasOffset = /T.*(Z|[+-]\d{2}:?\d{2})$/i.test(datetime);
	return dayKey(hasOffset && timeZone ? date.tz(timeZone) : date);
}

/**
 * Turns the forecast list returned by `weather.get_forecasts` into a map keyed by calendar day.
 * When a provider returns more than one entry for the same day, the first one wins.
 */
export function groupForecastByDay(items: ForecastItem[] | undefined, timeZone?: string): ForecastByDay {
	const byDay: ForecastByDay = new Map();
	for (const item of items ?? []) {
		if (!item || !item.datetime) continue;
		const key = forecastDayKey(item.datetime, timeZone);
		if (!key || byDay.has(key)) continue;
		byDay.set(key, {
			condition: item.condition,
			temperature: item.temperature,
			templow: item.templow,
			precipitation_probability: item.precipitation_probability,
		});
	}
	return byDay;
}

/** Fetches the daily forecast of a weather entity through the `weather.get_forecasts` action. */
export async function fetchDailyForecast(hass: HomeAssistant, entityId: string): Promise<ForecastByDay> {
	const result = await hass.callWS<GetForecastsResponse>({
		type: 'call_service',
		domain: 'weather',
		service: 'get_forecasts',
		service_data: { type: 'daily' },
		target: { entity_id: entityId },
		return_response: true,
	});
	return groupForecastByDay(result?.response?.[entityId]?.forecast, hass.config?.time_zone);
}

function formatTemp(value: number | undefined): string {
	return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value)}°` : '';
}

/** Renders the forecast for one day (icon, high, low and, optionally, precipitation probability). */
export function getWeatherHTML(config: atomicCardConfig, forecast: DailyForecast | undefined): TemplateResult {
	if (!forecast) {
		return html``;
	}
	const high = formatTemp(forecast.temperature);
	const low = formatTemp(forecast.templow);
	const precipitation = forecast.precipitation_probability;
	const showPrecipitation =
		config.showWeatherPrecipitation &&
		typeof precipitation === 'number' &&
		Number.isFinite(precipitation) &&
		precipitation > 0;
	return html`<div class="event-weather">
		<ha-icon class="event-weather-icon" icon="${getWeatherIcon(forecast.condition)}"></ha-icon>
		${high ? html`<span class="event-weather-high">${high}</span>` : ''}
		${low ? html`<span class="event-weather-low">${low}</span>` : ''}
		${showPrecipitation ? html`<span class="event-weather-precipitation">${Math.round(precipitation!)}%</span>` : ''}
	</div>`;
}
