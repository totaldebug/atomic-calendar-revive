import dayjs from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import duration from 'dayjs/plugin/duration';
import isoWeek from 'dayjs/plugin/isoWeek';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import localeData from 'dayjs/plugin/localeData';
import LocalizedFormat from 'dayjs/plugin/localizedFormat';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import updateLocale from 'dayjs/plugin/updateLocale';
import week from 'dayjs/plugin/weekOfYear';
import { CSSResultGroup, LitElement, TemplateResult, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import './locale.dayjs';

dayjs.extend(updateLocale);
dayjs.extend(relativeTime);
dayjs.extend(isoWeek);
dayjs.extend(localeData);
dayjs.extend(LocalizedFormat);
dayjs.extend(isSameOrBefore);
dayjs.extend(week);
dayjs.extend(duration);
dayjs.extend(timezone);
dayjs.extend(advancedFormat);

// Import Card Editor
import './editor';
import { CARD_VERSION } from './const';
import { getDefaultConfig } from './helpers/get-default-config';
import { setHass, setLanguage } from './helpers/globals';
import { registerCustomCard } from './helpers/register-custom-card';
import { ICardHost } from './lib/card-host.interface';
import { getDate } from './lib/common.html';
import { resolveConfig } from './lib/config-validator';
import EventClass from './lib/event.class';
import { ICalendarView } from './lib/view.interface';
import { CalendarView } from './lib/views/CalendarView';
import { EventView } from './lib/views/EventView';
import { InlineCalendarView } from './lib/views/InlineCalendarView';
import { PlannerView } from './lib/views/PlannerView';
import localize from './localize/localize';
import { styles } from './style';
import { atomicCardConfig } from './types/config';
import { HomeAssistant, TimeFormat } from './types/homeassistant';
import { LovelaceCardEditor } from './types/lovelace';

@customElement('atomic-calendar-revive')
export class AtomicCalendarRevive extends LitElement implements ICardHost {
	@property({ attribute: false }) public hass!: HomeAssistant;
	@property({ attribute: false }) private _config!: atomicCardConfig;
	@property() public showLoader: boolean = false;
	@state() public selectedEvent?: EventClass;

	public setLoading(loading: boolean): void {
		this.showLoader = loading;
	}

	public scheduleRender(): void {
		this.requestUpdate();
	}

	public openEventDetail(event: EventClass): void {
		this.selectedEvent = event;
	}

	modeToggle: string;
	firstrun: boolean;
	language: string;

	private currentView?: ICalendarView;

	constructor() {
		super();

		this.modeToggle = '';
		this.firstrun = true;
		this.language = '';
	}

	public static async getConfigElement(): Promise<LovelaceCardEditor> {
		return document.createElement('atomic-calendar-revive-editor') as LovelaceCardEditor;
	}

	public static getStubConfig(hass: HomeAssistant): Record<string, unknown> {
		// get available energy entities
		return getDefaultConfig(hass);
	}

	public setConfig(config: atomicCardConfig): void {
		setHass(this.hass);
		this._config = resolveConfig(config);
		// Make the card's configured language available to localize() so UI
		// strings honour the `language` option, not just dayjs date formatting.
		setLanguage(this._config.language);
		this.modeToggle = this._config.defaultMode!;
		this.applyHostCustomProperties();
	}

	private applyHostCustomProperties(): void {
		const c = this._config;
		// Push config-driven colors onto the host as CSS custom properties so they
		// cascade through the shadow DOM. card_mod can override any of these via
		// `ha-card { --cal-*: ...; }` because ha-card sits between :host and the
		// consumers. For text colors we skip pushing when the value matches the
		// default `var(--primary-text-color)` — leaving the prop unset lets the
		// consumer fall back to `inherit`, which is what makes a plain
		// `ha-card { color: ... }` card_mod rule reach the inner elements.
		const TEXT_DEFAULT = 'var(--primary-text-color)';
		const textProps: Array<[string, string | undefined]> = [
			['--cal-name-color', c.nameColor],
			['--cal-weekday-color', c.calWeekDayColor],
			['--cal-day-color', c.calDayColor],
			['--cal-date-color', c.calDateColor],
			['--cal-event-title-color', c.eventTitleColor],
			['--cal-description-color', c.descColor],
		];
		for (const [prop, value] of textProps) {
			if (value && value !== TEXT_DEFAULT) this.style.setProperty(prop, value);
			else this.style.removeProperty(prop);
		}
		const nonTextProps: Array<[string, string | number | undefined]> = [
			['--cal-grid-color', c.calGridColor],
			['--cal-active-event-bg', c.calActiveEventBackgroundColor],
			['--cal-event-bar-color', c.eventBarColor],
			['--cal-progress-bar', c.progressBarColor],
			['--cal-progress-bar-bg', c.progressBarBackgroundColor],
			['--cal-location-icon-color', c.locationIconColor],
			['--cal-location-link-size', c.locationTextSize !== undefined ? `${c.locationTextSize}%` : undefined],
			['--cal-description-size', c.descSize !== undefined ? `${c.descSize}%` : undefined],
		];
		for (const [prop, value] of nonTextProps) {
			if (value !== undefined && value !== '') this.style.setProperty(prop, String(value));
			else this.style.removeProperty(prop);
		}
	}

	protected willUpdate(): void {
		if (!this._config || !this.hass) {
			return;
		}
		setHass(this.hass);
		setLanguage(this._config.language);

		const resolvedLanguage =
			typeof this._config.language !== 'undefined'
				? this._config.language
				: this.hass.locale
					? this.hass.locale.language.toLowerCase()
					: this.hass.language.toLowerCase();

		if (this.firstrun || resolvedLanguage !== this.language) {
			this.language = resolvedLanguage;
			dayjs.locale(this.language);

			const timeFormat =
				this.hass.locale?.time_format == TimeFormat.am_pm
					? 'hh:mma'
					: this.hass.locale?.time_format == TimeFormat.twenty_four
						? 'HH:mm'
						: dayjs().localeData().longDateFormat('LT');
			dayjs.updateLocale(this.language, {
				formats: {
					LT: timeFormat,
				},
			});
		}

		if (this.firstrun) {
			this.firstrun = false;
			console.groupCollapsed(
				`%c atomic-calendar-revive %c ${localize('common.version', this.language)}: ${CARD_VERSION}`,
				'color: white; background: #484848; font-weight: 700;',
				'color: white; background: #cc5500; font-weight: 700;',
			);
			console.log(`'Language:'`, `${this.language}`);
			console.log(`'HASS Timezone:'`, `${this.hass.config.time_zone}`);
			console.log(`'DayJS Timezone:'`, `${dayjs.tz.guess()}`);
			console.groupEnd();
		}

		this.ensureCurrentView();
	}

	protected updated(): void {
		if (!this._config || !this.hass || !this.currentView) {
			return;
		}
		void this.currentView.update(this.hass, this._config).catch((error) => {
			console.error(error);
		});
	}

	protected render(): TemplateResult {
		if (!this._config || !this.hass) {
			return html``;
		}
		setHass(this.hass);
		setLanguage(this._config.language);

		if (this._config.hideCardIfNoEvents && this.currentView && !this.currentView.hasEvents && !this.showLoader) {
			return html``;
		}

		const compactMode = this._config.compactMode ? 'compact' : '';

		return html`<ha-card
			class="cal-card"
			style="${this._config.compactMode ? 'line-height: 80%;' : ''} --card-height: ${this._config.cardHeight}"
		>
			${this.renderModal()}
			${
				this._config.name || this._config.showDate || (this.showLoader && this._config.showLoader)
					? html` <div class="header ${compactMode}">
							${
								this._config.name
									? html`<div class="header-name ${compactMode}" @click="${() => this.handleToggle()}">
											${this._config.name}
										</div>`
									: ''
							}
							${this.showLoader && this._config.showLoader ? html`<div class="loader"></div>` : ''}
							${this._config.showDate ? html`<div class="header-date ${compactMode}">${getDate(this._config)}</div>` : ''}
						</div>`
					: ''
			}
			<div class="cal-eventContainer" style="padding-top: 4px;">
				${this.currentView ? this.currentView.render() : html``}
			</div>
		</ha-card>`;
	}

	private renderModal(): TemplateResult {
		if (!this.selectedEvent) {
			return html``;
		}
		const event = this.selectedEvent;

		return html`
			<div class="modal open" @click="${() => (this.selectedEvent = undefined)}">
				<div class="modal-content" @click="${(e: Event) => e.stopPropagation()}">
					<span class="modal-close" @click="${() => (this.selectedEvent = undefined)}">&times;</span>
					<div class="modal-event-title">${event.title}</div>
					<div class="modal-event-time">
						${
							event.isAllDayEvent
								? localize('common.fullDayEventText', this.language)
								: `${event.startDateTime.format('LT')} - ${event.endDateTime.format('LT')}`
						}
					</div>
				</div>
			</div>
		`;
	}

	private ensureCurrentView(): void {
		if (
			!this.currentView ||
			(this.modeToggle === 'Event' && !(this.currentView instanceof EventView)) ||
			(this.modeToggle === 'Calendar' && !(this.currentView instanceof CalendarView)) ||
			(this.modeToggle === 'Planner' && !(this.currentView instanceof PlannerView)) ||
			(this.modeToggle === 'Inline' && !(this.currentView instanceof InlineCalendarView))
		) {
			if (this.modeToggle === 'Event') {
				this.currentView = new EventView(this);
			} else if (this.modeToggle === 'Calendar') {
				this.currentView = new CalendarView(this);
			} else if (this.modeToggle === 'Planner') {
				this.currentView = new PlannerView(this);
			} else if (this.modeToggle === 'Inline') {
				this.currentView = new InlineCalendarView(this);
			} else {
				this.currentView = new EventView(this);
			}
		}
	}

	handleToggle() {
		if (this._config.enableModeChange) {
			if (this.modeToggle === 'Event') {
				this.modeToggle = 'Calendar';
				this.requestUpdate();
			} else if (this.modeToggle === 'Calendar') {
				this.modeToggle = 'Event';
				this.requestUpdate();
			}
		}
	}

	static get styles(): CSSResultGroup {
		return styles;
	}

	// The height of your card. Home Assistant uses this to automatically
	// distribute all cards over the available columns.
	getCardSize() {
		return this._config.entities.length + 1;
	}
}

registerCustomCard({
	type: 'atomic-calendar-revive',
	name: 'Atomic Calendar Revive',
	description: 'An advanced calendar card for Home Assistant with Lovelace.',
});
