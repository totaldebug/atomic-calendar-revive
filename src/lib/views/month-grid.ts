import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import dayjs from 'dayjs';
import { TemplateResult, html } from 'lit';

import { atomicCardConfig } from '../../types/config';
import { HomeAssistant } from '../../types/homeassistant';
import { ICardHost } from '../card-host.interface';
import { showCalendarLink } from '../common.html';
import EventClass from '../event.class';
import { fetchRawEvents, processEvents } from '../pipeline';

export interface CalendarDay {
	date: dayjs.Dayjs;
	allEvents: EventClass[];
}

export interface CellContext {
	isToday: boolean;
	weekendClass: string;
	differentMonthClass: string;
	weekNumber: TemplateResult;
}

export interface GridSlot {
	renderCellBody(day: CalendarDay, ctx: CellContext): TemplateResult;
	onCellClick?(day: CalendarDay): void;
	cellHighlightClass?(day: CalendarDay): string;
	cellInnerClass?: string;
	renderAfter?(): TemplateResult;
}

function buildEmptyMonth(config: atomicCardConfig, selectedMonth: dayjs.Dayjs): CalendarDay[] {
	const firstDay = selectedMonth.startOf('month');
	const dayOfWeekNumber = firstDay.day();
	const month: CalendarDay[] = [];
	const weekShift = dayOfWeekNumber - config.firstDayOfWeek! >= 0 ? 0 : 7;
	for (
		let i = config.firstDayOfWeek! - dayOfWeekNumber - weekShift;
		i < 42 - dayOfWeekNumber + config.firstDayOfWeek! - weekShift;
		i++
	) {
		month.push({ date: firstDay.add(i, 'day'), allEvents: [] });
	}
	return month;
}

export class MonthGrid {
	private selectedMonth: dayjs.Dayjs = dayjs();
	private month: CalendarDay[] = [];
	private lastUpdate: dayjs.Dayjs | null = null;
	private refreshNeeded = true;
	private isUpdating = false;
	private requestId = 0;
	private hass!: HomeAssistant;
	private config!: atomicCardConfig;

	constructor(
		private host: ICardHost,
		private onMonthLoaded?: (month: CalendarDay[]) => void,
	) {}

	get currentMonth(): dayjs.Dayjs {
		return this.selectedMonth;
	}

	get hasEvents(): boolean {
		return this.month.some((day) => day.allEvents.length > 0);
	}

	async update(hass: HomeAssistant, config: atomicCardConfig): Promise<void> {
		const configChanged = this.config !== undefined && this.config !== config;
		this.hass = hass;
		this.config = config;

		const stale = !this.lastUpdate || dayjs().diff(this.lastUpdate, 'second') > this.config.refreshInterval;
		if (!this.refreshNeeded && !configChanged && (this.isUpdating || !stale)) return;

		const reqId = ++this.requestId;
		this.isUpdating = true;
		this.refreshNeeded = false;
		this.lastUpdate = dayjs();
		this.host.setLoading(true);
		this.host.scheduleRender();

		try {
			const month = buildEmptyMonth(config, this.selectedMonth);
			const dayByKey = new Map<string, CalendarDay>();
			for (const day of month) {
				dayByKey.set(day.date.format('YYYY-MM-DD'), day);
			}
			const { raw } = await fetchRawEvents(hass, config, { start: month[0].date, end: month[41].date }, 'Calendar');
			if (reqId !== this.requestId) return;
			const [events] = processEvents(raw, config, 'Calendar');
			for (const event of events) {
				const bucket = dayByKey.get(event.startDateTime.format('YYYY-MM-DD'));
				if (bucket) {
					bucket.allEvents.push(event);
				}
			}
			this.month = month;
			if (this.onMonthLoaded && this.month.length === 42) {
				this.onMonthLoaded(this.month);
			}
		} catch (error) {
			if (reqId !== this.requestId) return;
			console.error(error);
		} finally {
			if (reqId === this.requestId) {
				this.isUpdating = false;
				this.host.setLoading(false);
				this.host.scheduleRender();
			}
		}
	}

	changeMonth(delta: number): void {
		this.selectedMonth = this.selectedMonth.add(delta, 'month');
		this.requestId++;
		this.refreshNeeded = true;
		this.host.scheduleRender();
	}

	render(slot: GridSlot): TemplateResult {
		if (!this.config || !this.hass) {
			return html``;
		}

		const firstDayOfWeek = this.config.firstDayOfWeek ?? 1;
		const days = dayjs.weekdaysMin(false);
		const weekDays = [...days.slice(firstDayOfWeek), ...days.slice(0, firstDayOfWeek)];
		const dayHeaders = weekDays.map((day) => html`<th class="cal">${day}</th>`);

		const compactClass = this.config.compactMode ? 'compact' : '';
		const today = dayjs();

		return html`
			<div class="month-grid ${compactClass}">
				<div class="calTitleContainer">${this.renderHeader()}${showCalendarLink(this.config, this.selectedMonth)}</div>
				<div class="calTableContainer">
					<table class="cal">
						<thead>
							<tr>
								${dayHeaders}
							</tr>
						</thead>
						<tbody>
							${this.renderRows(slot, today)}
						</tbody>
					</table>
				</div>
				${slot.renderAfter ? slot.renderAfter() : ''}
			</div>
		`;
	}

	private renderHeader(): TemplateResult {
		return html`<div class="calDateSelector">
			<ha-icon-button
				class="prev"
				.path=${mdiChevronLeft}
				.label=${this.hass.localize('ui.common.previous')}
				@click="${() => this.changeMonth(-1)}"
			></ha-icon-button>
			<span class="date">${this.selectedMonth.format('MMMM')} ${this.selectedMonth.format('YYYY')}</span>
			<ha-icon-button
				class="next"
				.path=${mdiChevronRight}
				.label=${this.hass.localize('ui.common.next')}
				@click="${() => this.changeMonth(1)}"
			></ha-icon-button>
		</div>`;
	}

	private renderRows(slot: GridSlot, today: dayjs.Dayjs): TemplateResult[] {
		if (this.month.length < 42) return [];

		const showLastRow = this.config.showLastCalendarWeek || this.month[35].date.isSame(this.selectedMonth, 'month');

		const rows: TemplateResult[] = [];
		let batch: TemplateResult[] = [];

		this.month.forEach((day, i) => {
			if (i >= 35 && !showLastRow) return;
			batch.push(this.renderCell(day, i, slot, today));
			if (i % 7 === 6) {
				rows.push(
					html`<tr class="cal">
						${batch}
					</tr>`,
				);
				batch = [];
			}
		});

		if (batch.length > 0) {
			rows.push(
				html`<tr class="cal">
					${batch}
				</tr>`,
			);
		}
		return rows;
	}

	private renderCell(day: CalendarDay, i: number, slot: GridSlot, today: dayjs.Dayjs): TemplateResult {
		const dayDate = day.date;
		const isToday = dayDate.isSame(today, 'day');
		const differentMonthClass = dayDate.isSame(this.selectedMonth, 'month') ? '' : 'differentMonth';
		const weekendClass = dayDate.isoWeekday() === 6 ? 'weekendSat' : dayDate.isoWeekday() === 7 ? 'weekendSun' : '';
		const todayClass = isToday ? 'currentDay' : '';
		const showWeek = !!this.config.showWeekNumber && i % 7 === 0;
		const weekNumber = showWeek ? html`<div class="cal-week-number">W${dayDate.week()}</div>` : html``;

		const highlightClass = slot.cellHighlightClass?.(day) ?? '';
		const innerClass = slot.cellInnerClass ? ` ${slot.cellInnerClass}` : '';
		const clickHandler = slot.onCellClick ? () => slot.onCellClick!(day) : undefined;

		return html`
			<td @click=${clickHandler} class="cal day ${weekendClass} ${differentMonthClass} ${highlightClass}">
				<div class="calDay${innerClass}">
					${weekNumber}
					<div class="day-number ${todayClass}">${day.date.date()}</div>
					${slot.renderCellBody(day, { isToday, weekendClass, differentMonthClass, weekNumber })}
				</div>
			</td>
		`;
	}
}
