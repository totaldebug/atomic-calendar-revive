import dayjs from 'dayjs';
import { TemplateResult, html } from 'lit';

import { atomicCardConfig } from '../types/config';
import { HomeAssistant } from '../types/homeassistant';

export interface DailyForecast {
	condition?: string;
	temperature?: number;
	templow?: number;
	precipitation_probability?: number;
}

/** Daily forecasts keyed by local calendar day (`YYYY-MM-DD`). */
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

/**
 * Turns the forecast list returned by `weather.get_forecasts` into a map keyed by local day.
 * When a provider returns more than one entry for the same day, the first one wins.
 */
export function groupForecastByDay(items: ForecastItem[] | undefined): ForecastByDay {
	const byDay: ForecastByDay = new Map();
	for (const item of items ?? []) {
		if (!item || !item.datetime) continue;
		const date = dayjs(item.datetime);
		if (!date.isValid()) continue;
		const key = dayKey(date);
		if (byDay.has(key)) continue;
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
	return groupForecastByDay(result?.response?.[entityId]?.forecast);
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
