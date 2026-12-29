import { mdiCalendar } from '@mdi/js';
import dayjs from 'dayjs';
import { html } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';

import { getEventIcon } from '../helpers/get-icon';
import localize from '../localize/localize';
import { atomicCardConfig } from '../types/config';
import { HomeAssistant } from '../types/homeassistant';
import EventClass from './event.class';

export function showCalendarLink(config: atomicCardConfig, selectedMonth: dayjs.Dayjs) {
	if (!config.disableCalLink) {
		const url = `https://calendar.google.com/calendar/r/month/${selectedMonth.format('YYYY')}/${selectedMonth.format('MM')}/1`;
		return html`<div class="calIconSelector">
			<ha-icon-button class="cal-link-button" .path=${mdiCalendar} @click=${() => window.open(url, config.linkTarget)}>
			</ha-icon-button>
		</div>`;
	} else {
		return html``;
	}
}

export function setNoEventDays(
	config: atomicCardConfig,
	singleEvents: EventClass[],
	customStart?: dayjs.Dayjs,
	customEnd?: dayjs.Dayjs,
): EventClass[] {
	// Create an array of days to show
	const daysToShow = config.maxDaysToShow! == 0 ? config.maxDaysToShow! : config.maxDaysToShow! - 1;
	const initialTime = customStart
		? customStart.startOf('day')
		: dayjs().add(config.startDaysAhead!, 'day').startOf('day');
	const endTime = customEnd
		? customEnd.endOf('day')
		: dayjs()
				.add(daysToShow + config.startDaysAhead!, 'day')
				.endOf('day');

	const existingDays = new Set<string>();
	for (const event of singleEvents) {
		existingDays.add(event.startDateTime.format('YYYY-MM-DD'));
	}

	for (let day = initialTime; day.isBefore(endTime); day = day.add(1, 'day')) {
		if (!existingDays.has(day.format('YYYY-MM-DD'))) {
			const emptyEv = {
				eventClass: '',
				config: '',
				start: { dateTime: day.endOf('day') },
				end: { dateTime: day.endOf('day') },
				summary: config.noEventText,
				isFinished: false,
			};
			const emptyEvent = new EventClass(emptyEv, config);
			emptyEvent.isEmpty = true;
			singleEvents.push(emptyEvent);
		}
	}
	return singleEvents;
}

export function getDate(config: atomicCardConfig) {
	let date = dayjs().format(config.dateFormat);
	if (config.startDaysAhead && config.offsetHeaderDate) {
		date = dayjs().add(config.startDaysAhead, 'day').format(config.dateFormat);
	}
	return html`${date}`;
}

/**
 * Returns the date label shown in an event's day header. When `showTodayTomorrow`
 * is enabled, events falling on today or tomorrow display a localized "Today" or
 * "Tomorrow" label; every other day falls back to the configured `eventDateFormat`.
 * @param config card configuration
 * @param eventDate the (clamped) start time used for the event's date header
 * @returns the label string to render
 */
export function getEventDateText(config: atomicCardConfig, eventDate: dayjs.Dayjs): string {
	if (config.showTodayTomorrow) {
		const today = dayjs().startOf('day');
		if (eventDate.isSame(today, 'day')) {
			return localize('common.today');
		}
		if (eventDate.isSame(today.add(1, 'day'), 'day')) {
			return localize('common.tomorrow');
		}
	}
	return eventDate.format(config.eventDateFormat);
}

/**
 * Formats the relative time for an upcoming event. Events less than a day
 * away retain their hour-level precision even when they cross midnight;
 * more distant events use the existing day-level wording.
 */
export function getRelativeTimeText(eventStart: dayjs.Dayjs, now: dayjs.Dayjs): string {
	if (!eventStart.isAfter(now, 'minutes')) {
		return '';
	}

	return eventStart.diff(now, 'hours', true) < 24
		? eventStart.from(now)
		: eventStart.startOf('day').from(now.startOf('day'));
}

/**
 * ready-to-use function to remove year from moment format('LL')
 * @param {moment}
 * @return {String} [month, day]
 */

export function getCurrDayAndMonth(locale: dayjs.Dayjs) {
	const today = locale.format('LL');
	return today
		.replace(locale.format('YYYY'), '') // remove year
		.replace(/\s\s+/g, ' ') // remove double spaces, if any
		.trim() // remove spaces from the start and the end
		.replace(/[гр]\./, '') // remove year letter from RU/UK locales
		.replace(/de$/, '') // remove year prefix from PT
		.replace(/b\.$/, '') // remove year prefix from SE
		.trim() // remove spaces from the start and the end
		.replace(/,$/g, ''); // remove comma from the end
}

/**
 * Calculates the event part number to display on the card
 * @param config card configuration
 * @param event event to be checked
 * @returns TemplateResult containing part count
 */
export function getMultiDayEventParts(config: atomicCardConfig, event: EventClass) {
	if (!config.showMultiDayEventParts || (event.addDays === false && event.daysLong === undefined)) {
		return;
	} else if (event.addDays !== false && event.daysLong) {
		return html`<span class="event-parts">(${event.addDays + 1}/${event.daysLong})</span>`;
	} else if (event.addDays === false && event.daysLong) {
		const daysSinceStart = event.startTimeToShow.diff(event.startDateTime, 'day');

		return html`<span class="event-parts">(${daysSinceStart + 1}/${event.daysLong})</span>`;
	} else {
		return html``;
	}
}

/**
 * Checks if a string is html or not
 * @param input string input to check for html
 * @returns true/false
 */
export function isHtml(input: string) {
	return /<[a-z]+\d?(\s+[\w-]+=("[^"]*"|'[^']*'))*\s*\/?>|&#?\w+;/i.test(input);
}

/**
 * Truncates HTML string based on text content length
 * @param input HTML string
 * @param limit Character limit
 * @returns Truncated HTML (as text if truncated) or original HTML
 */
export function truncateHtml(input: string, limit: number): string {
	const parser = new DOMParser();
	const doc = parser.parseFromString(input, 'text/html');
	const text = doc.body.textContent || '';
	if (text.length > limit) {
		return text.substring(0, limit) + '...';
	}
	return input;
}

/**
 * Gets the title html for an event mode event
 * @param config card configuration
 * @param event event to get title html for
 * @returns TemplateResult containing title HTML
 */
export function getTitleHTML(config: atomicCardConfig, event: EventClass, hass: HomeAssistant, mode: string) {
	const titleColor: string =
		typeof event.entityConfig.color != 'undefined' ? event.entityConfig.color : config.eventTitleColor;
	const dayClassEventRunning = event.isRunning ? `running` : ``;
	const fullDayClass = event.isAllDayEvent ? `event-title-fullday` : ``;
	const recurringClass = event.isRecurring ? `recurring` : ``;
	const sourceClass = entitySourceClass(event.entityConfig.entity);
	const classes = `event-title ${dayClassEventRunning} ${mode} ${fullDayClass} ${recurringClass} ${sourceClass}`;
	const textDecoration: string = event.isDeclined ? 'line-through' : 'none';
	const entityStyle = entityTitleStyle(event.entityConfig);
	let { title } = event;

	if (!isHtml(event.title) && config.titleLength && event.title.length > config.titleLength) {
		title = event.title.slice(0, config.titleLength) + '...';
	}
	if (config.disableEventLink || event.htmlLink === undefined || event.htmlLink === null) {
		return html`
			<div class="${classes}" style="text-decoration: ${textDecoration};color: ${titleColor};${entityStyle}">
				${getEventIcon(config, event, hass)} ${title} ${getMultiDayEventParts(config, event)}
			</div>
		`;
	} else {
		return html`
			<a href="${event.htmlLink}" style="text-decoration: ${textDecoration};" target="${config.linkTarget}">
				<div class="${classes}" style="color: ${titleColor};${entityStyle}">
					${getEventIcon(config, event, hass)} <span>${title} ${getMultiDayEventParts(config, event)} </span>
				</div>
			</a>
		`;
	}
}

/**
 * Slugify a calendar entity_id (`calendar.family_main`) into a CSS-safe class
 * suffix (`cal-family-main`). Returned empty when no entity is supplied so
 * downstream class templates degrade cleanly.
 */
export function entitySourceClass(entity?: string): string {
	if (!entity) return '';
	const slug = entity
		.replace(/^calendar\./, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug ? `cal-${slug}` : '';
}

/**
 * Build an inline `font-size; font-weight` snippet from per-entity overrides.
 * Numeric `fontSize` is treated as pixels; strings pass through so users can
 * write `120%` or `1.1em`. Returns an empty string when nothing is set.
 */
export function entityTitleStyle(entityConfig: { fontSize?: string | number; fontWeight?: string | number }): string {
	const parts: string[] = [];
	if (entityConfig.fontSize !== undefined && entityConfig.fontSize !== '') {
		const value = typeof entityConfig.fontSize === 'number' ? `${entityConfig.fontSize}px` : entityConfig.fontSize;
		parts.push(`font-size: ${value}`);
	}
	if (entityConfig.fontWeight !== undefined && entityConfig.fontWeight !== '') {
		parts.push(`font-weight: ${entityConfig.fontWeight}`);
	}
	return parts.length ? parts.join('; ') + ';' : '';
}

/**
 * Get the link for an event location: a location that is already a link is used
 * as it is, anything else becomes a Google Maps search for the whole text
 * @param location location text of the event
 * @returns url to open
 */
export function getLocationUrl(location: string): string {
	return location.startsWith('http') ? location : `https://maps.google.com/?${new URLSearchParams({ q: location })}`;
}

/**
 * generate Event Location link HTML
 * @param config card configuration
 * @param event event to get location from
 * @returns TemplateResult containing location information
 */
export function getLocationHTML(config: atomicCardConfig, event: EventClass) {
	if (!event.location || !config.showLocation) {
		return html``;
	} else if (config.disableLocationLink) {
		return html`<ha-icon class="event-location-icon" icon="mdi:map-marker"></ha-icon>&nbsp;${event.address}`;
	} else {
		return html`<a href=${getLocationUrl(event.location)} target="${config.linkTarget}" class="location-link">
			<ha-icon class="event-location-icon" icon="mdi:map-marker"> </ha-icon>&nbsp;${event.address}
		</a>`;
	}
}

/**
 * Gets the location for the event and displays if required
 * @param config card configuration
 * @param event event to get location for
 * @returns TemplateResult with location icon and link
 */
export function getCalendarLocationHTML(config: atomicCardConfig, event: EventClass) {
	if (!event.location || !config.showLocation || config.disableCalLocationLink) {
		return html``;
	} else {
		return html`
			<a href=${getLocationUrl(event.location)} target="${config.linkTarget}" class="location-link">
				<ha-icon class="event-location-icon" icon="mdi:map-marker"></ha-icon>&nbsp;
			</a>
		`;
	}
}

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'formaction', 'action']);
const SAFE_URL_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

export function isUnsafeUrlScheme(value: string): boolean {
	const normalized = Array.from(value)
		.filter((ch) => {
			const code = ch.charCodeAt(0);
			return code > 0x20 && code !== 0x7f;
		})
		.join('')
		.toLowerCase();
	if (normalized.startsWith('javascript:') || normalized.startsWith('data:') || normalized.startsWith('vbscript:')) {
		return true;
	}
	const schemeMatch = normalized.match(/^([a-z][a-z0-9+.-]*):/);
	return !!schemeMatch && !SAFE_URL_SCHEMES.has(schemeMatch[1]);
}

/**
 * Strips dangerous elements and attributes from HTML calendar descriptions
 * before rendering via unsafeHTML.
 */
export function sanitizeHtml(input: string): string {
	if (typeof DOMParser === 'undefined') {
		return input;
	}
	const parser = new DOMParser();
	const doc = parser.parseFromString(input, 'text/html');
	doc.querySelectorAll('script, iframe, object, embed, style, link, meta').forEach((el) => el.remove());
	doc.body.querySelectorAll('*').forEach((el) => {
		for (const attr of Array.from(el.attributes)) {
			const name = attr.name.toLowerCase();
			if (name.startsWith('on') || (URL_ATTRS.has(name) && isUnsafeUrlScheme(attr.value))) {
				el.removeAttribute(attr.name);
			}
		}
	});
	return doc.body.innerHTML;
}

export function getDescription(config: atomicCardConfig, event: EventClass) {
	const showDescription = event.entityConfig.showDescription ?? config.showDescription;
	if (showDescription && event.description) {
		let { description } = event;
		if (isHtml(event.description)) {
			if (config.descLength) {
				description = truncateHtml(event.description, config.descLength);
			}
			description = unsafeHTML(sanitizeHtml(description));
		} else if (config.descLength && event.description.length > config.descLength) {
			description = html`${event.description.slice(0, config.descLength)}`;
		}
		return html`<div class="event-right">
			<div class="event-main">
				<div class="event-description">${description}</div>
			</div>
		</div>`;
	}
	return html``;
}

/**
 * Gets the calendar description and wraps in html
 * @param config calendar card configuration
 * @param event event record
 * @returns html description
 */
export function getCalendarDescriptionHTML(config: atomicCardConfig, event: EventClass) {
	if (event.description) {
		let { description } = event;
		if (isHtml(event.description)) {
			if (config.descLength) {
				description = truncateHtml(event.description, config.descLength);
			}
			description = unsafeHTML(sanitizeHtml(description));
		} else if (config.descLength && event.description.length > config.descLength) {
			description = event.description.slice(0, config.descLength);
		}
		return html`<div class="calDescription">- ${description}</div>`;
	} else {
		return html``;
	}
}
