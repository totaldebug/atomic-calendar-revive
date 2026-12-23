import dayjs from 'dayjs';
import { TemplateResult, html } from 'lit';

import { handleAction } from '../../helpers/handle-action';
import localize from '../../localize/localize';
import { atomicCardConfig } from '../../types/config';
import { HomeAssistant } from '../../types/homeassistant';
import { ICardHost } from '../card-host.interface';
import {
	getCurrDayAndMonth,
	getDescription,
	getEventDateText,
	getLocationHTML,
	getRelativeTimeText,
	getTitleHTML,
	setNoEventDays,
} from '../common.html';
import EventClass from '../event.class';
import { FailedEvent, fetchEventModeEvents, groupEventsByDay } from '../pipeline';
import { ICalendarView } from '../view.interface';
import { ForecastByDay, dayKey, fetchDailyForecast, getWeatherHTML } from '../weather';

export class EventView implements ICalendarView {
	private events: EventClass[][] = [];
	private hiddenEvents: number = 0;
	private failedEvents: FailedEvent[] = [];
	private forecast: ForecastByDay = new Map();
	private forecastEntity: string | undefined;
	private forecastRequestId: number = 0;
	private lastEventsUpdateTime: dayjs.Dayjs | null = null;
	private errorMessage: TemplateResult | null = null;
	private isUpdating: boolean = false;
	private requestId: number = 0;
	private config!: atomicCardConfig;
	private hass!: HomeAssistant;
	private parent: ICardHost;

	constructor(parent: ICardHost) {
		this.parent = parent;
	}

	get hasEvents(): boolean {
		return this.events.some((day) => day.some((e) => !e.isEmpty));
	}

	async update(hass: HomeAssistant, config: atomicCardConfig): Promise<void> {
		const configChanged = this.config !== undefined && this.config !== config;
		this.config = config;
		this.hass = hass;

		const stale =
			!this.lastEventsUpdateTime || dayjs().diff(this.lastEventsUpdateTime, 'seconds') > this.config.refreshInterval;
		if ((!this.isUpdating && stale) || configChanged) {
			const reqId = ++this.requestId;
			this.parent.setLoading(true);
			this.parent.scheduleRender();
			this.hiddenEvents = 0;
			this.errorMessage = null;
			this.isUpdating = true;
			void this.updateForecast(config, hass);
			try {
				const { events, hidden, failed } = await fetchEventModeEvents(config, hass);
				if (reqId !== this.requestId) return;
				let allEvents = events;
				this.hiddenEvents = hidden;
				this.failedEvents = failed;
				// Check no event days and display
				if (config.showNoEventDays) {
					allEvents = setNoEventDays(config, allEvents);
				}
				const grouped = groupEventsByDay(allEvents);
				const now = dayjs();

				// Move finished events up to the top for today
				if (grouped.length > 0 && grouped[0].length > 1 && grouped[0][0].startDateTime.isSame(now, 'day')) {
					let i = 1;
					while (i < grouped[0].length) {
						if (grouped[0][i].isFinished && !grouped[0][i - 1].isFinished) {
							[grouped[0][i], grouped[0][i - 1]] = [grouped[0][i - 1], grouped[0][i]];
							if (i > 1) {
								i--;
							}
						} else {
							i++;
						}
					}
				}

				// If there are no events today, prepend a placeholder with "No Events Today" text
				if (
					config.showNoEventsForToday &&
					(grouped.length === 0 ||
						(grouped[0].length > 0 &&
							grouped[0][0].startDateTime.isAfter(now.add(config.startDaysAhead!, 'day').startOf('day'), 'day')))
				) {
					const emptyEv = {
						eventClass: '',
						config: '',
						start: { dateTime: now.add(config.startDaysAhead!, 'day').endOf('day') },
						end: { dateTime: now.add(config.startDaysAhead!, 'day').endOf('day') },
						summary: config.noEventText ?? localize('common.noEventText', config.language),
						isFinished: false,
					};
					const emptyEvent = new EventClass(emptyEv, config);
					emptyEvent.isEmpty = true;
					grouped.unshift([emptyEvent]);
				}

				this.events = grouped;
			} catch (error) {
				if (reqId !== this.requestId) return;
				console.error(error);
				this.errorMessage = html`${localize('errors.update_card', config.language)}
					<a href="https://docs.totaldebug.uk/atomic-calendar-revive/overview/faq.html" target="${config.linkTarget}"
						>See Here</a
					>`;
			} finally {
				if (reqId === this.requestId) {
					this.lastEventsUpdateTime = dayjs();
					this.isUpdating = false;
					this.parent.setLoading(false);
					this.parent.scheduleRender();
				}
			}
		}
	}

	render(): TemplateResult {
		if (!this.config || !this.hass) {
			return html``;
		}

		if (this.errorMessage && (!this.events || this.events.length === 0)) {
			return this.errorMessage;
		}

		if (!this.events) {
			return this.errorMessage || html``;
		}

		if (this.events.length === 0 && (this.config.maxDaysToShow == 1 || this.config.maxDaysToShow == 0)) {
			return html`${this.config.noEventText ?? localize('common.noEventText')}`;
		} else if (this.events.length === 0) {
			return html`${this.config.noEventsForNextDaysText ?? localize('common.noEventsForNextDaysText')}`;
		}

		const now = dayjs();
		let currentWeek = 54;
		const htmlDays = this.events.map((day: EventClass[], di) => {
			const weekNumberResults = this.getWeekNumberHTML(day, currentWeek, now);
			currentWeek = weekNumberResults.currentWeek;

			const dayEvents = day;

			const htmlEvents = dayEvents.map((event: EventClass, i, arr) => {
				const dayWrap = i == 0 && di > 0 ? 'daywrap' : '';
				const isEventNext = !!(
					di == 0 &&
					event.startDateTime.isAfter(now) &&
					(i == 0 || !arr[i - 1].startDateTime.isAfter(now))
				);
				//show line before next event
				const currentEventLine =
					this.config.showCurrentEventLine && isEventNext
						? html`<div class="eventBar">
								<hr class="event" />
							</div>`
						: ``;

				const calColor =
					typeof event.entityConfig.color != 'undefined' ? event.entityConfig.color : this.config.defaultCalColor;

				//show calendar name
				const eventCalName =
					event.entityConfig.name && this.config.showCalendarName
						? html`<div class="event-cal-name" style="color: ${calColor};">
								<ha-icon icon="mdi:calendar" class="event-cal-name-icon"></ha-icon>&nbsp;${event.originName}
							</div>`
						: ``;

				//show current event progress bar
				let progressBar = html``;
				if (
					di == 0 &&
					((event.isRunning && this.config.showFullDayProgress && event.isAllDayEvent) ||
						(event.isRunning && !event.isAllDayEvent && this.config.showProgressBar))
				) {
					const eventDuration = event.endDateTime.diff(event.startDateTime, 'minutes');
					const eventProgress = now.diff(event.startDateTime, 'minutes');
					const eventPercentProgress = eventDuration > 0 ? eventProgress / eventDuration : 0;
					progressBar = html`<progress class="event-progress-bar" value="${eventPercentProgress}" max="1"></progress>`;
				}

				const finishedEventsStyle =
					event.isFinished && this.config.dimFinishedEvents
						? `opacity: ` + this.config.finishedEventOpacity + `; filter: ` + this.config.finishedEventFilter + `;`
						: ``;

				// Show the hours (entity-level override wins over global)
				const showHours = event.entityConfig.showHours ?? this.config.showHours;
				const hoursHTML = showHours
					? html`<div class="hours">${this.getHoursHTML(this.config, event, now)}</div>`
					: html``;

				// Show the relative time
				let timeUntilRemaining;
				if (this.config.showRelativeTime || this.config.showTimeRemaining) {
					timeUntilRemaining = html`<div class="relative-time time-remaining">
						${
							this.config.showRelativeTime && event.startDateTime.isAfter(now, 'minutes')
								? `(${getRelativeTimeText(event.startDateTime, now)})`
								: this.config.showTimeRemaining &&
									  event.startDateTime.isBefore(now, 'minutes') &&
									  event.endDateTime.isAfter(now, 'minutes')
									? `${dayjs.duration(event.endDateTime.diff(now)).humanize()}`
									: ''
						}
					</div>`;
				} else {
					timeUntilRemaining = html``;
				}

				const lastEventStyle = !this.config.compactMode && i == arr.length - 1 ? 'padding-bottom: 8px;' : '';

				const showDatePerEvent = this.config.showDatePerEvent ? true : !!(i === 0);

				// check and set the date format
				const eventDate = showDatePerEvent
					? html`<div class="event-date-day">${getEventDateText(this.config, event.startTimeToShow)}</div>`
					: html``;

				const dayClassTodayEvent = event.startTimeToShow.isSame(now, 'day') ? `current-day` : ``;
				const compactMode = this.config.compactMode ? `compact` : ``;
				const hideDate = this.config.showEventDate ? `` : `hide-date`;
				const withWeather = this.config.weatherEntity && this.config.showEventDate ? `with-weather` : ``;

				// Show the daily forecast under the date of the first event of each day
				const dayForecast =
					this.config.weatherEntity && i === 0 ? this.forecast.get(dayKey(event.startTimeToShow)) : undefined;
				const weatherHTML = dayForecast ? getWeatherHTML(this.config, dayForecast) : null;

				const eventLeft =
					this.config.showEventDate === true
						? html`<div class="event-left ${dayClassTodayEvent}">
								<!--Show the event date, see eventDateFormat-->
								${weatherHTML ? html`<div class="event-date-weather">${eventDate} ${weatherHTML}</div>` : eventDate}
							</div>`
						: html``;
				return html`<div
					class="single-event-container ${compactMode} ${dayWrap} ${hideDate} ${withWeather}"
					style="${lastEventStyle}"
					@click="${(e: Event) =>
						handleAction(
							e.currentTarget as HTMLElement,
							this.hass,
							{ ...this.config, ...event.entityConfig },
							'tap',
							event.entity.entity_id,
						)}"
				>
					${currentEventLine} ${eventLeft}
					<div class="event-right" style="${finishedEventsStyle}">
						<div class="event-right-top">
							${getTitleHTML(this.config, event, this.hass, 'Event')}
							<div class="event-location">
								${getLocationHTML(this.config, event)} ${eventCalName} ${this.config.hoursOnSameLine ? hoursHTML : ''}
							</div>
						</div>
						<div class="event-right-bottom">${this.config.hoursOnSameLine ? '' : hoursHTML} ${timeUntilRemaining}</div>
						${getDescription(this.config, event)} ${progressBar}
					</div>
				</div>`;
			});
			return html`${this.config.showWeekNumber ? weekNumberResults.currentWeekHTML : ''}${htmlEvents}`;
		});
		const eventnotice = this.config.showHiddenText
			? this.hiddenEvents > 0
				? this.hiddenEvents + ' ' + (this.config.hiddenEventText ?? localize('common.hiddenEventText'))
				: ''
			: '';
		return html`${htmlDays} <span class="hidden-events">${eventnotice}</span>`;
	}

	/** Loads the forecast on its own, so a slow or failing weather entity never holds back the events. */
	private async updateForecast(config: atomicCardConfig, hass: HomeAssistant): Promise<void> {
		const reqId = ++this.forecastRequestId;
		const entityId = config.weatherEntity;
		if (entityId !== this.forecastEntity) {
			this.forecast = new Map();
			this.forecastEntity = entityId;
		}
		if (!entityId) {
			return;
		}
		try {
			const forecast = await fetchDailyForecast(hass, entityId);
			if (reqId !== this.forecastRequestId) return;
			this.forecast = forecast;
			this.parent.scheduleRender();
		} catch (error) {
			// Keep the last forecast of this entity, if there is one
			console.warn(`atomic-calendar-revive: could not load the forecast for ${entityId}`, error);
		}
	}

	private getHoursHTML(config: atomicCardConfig, event: EventClass, today: dayjs.Dayjs) {
		if (event.isEmpty) {
			return html`<div>&nbsp;</div>`;
		}
		// if the option showAllDayHours is set to false, dont show "all day" text
		if (!config.showAllDayHours && event.isAllDayEvent) {
			return html``;
		}

		// If showEndTime is false, simplify the output
		if (config.showEndTime === false) {
			if (event.isAllDayEvent) {
				return html`${config.fullDayEventText ?? localize('common.fullDayEventText')}`;
			}
			return html`${event.startDateTime.format('LT')}`;
		}

		// full day events, no hours set
		// 1. Multi-day all-day event -> 'All day, until end date'
		if (
			event.isAllDayEvent &&
			event.isMultiDay &&
			(event.startDateTime.isAfter(today, 'day') ||
				event.startDateTime.isBefore(today, 'day') ||
				event.endDateTime.isAfter(today, 'day'))
		) {
			return html`
				${config.fullDayEventText ?? localize('common.fullDayEventText')},
				${(config.untilText! ?? localize('common.untilText')).toLowerCase()} ${getCurrDayAndMonth(event.endDateTime)}
			`;
		}
		// 2. Single-day all-day event -> 'All Day'
		else if (event.isAllDayEvent) {
			return html`${config.fullDayEventText ?? localize('common.fullDayEventText')}`;
		}
		// 3. Starts before today, ends after today -> 'Until end date'
		else if (event.startDateTime.isBefore(today, 'day') && event.endDateTime.isAfter(today, 'day')) {
			return html`${config.untilText! ?? localize('common.untilText')} ${getCurrDayAndMonth(event.endDateTime)}`;
		}
		// 4. starts before today, ends today -> 'Until end time'
		else if (
			(event.startDateTime.isBefore(today, 'day') && event.endDateTime.isSame(today, 'day')) ||
			(event.isLastDay && event.endDateTime.isSame(today, 'day'))
		) {
			return html`${config.untilText! ?? localize('common.untilText')} ${event.endDateTime.format('LT')} `;
		}
		// 5. Does not start before today, ends after start
		else if (!event.startDateTime.isBefore(today, 'day') && event.endDateTime.isAfter(event.startDateTime, 'day')) {
			return html`${event.startDateTime.format('LT')},
			${(config.untilText! ?? localize('common.untilText')).toLowerCase()} ${getCurrDayAndMonth(event.endDateTime)}
			${event.endDateTime.format('LT')}`;
		}
		// 6. anything that doesnt fit -> 'start time - end time'
		else {
			return html`${event.startDateTime.format('LT')} - ${event.endDateTime.format('LT')} `;
		}
	}

	private getWeekNumberHTML(day: EventClass[], currentWeek: number, now: dayjs.Dayjs) {
		let currentWeekHTML = html``;
		if (currentWeek != day[0].startDateTime.isoWeek()) {
			if (day[0].startDateTime.isBefore(now)) {
				currentWeek = now.isoWeek();
			} else {
				currentWeek = day[0].startDateTime.isoWeek();
			}

			currentWeekHTML = html`<div class="week-number">${localize('ui.common.week')} ${currentWeek.toString()}</div>`;
			return { currentWeekHTML, currentWeek };
		} else {
			return { currentWeekHTML, currentWeek };
		}
	}
}
