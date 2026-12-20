import dayjs from 'dayjs';

const OBSERVANCE_RE = /^Observance/i;

/**
 * Creates an generalized Calendar Event to use when creating the calendar card
 * There can be Google Events and CalDav Events. This class normalizes those
 */

/**
 * Apply an array of {from, to} regex replacements to a title. Each `from` is
 * compiled as a case-insensitive global regex; an invalid pattern is skipped
 * silently rather than blowing up rendering. Returns the input unchanged when
 * no rules are configured.
 */
export function applyTitleReplace(title: string, rules?: Array<{ from: string; to: string }>): string {
	if (!rules || rules.length === 0) return title;
	let out = title;
	for (const rule of rules) {
		if (!rule || typeof rule.from !== 'string' || rule.from === '') continue;
		try {
			const re = new RegExp(rule.from, 'gi');
			out = out.replace(re, rule.to ?? '');
		} catch {
			// invalid regex — leave the title alone for this rule
		}
	}
	return out.trim();
}

export default class EventClass {
	isEmpty: boolean;
	private _eventClass: any;
	private _globalConfig: any;
	private _startDateTime: dayjs.Dayjs | undefined;
	private _endDateTime: dayjs.Dayjs | undefined;
	private _customOriginName: string | undefined;

	constructor(eventClass: any, globalConfig: any) {
		this._eventClass = eventClass;
		this._globalConfig = globalConfig;
		this.isEmpty = false;
	}

	get rawEvent() {
		return this._eventClass;
	}

	get id() {
		return (this.rawEvent.id || this.rawEvent.uid) + this.title;
	}

	get originCalendar() {
		return this.rawEvent.originCalendar;
	}

	get entity() {
		return this._eventClass.hassEntity || {};
	}

	get entityConfig() {
		return this._eventClass.entity || {};
	}

	// Entity-level `showMultiDay` (declared in EntityConfig) takes precedence over
	// the global setting so per-entity card configs in a multi-card layout can opt
	// individual calendars in/out of multi-day splitting.
	get showMultiDay(): boolean {
		return this.entityConfig.showMultiDay ?? this._globalConfig.showMultiDay ?? false;
	}

	set originName(value: string) {
		this._customOriginName = value;
	}

	get originName() {
		if (this._customOriginName !== undefined) {
			return this._customOriginName;
		}
		const { originCalendar } = this;
		// Only a plain string is a literal override here. A structured name is
		// resolved from the registry in the pipeline and arrives as hassEntityName
		// below; returning it raw would render as [object Object].
		if (originCalendar && typeof originCalendar.name === 'string' && originCalendar.name) {
			return originCalendar.name;
		}

		// Resolved in the pipeline from the entity's registry context; falls back
		// to friendly_name on Home Assistant versions without that support.
		if (this._eventClass.hassEntityName) {
			return this._eventClass.hassEntityName;
		}

		const { entity } = this;
		if (entity && entity.attributes && entity.attributes.friendly_name) {
			return entity.attributes.friendly_name;
		}

		if (originCalendar && originCalendar.entity) {
			return originCalendar.entity;
		}

		return (entity && entity.entity) || entity || 'Unknown';
	}

	/**
	 * get the start time for an event
	 * @return {String}
	 */
	get startDateTime() {
		if (this._startDateTime === undefined) {
			if (this.rawEvent.start.date) {
				this._startDateTime = this._processDate(dayjs(this.rawEvent.start.date, 'YYYY-MM-DD').startOf('day'));
			} else {
				this._startDateTime = this._processDate(dayjs(this.rawEvent.start.dateTime));
			}
		}

		return this._startDateTime!;
	}

	/**
	 * get the end time for an event
	 * @return {String}
	 */
	get endDateTime() {
		if (this._endDateTime === undefined) {
			if (this.rawEvent.end.date) {
				this._endDateTime = this._processDate(
					dayjs(this.rawEvent.end.date, 'YYYY-MM-DD').subtract(1, 'day').endOf('day'),
					true,
				);
			} else {
				this._endDateTime = this._processDate(dayjs(this.rawEvent.end.dateTime), true);
			}
		}
		return this._endDateTime!;
	}

	get addDays() {
		return this.rawEvent.addDays !== undefined ? this.rawEvent.addDays : false;
	}

	get daysLong() {
		if (this.showMultiDay) {
			return this.rawEvent.daysLong;
		} else {
			const fullDays = Math.round(
				this.endDateTime.subtract(1, 'minutes').endOf('day').diff(this.startDateTime.startOf('day'), 'hours') / 24,
			);

			return fullDays > 1 ? fullDays : undefined;
		}
	}

	get isFirstDay() {
		return this.rawEvent._isFirstDay;
	}

	get isLastDay() {
		return this.rawEvent._isLastDay;
	}

	/**
	 *
	 * @param {dayjs} date
	 * @param {boolean} isEndDateTime
	 */
	_processDate(date: dayjs.Dayjs, isEndDateTime = false) {
		// add days to a start date for multi day event
		if (this.addDays !== false) {
			if (!isEndDateTime && this.addDays) {
				date = date.add(this.addDays, 'days');
			}

			// if not the last day and we are modifying the endDateTime then
			// set end dateTimeDate as end of start day for that partial event
			if (!this.isLastDay && isEndDateTime) {
				date = this.startDateTime.endOf('day');
			} else if (!this.isFirstDay && !isEndDateTime) {
				// if last day and start time then set start as start of day
				date = date.startOf('day');
			}
		}

		return date;
	}

	/**
	 * is this recurring?
	 * @return {boolean}
	 */
	get isRecurring() {
		return !!this.rawEvent.recurringEventId;
	}

	/**
	 * is this declined?
	 * @return {boolean}
	 */
	get isDeclined() {
		const attendees = this.rawEvent.attendees || [];
		return attendees.some(
			(a: { self?: boolean; responseStatus?: string }) => a.self && a.responseStatus === 'declined',
		);
	}

	/**
	 * is this still active?
	 * @return {boolean}
	 */
	get isRunning() {
		const now = dayjs();
		return this.startDateTime.isBefore(now) && this.endDateTime.isAfter(now);
	}

	/**
	 * is this finished?
	 * @return {boolean}
	 */
	get isFinished() {
		// TODO: Fix needed for full / multi day event
		return this.endDateTime.isBefore(dayjs());
	}

	/**
	 * get the URL for an event
	 * @return {String}
	 */
	get htmlLink() {
		return this.rawEvent.htmlLink || undefined;
	}

	/**
	 * get the URL from the source element
	 * @return {String}
	 */
	get sourceUrl() {
		return this.rawEvent.source ? this.rawEvent.source.url || '' : '';
	}

	/**
	 * is a multiday event (not all day)
	 * @return {Boolean}
	 */
	get isMultiDay() {
		// if more than 24 hours we automatically know it's multi day
		if (this.endDateTime.diff(this.startDateTime, 'hours') > 24) {
			return true;
		}

		// end date could be at midnight which is not multi day but is seen as the next day
		// subtract one minute and if that made it one day then its NOT one day
		const daysDifference = Math.abs(this.startDateTime.date() - this.endDateTime.subtract(1, 'minute').date());
		if (daysDifference === 1 && this.endDateTime.hour() === 0 && this.endDateTime.minute() === 0) {
			return false;
		}

		return !!daysDifference;
	}

	/**
	 * is the event a full day event?
	 * @return {Boolean}
	 */
	get isAllDayEvent() {
		// if start and end are both "date" then it's an all day event
		if (this.rawEvent.start.date && this.rawEvent.end.date) {
			return true;
		}
		// check for days that are between multi days - they ARE all day
		if (!this.isFirstDay && !this.isLastDay && this.daysLong && this.showMultiDay) {
			return true;
		}
		// if start and end are both "dateTime" then it's NOT an all day event
		if (this.rawEvent.start.dateTime && this.rawEvent.end.dateTime) {
			return false;
		}

		return undefined;
	}

	/**
	 * Split this multi-day event into one EventClass per calendar day it covers.
	 * Mode-agnostic: returns every partial. Callers filter by their visibility window.
	 */
	split(): EventClass[] {
		const partialEvents: EventClass[] = [];

		// multi days start at two days
		// every 24 hours is a day. if we do get some full days then just add to 1 daysLong
		let daysLong = 2;
		const fullDays = Math.round(
			this.endDateTime.subtract(1, 'minutes').endOf('day').diff(this.startDateTime.startOf('day'), 'hours') / 24,
		);
		if (fullDays) {
			daysLong = fullDays;
		}

		for (let i = 0; i < daysLong; i++) {
			const copiedEvent = {
				...this.rawEvent,
				addDays: i,
				daysLong,
				_isFirstDay: i === 0,
				_isLastDay: i === daysLong - 1 && i > 0,
			};
			partialEvents.push(new EventClass(copiedEvent, this._globalConfig));
		}
		return partialEvents;
	}

	get titleColor() {
		if (this.entityConfig.eventTitleColor) {
			return this.entityConfig.eventTitleColor;
		} else {
			return 'var(--primary-text-color)';
		}
	}

	// Unreplaced title — used for filtering (block/allowlist) so users can
	// match the original summary even when titleReplace strips part of it for
	// display. Title display logic goes through `title`.
	get rawTitle(): string {
		if (!this.rawEvent.summary) {
			return this.entityConfig.eventTitle ?? this._globalConfig.eventTitle ?? '';
		}
		return this.rawEvent.summary;
	}

	get title() {
		return applyTitleReplace(this.rawTitle, this.entityConfig.titleReplace);
	}

	get description() {
		// if Observance is in the description, filter it out
		if (this.rawEvent.description && OBSERVANCE_RE.test(this.rawEvent.description)) {
			return '';
		}
		return this.rawEvent.description;
	}

	//start time, returns today if before today
	get startTimeToShow() {
		const time = this.startDateTime;
		if (this._globalConfig._showPastEvents) {
			return time;
		}
		const todayStart = dayjs().startOf('day');
		if (time.isBefore(todayStart) && !(this._globalConfig.startDaysAhead < 0)) {
			return todayStart;
		} else {
			return time;
		}
	}

	// return YYYYMMDD for sorting
	get daysToSort() {
		return this.startTimeToShow.format('YYYYMMDD');
	}

	get location() {
		return this.rawEvent.location ? this.rawEvent.location.split(' ').join('+') : '';
	}

	get address() {
		if (!this.rawEvent.location) {
			return '';
		}

		return this.rawEvent.location.split(',')[0];
	}

	get visibility() {
		return this.rawEvent.visibility;
	}
}
