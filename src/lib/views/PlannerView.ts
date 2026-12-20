import dayjs from 'dayjs';
import { TemplateResult, html } from 'lit';

import localize from '../../localize/localize';
import { atomicCardConfig } from '../../types/config';
import { HomeAssistant } from '../../types/homeassistant';
import { ICardHost } from '../card-host.interface';
import { getTitleHTML, setNoEventDays } from '../common.html';
import { computeEntityName } from '../entity-name';
import EventClass from '../event.class';
import { FailedEvent, fetchPlannerEvents, getPlannerDateRange, groupEventsByDay } from '../pipeline';
import { ICalendarView } from '../view.interface';

/**
 * PlannerView displays a grid of events for multiple calendars.
 * Recommendation: Use this view in a Panel (1-column) view for optimal horizontal space.
 */
export class PlannerView implements ICalendarView {
	private events: EventClass[][] = [];
	private hiddenEvents: number = 0;
	private failedEvents: FailedEvent[] = [];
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
			try {
				const plannerConfig = { ...config };
				if (!plannerConfig.plannerRollingWeek) {
					plannerConfig._showPastEvents = true;
				}
				const { events, hidden, failed } = await fetchPlannerEvents(plannerConfig, hass);
				if (reqId !== this.requestId) return;
				this.hiddenEvents = hidden;
				this.failedEvents = failed;

				// Force fill days for Planner Mode
				const { start, end } = getPlannerDateRange(config);
				const filled = setNoEventDays(plannerConfig, events, start, end.add(1, 'day'));

				this.events = groupEventsByDay(filled);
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

		// Get unique calendars from config
		const rawEntities: Array<string | { entity: string; name?: any; color?: string }> = this.config.entities ?? [];
		const calendars = rawEntities.map((entity) => {
			const entityObj = typeof entity === 'string' ? { entity: entity } : entity;
			const stateObj = this.hass.states[entityObj.entity];
			return {
				id: entityObj.entity,
				name: computeEntityName(this.hass, stateObj, entityObj.name) || entityObj.entity,
				color: entityObj.color || 'var(--primary-color)',
			};
		});

		// Render Header Row (Calendars)
		const calendarHeaders = calendars.map((cal) => {
			return html`<div class="planner-header">
				<div class="day-name calendar-name" style="color: ${cal.color}">${cal.name}</div>
			</div>`;
		});

		// Render Rows (Days)
		const dayRows = this.events.map((dayEvents: EventClass[]) => {
			// Use startTimeToShow so past-starting multi-day events bucket under today
			// match their row label (matches the daysToSort key used for grouping).
			const date = dayEvents[0].startTimeToShow;
			// Row Label (Date)
			const dateLabel = html`<div class="planner-day-label">
				<div class="day-name">${date.format('dddd')}</div>
				<div class="day-date">${date.format('D MMM')}</div>
			</div>`;

			// Cells (Calendars)
			const calendarCells = calendars.map((cal) => {
				const eventsForCal = dayEvents.filter((e) => e.entity.entity_id === cal.id && !e.isEmpty);
				return html`<div class="planner-cell">
					${eventsForCal.map((event) => {
						const finishedEventsStyle =
							event.isFinished && this.config.dimFinishedEvents
								? `opacity: ` + this.config.finishedEventOpacity + `; filter: ` + this.config.finishedEventFilter + `;`
								: ``;
						return html`
							<div class="planner-event" style="${finishedEventsStyle}">
								${getTitleHTML(this.config, event, this.hass, 'Planner')}
								<div class="planner-event-time">
									${
										event.isAllDayEvent
											? localize('common.fullDayEventText')
											: `${event.startDateTime.format('LT')}${this.config.showEndTime ? ` - ${event.endDateTime.format('LT')}` : ''}`
									}
								</div>
							</div>
						`;
					})}
				</div>`;
			});

			return html`<div class="planner-row">${dateLabel} ${calendarCells}</div>`;
		});

		return html`
			<div class="planner-container">
				<div class="planner-header-row">
					<div class="planner-corner"></div>
					${calendarHeaders}
				</div>
				${dayRows}
			</div>
		`;
	}
}
