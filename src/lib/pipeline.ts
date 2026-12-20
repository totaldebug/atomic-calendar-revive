import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import isBetween from 'dayjs/plugin/isBetween';

import sortEvents from '../common/sort_events';
import { atomicCardConfig } from '../types/config';
import { computeEntityName } from './entity-name';
import EventClass from './event.class';

dayjs.extend(customParseFormat);
dayjs.extend(isBetween);

export type Mode = 'Event' | 'Calendar' | 'Planner';

export interface FailedEvent {
	name: string;
	error: unknown;
}

export interface PipelineResult {
	events: EventClass[];
	hidden: number;
	failed: FailedEvent[];
}

interface DateRange {
	start: dayjs.Dayjs;
	end: dayjs.Dayjs;
}

// ─── Window helpers ───────────────────────────────────────────────────────────

// Event-mode start anchor. With showPastDaysOfWeek=true, the window starts at
// the beginning of the current week (firstDayOfWeek-aware) so past days of the
// current week stay visible; otherwise it starts at today + startDaysAhead.
function getEventModeStart(config: atomicCardConfig): dayjs.Dayjs {
	const baseStart = dayjs().startOf('day').add(config.startDaysAhead!, 'day');
	if (!config.showPastDaysOfWeek) return baseStart;
	const currentDay = baseStart.day();
	const firstDay = config.firstDayOfWeek ?? 1;
	let diff = currentDay - firstDay;
	if (diff < 0) diff += 7;
	return baseStart.subtract(diff, 'day').startOf('day');
}

// ─── Filters ──────────────────────────────────────────────────────────────────

function passesAllDayBeforeWindow(e: EventClass, eventModeStart: dayjs.Dayjs, mode: Mode): boolean {
	if (mode === 'Calendar') return true;
	if (!e.isAllDayEvent) return true;
	return !e.endDateTime.isBefore(eventModeStart);
}

function passesDeclined(e: EventClass, config: atomicCardConfig): boolean {
	return config.showDeclined ? true : !e.isDeclined;
}

function passesAllDayHidden(e: EventClass, config: atomicCardConfig): boolean {
	return config.showAllDayEvents !== false || !e.isAllDayEvent;
}

function getCompiledRegex(cache: Map<string, RegExp>, pattern: string): RegExp {
	let regex = cache.get(pattern);
	if (!regex) {
		regex = new RegExp(pattern, 'i');
		cache.set(pattern, regex);
	}
	return regex;
}

function passesRegexField(
	value: string | undefined,
	pattern: string | undefined,
	mode: 'block' | 'allow',
	regexCache: Map<string, RegExp>,
): boolean {
	if (!pattern || !value) return true;
	const match = getCompiledRegex(regexCache, pattern).test(value);
	return mode === 'block' ? !match : match;
}

function passesBlocklist(e: EventClass, regexCache: Map<string, RegExp>): boolean {
	return passesRegexField(e.rawTitle, e.entityConfig.blocklist, 'block', regexCache);
}

function passesBlocklistLocation(e: EventClass, regexCache: Map<string, RegExp>): boolean {
	return passesRegexField(e.location, e.entityConfig.blocklistLocation, 'block', regexCache);
}

function passesAllowlist(e: EventClass, regexCache: Map<string, RegExp>): boolean {
	const pattern = e.entityConfig.allowlist;
	if (!pattern || !e.rawTitle) return true;
	return passesRegexField(e.rawTitle, pattern, 'allow', regexCache);
}

function passesAllowlistLocation(e: EventClass, regexCache: Map<string, RegExp>): boolean {
	const pattern = e.entityConfig.allowlistLocation;
	if (!pattern || !e.location) return true;
	return passesRegexField(e.location, pattern, 'allow', regexCache);
}

function passesMaxDaysWindow(
	e: EventClass,
	config: atomicCardConfig,
	mode: Mode,
	eventModeStart: dayjs.Dayjs,
	plannerRange?: DateRange,
): boolean {
	if (mode === 'Calendar') return true;

	const entityMaxDaysToShow = e.entityConfig.maxDaysToShow;
	const baseMax = mode === 'Planner' ? config.plannerDaysToShow : config.maxDaysToShow;
	const effective = entityMaxDaysToShow !== undefined ? entityMaxDaysToShow : baseMax;
	if (effective === undefined || effective <= 0) return true;

	const daysToShow = effective - 1;
	let endLimit = eventModeStart.add(daysToShow, 'day').endOf('day');

	if (mode === 'Planner' && plannerRange) {
		endLimit =
			entityMaxDaysToShow !== undefined ? plannerRange.start.add(daysToShow, 'day').endOf('day') : plannerRange.end;
	}

	return !e.startDateTime.isAfter(endLimit);
}

function passesTimeOfDayWindow(e: EventClass): boolean {
	const start = e.entityConfig.startTimeFilter;
	const end = e.entityConfig.endTimeFilter;
	if (!start || !end) return true;

	const [sh, sm] = start.split(':').map(Number);
	const [eh, em] = end.split(':').map(Number);
	const startMoment = e.startDateTime.set('hour', sh).set('minutes', sm);
	const endMoment = e.startDateTime.set('hour', eh).set('minutes', em);
	return e.startDateTime.isBetween(startMoment, endMoment, 'minute', '[]');
}

// ─── Window for multiday split filtering ──────────────────────────────────────

function computeVisibilityWindow(
	config: atomicCardConfig,
	mode: Mode,
	entityMaxDays: number | undefined,
	eventModeStart: dayjs.Dayjs,
	plannerRange?: DateRange,
): DateRange {
	if (mode === 'Planner' && plannerRange) {
		if (entityMaxDays !== undefined) {
			const daysToShow = entityMaxDays === 0 ? 0 : entityMaxDays - 1;
			return { start: plannerRange.start, end: plannerRange.start.add(daysToShow, 'day').endOf('day') };
		}
		return plannerRange;
	}

	const max = entityMaxDays !== undefined ? entityMaxDays : config.maxDaysToShow!;
	const end = eventModeStart.endOf('day').add(max === 0 ? max : max - 1, 'day');
	return { start: eventModeStart, end };
}

function partialIsInWindow(partial: EventClass, window: DateRange): boolean {
	return (
		window.end.isAfter(partial.startDateTime) && window.start.subtract(1, 'minute').isBefore(partial.startDateTime)
	);
}

// ─── Multiday handling ────────────────────────────────────────────────────────

function expandMultiDay(
	event: EventClass,
	config: atomicCardConfig,
	mode: Mode,
	eventModeStart: dayjs.Dayjs,
	plannerRange?: DateRange,
): EventClass[] {
	if (!event.showMultiDay || !event.isMultiDay) {
		return [event];
	}
	const partials = event.split();
	if (mode === 'Calendar') return partials;
	const window = computeVisibilityWindow(config, mode, event.entityConfig.maxDaysToShow, eventModeStart, plannerRange);
	return partials.filter((p) => partialIsInWindow(p, window));
}

// ─── Dedup / sort / trim ──────────────────────────────────────────────────────

function applyHideDuplicates(events: EventClass[]): EventClass[] {
	const seen = new Map<string, { event: EventClass; calendars: string[] }>();

	for (const event of events) {
		const key = `${event.title}|${event.startDateTime.valueOf()}|${event.endDateTime.valueOf()}`;
		const existing = seen.get(key);
		if (!existing) {
			seen.set(key, { event, calendars: [event.originName] });
		} else {
			existing.calendars.push(event.originName);
		}
	}

	const kept: EventClass[] = [];
	for (const { event, calendars } of seen.values()) {
		event.originName = calendars.join(', ');
		kept.push(event);
	}

	return kept;
}

function applyEventCountLimit(
	events: EventClass[],
	maxEventCount: number | undefined,
	softLimit: number | undefined,
): { events: EventClass[]; hidden: number } {
	if (!maxEventCount) return { events, hidden: 0 };
	const overHardLimit = !softLimit && maxEventCount < events.length;
	const overSoftLimit = !!softLimit && events.length > maxEventCount + softLimit;
	if (!overHardLimit && !overSoftLimit) return { events, hidden: 0 };
	const hidden = events.length - maxEventCount;
	return { events: events.slice(0, maxEventCount), hidden };
}

// ─── Core processing ──────────────────────────────────────────────────────────

export function processEvents(rawEvents: any[], config: atomicCardConfig, mode: Mode): [EventClass[], number] {
	let events: EventClass[] = [];
	const regexCache = new Map<string, RegExp>();
	const entityById = new Map<string, any>();
	for (const entity of config.entities ?? []) {
		if (entity && typeof entity === 'object' && entity.entity && !entityById.has(entity.entity)) {
			entityById.set(entity.entity, entity);
		}
	}
	const eventModeStart = getEventModeStart(config);
	const plannerRange = mode === 'Planner' ? getPlannerDateRange(config) : undefined;

	for (const raw of rawEvents) {
		raw.originCalendar = entityById.get(raw.entity?.entity);
		const event = new EventClass(raw, config);

		if (!passesAllDayBeforeWindow(event, eventModeStart, mode)) continue;
		if (!passesDeclined(event, config)) continue;
		if (!passesAllDayHidden(event, config)) continue;
		if (!passesBlocklist(event, regexCache)) continue;
		if (!passesBlocklistLocation(event, regexCache)) continue;
		if (!passesAllowlist(event, regexCache)) continue;
		if (!passesAllowlistLocation(event, regexCache)) continue;
		if (!passesMaxDaysWindow(event, config, mode, eventModeStart, plannerRange)) continue;
		if (!passesTimeOfDayWindow(event)) continue;

		events.push(...expandMultiDay(event, config, mode, eventModeStart, plannerRange));
	}

	if (config.hideFinishedEvents) {
		events = events.filter((e) => !e.isFinished);
	}

	if (config.hideDuplicates) {
		events = applyHideDuplicates(events);
	}

	events = sortEvents(events, config);

	const { events: trimmed, hidden } = applyEventCountLimit(events, config.maxEventCount, config.softLimit);
	return [trimmed, hidden];
}

// ─── Range helpers ────────────────────────────────────────────────────────────

export function getPlannerDateRange(config: atomicCardConfig): DateRange {
	const daysToShow = config.plannerDaysToShow! === 0 ? config.plannerDaysToShow! : config.plannerDaysToShow! - 1;
	const today = dayjs();
	let start = today.startOf('day').add(config.startDaysAhead!, 'day');

	if (!config.plannerRollingWeek) {
		const currentDay = start.day();
		const firstDay = config.firstDayOfWeek!;
		let diff = currentDay - firstDay;
		if (diff < 0) diff += 7;
		start = start.subtract(diff, 'day').startOf('day');
	}

	const end = start.endOf('day').add(daysToShow, 'day');
	return { start, end };
}

function getEventModeRange(config: atomicCardConfig): DateRange {
	const daysToShow = config.maxDaysToShow! === 0 ? config.maxDaysToShow! : config.maxDaysToShow! - 1;
	const start = getEventModeStart(config);
	const end = start.endOf('day').add(daysToShow, 'day');
	return { start, end };
}

// ─── Network seam ─────────────────────────────────────────────────────────────

export async function fetchRawEvents(
	hass: any,
	config: atomicCardConfig,
	range: DateRange,
	mode: Mode,
): Promise<{ raw: any[]; failed: FailedEvent[] }> {
	const dateFormat = 'YYYY-MM-DDTHH:mm:ss';
	const startTime = range.start.startOf('day').format(dateFormat);
	// Collect results per entity index so the raw list follows the order of
	// config.entities, not the order in which the API calls happen to resolve.
	// hideDuplicates keeps the first occurrence, so a stable order is required
	// for it to pick the same calendar on every refresh.
	const rawByEntity: any[][] = [];
	const failed: FailedEvent[] = [];

	const promises = config.entities.map((entity: any, index: number) => {
		const entityObj = typeof entity === 'string' ? { entity } : entity;
		const calendarEntity = entityObj.entity;
		const daysToShow = entityObj.maxDaysToShow === 0 ? 0 : entityObj.maxDaysToShow - 1;
		const endTime =
			mode === 'Calendar' || entityObj.maxDaysToShow === undefined
				? range.end.endOf('day').format(dateFormat)
				: range.start.endOf('day').add(daysToShow, 'day').format(dateFormat);
		const url = `calendars/${calendarEntity}?start=${startTime}&end=${endTime}`;

		return hass
			.callApi('GET', url)
			.then((events: any[]) => {
				for (const event of events) {
					event.entity = entityObj;
					event.calendarEntity = calendarEntity;
					event.hassEntity = hass.states[calendarEntity];
					// Resolve the calendar's display name here, where hass is available -
					// EventClass only receives the state object, not hass itself.
					event.hassEntityName = computeEntityName(hass, hass.states[calendarEntity], entityObj.name);
				}
				rawByEntity[index] = events;
			})
			.catch((error: unknown) => {
				failed.push({ name: entityObj.name || calendarEntity, error });
			});
	});

	await Promise.all(promises);
	const raw = rawByEntity.flatMap((events) => events ?? []);
	return { raw, failed };
}

// ─── Public API for views ─────────────────────────────────────────────────────

export async function fetchEventModeEvents(config: atomicCardConfig, hass: any): Promise<PipelineResult> {
	// When showPastDaysOfWeek anchors the window to start-of-week, past events
	// need to keep their real start date so they group under their actual day
	// rather than collapsing onto today.
	const effectiveConfig = config.showPastDaysOfWeek ? { ...config, _showPastEvents: true } : config;
	const range = getEventModeRange(effectiveConfig);
	const { raw, failed } = await fetchRawEvents(hass, effectiveConfig, range, 'Event');
	const [events, hidden] = processEvents(raw, effectiveConfig, 'Event');
	return { events, hidden, failed };
}

export async function fetchPlannerEvents(config: atomicCardConfig, hass: any): Promise<PipelineResult> {
	const range = getPlannerDateRange(config);
	const { raw, failed } = await fetchRawEvents(hass, config, range, 'Planner');
	const [events, hidden] = processEvents(raw, config, 'Planner');
	return { events, hidden, failed };
}

// Group events into per-day buckets keyed by daysToSort.
export function groupEventsByDay(events: EventClass[]): EventClass[][] {
	const buckets: Record<string, EventClass[]> = {};
	for (const event of events) {
		const key = (event as unknown as { daysToSort: number }).daysToSort.toString();
		if (!buckets[key]) buckets[key] = [];
		buckets[key].push(event);
	}
	return Object.keys(buckets).map((k) => buckets[k]);
}
