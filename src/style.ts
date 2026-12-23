import { CSSResultGroup, css } from 'lit';

export const styles: CSSResultGroup = css`
	:host {
		display: block;
		/* --cal-host-height controls how the card sizes against its parent.
		   Default 100% fills the parent (Lovelace grid cell). Override with
		   auto if you want the card to shrink-wrap its content. */
		height: var(--cal-host-height, 100%);
		/* Non-color custom properties. Override via card_mod with
		   ha-card { --cal-grid-color: red; }
		   Text colors are intentionally not defaulted here so consumers can fall
		   back to inherit, which lets card_mod color rules flow through. */
		--cal-grid-color: rgba(86, 86, 86, 0.35);
		--cal-active-event-bg: rgba(86, 128, 86, 0.35);
	}
	.cal-card {
		cursor: default;
		padding: 16px;
		height: var(--card-height);
		overflow: auto;
	}

	/* START HEADER */
	.header {
		display: flex;
		flex-direction: row;
		justify-content: space-between;
		vertical-align: middle;
		align-items: center;
		margin: 0 8px 0 2px;
	}
	.header-name {
		color: var(--cal-name-color, var(--ha-card-header-color, var(--primary-text-color)));
		font-family: var(--ha-card-header-font-family, inherit);
		font-size: var(--ha-card-header-font-size, 24px);
		font-weight: var(--ha-card-header-font-weight, 400);
		letter-spacing: -0.012em;
		line-height: 32px;
		padding: 4px 8px 12px 0px;
	}
	.header-date {
		font-size: 1.3rem;
		font-weight: 400;
		color: var(--primary-text-color);
		padding: 4px 8px 12px 0px;
		line-height: 32px;
		float: right;
	}
	.header-name.compact,
	.header.compact,
	.header-date.compact {
		font-size: 1rem;
		padding: 1px !important;
	}
	/* END HEADER */

	/* START EVENT MODE */
	.single-event-container {
		display: grid;
		grid-template-columns: 0.5fr 2fr;
		grid-gap: 10px;
	}
	.event-left {
		grid-column: 1;
		justify-content: center;
		color: var(--primary-text-color);
		display: flex;
		flex-direction: row;
	}
	/* Fixed date column, so events line up whatever the width of each forecast */
	.single-event-container.with-weather {
		grid-template-columns: 8em minmax(0, 1fr);
	}
	.event-date-weather {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.event-weather {
		display: flex;
		flex-direction: row;
		align-items: center;
		font-size: 90%;
		white-space: nowrap;
	}
	.event-weather > * {
		margin-right: 4px;
	}
	.event-weather > :last-child {
		margin-right: 0;
	}
	.event-weather-icon {
		--mdc-icon-size: 18px;
	}
	.event-weather-high {
		font-weight: 500;
	}
	.event-weather-low,
	.event-weather-precipitation {
		opacity: 0.7;
	}
	.event-date-day,
	.event-date-month,
	.event-date-week-day {
		margin-right: 4px;
	}
	.week-number {
		color: var(--primary-color);
		-webkit-border-radius: 5px;
		border-radius: 5px;
		border: 2px solid;
		margin: 5px 0;
		width: 6em;
		text-align: center;
	}
	.event-right {
		grid-column: 2;
		color: var(--primary-text-color);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}
	.event-right-top,
	.event-right-bottom {
		display: flex;
		flex-direction: row;
		justify-content: space-between;
	}
	.event-title {
		user-select: text;
	}
	.event-title.running {
		user-select: text;
	}
	.event-title.Calendar {
		display: inline-block;
	}
	.event-location {
		text-align: right;
		display: inline-block;
		vertical-align: top;
		user-select: text;
		overflow-wrap: anywhere;
	}
	.event-location-icon {
		--mdc-icon-size: 15px;
		color: var(--cal-location-icon-color, inherit);
		height: 15px;
		width: 15px;
		margin-top: -2px;
	}
	.location-link {
		text-decoration: none;
		color: var(--accent-color);
		font-size: var(--cal-location-link-size, 100%);
		user-select: text;
	}
	.hours {
		color: var(--time-color);
		font-size: var(--time-size);
		display: inline-block;
	}
	.relative-time {
		color: var(--time-color);
		font-size: var(--time-size);
		float: right;
		padding-left: 5px;
	}
	.event-description {
		display: flex;
		justify-content: space-between;
		padding: 0px 5px 0 5px;
		color: var(--cal-description-color, inherit);
		font-size: var(--cal-description-size, 80%);
		overflow-wrap: anywhere;
		user-select: text;
	}
	.hidden-events {
		color: var(--primary-text-color);
	}
	.daywrap {
		padding: 2px 0 4px 0;
		border-top: 1px solid;
	}
	.daywrap > td {
		padding-top: 8px;
	}
	.hide-date {
		grid-template-columns: 0 1fr !important;
	}
	.compact {
		padding: 1px 1px 1px 1px;
		vertical-align: top;
	}
	/* compactMode sets line-height: 80% on ha-card, which resolves to a fixed
	   length based on the card font size. Use the same ratio relative to the
	   title's own font size so a per-entity fontSize does not overlap (#1821). */
	.single-event-container.compact .event-title {
		line-height: 0.8;
	}
	/* END EVENT MODE */

	hr.event {
		color: var(--cal-event-bar-color, var(--primary-color));
		margin: -8px 0px 2px 0px;
		border-width: 2px 0 0 0;
	}

	.single-event-container > .eventBar:first-child {
		margin-top: 8px;
	}

	.event-cal-name-icon {
		--mdc-icon-size: 15px;
	}

	.eventBar {
		margin-top: -10px;
		margin-bottom: 0px;
		grid-column: 1 / -1;
	}

	progress {
		border-radius: 2px;
		width: 100%;
		height: 3px;
		box-shadow: var(--cal-progress-shadow, 1px 1px 4px rgba(0, 0, 0, 0.2));
	}
	progress::-webkit-progress-bar {
		background-color: var(--cal-progress-bar-bg, #555);
		border-radius: 2px;
	}
	progress::-webkit-progress-value {
		background-color: var(--cal-progress-bar, var(--primary-color));
		border-radius: 2px;
	}

	ha-button-toggle-group {
		color: var(--primary-color);
	}

	.calTitleContainer {
		padding: 0px 8px 8px 8px;
	}

	.calIconSelector {
		--mdc-icon-button-size: var(--button-toggle-size, 48px);
		--mdc-icon-size: var(--button-toggle-icon-size, 24px);
		border-radius: 4px 4px 4px 4px;
		border: 1px solid var(--primary-color);
		float: right;
		display: inline-flex;
		text-align: center;
	}
	.calDateSelector {
		--mdc-icon-button-size: var(--button-toggle-size, 48px);
		--mdc-icon-size: var(--button-toggle-icon-size, 24px);
		display: inline-flex;
		text-align: center;
	}
	div.calIconSelector ha-icon-button,
	div.calDateSelector ha-icon-button {
		color: var(--primary-color);
		--mdc-icon-color: var(--cal-date-color, inherit);
	}
	div.calDateSelector .prev {
		border: 1px solid var(--primary-color);
		border-radius: 3px 0px 0px 3px;
	}
	div.calDateSelector .date {
		border: 1px solid var(--primary-color);
		border-radius: 0px 0px 0px 0px;
		padding: 4px 2px 2px 4px;
		text-decoration: none;
		color: var(--cal-date-color, inherit);
	}
	div.calDateSelector .next {
		border: 1px solid var(--primary-color);
		border-radius: 0px 4px 4px 0px;
	}

	ha-icon-button {
		--mdc-icon-size: 20px;
		--mdc-icon-button-size: 25px;
	}

	table.cal {
		margin-left: 0px;
		margin-right: 0px;
		border-spacing: 10px 5px;
		border-collapse: collapse;
		width: 100%;
		table-layout: fixed;
		color: var(--cal-event-title-color, inherit);
	}

	thead th.cal {
		color: var(--cal-weekday-color, var(--secondary-text-color));
		border: 1px solid var(--cal-grid-color);
		font-size: 11px;
		font-weight: 400;
		text-transform: uppercase;
	}

	td.cal.day {
		padding: 0px;
		border: 1px solid var(--cal-grid-color);
		text-align: center;
		vertical-align: top;
		width: 100%;
		color: var(--cal-day-color, inherit);
	}

	td.cal.day.active {
		background-color: var(--cal-active-event-bg);
	}

	.calDay {
		aspect-ratio: 1 / 1;
		font-size: 95%;
		width: 100%;
		margin: 0;
		padding: 0;
		overflow: hidden;
		position: relative;
		max-width: none;
	}

	.day-number {
		position: absolute !important;
		top: 0px;
		right: 5px;
	}

	.cal-week-number {
		position: absolute;
		top: 0px;
		left: 0px;
		background-color: #757575;
		color: #ffffff;
		font-size: 0.75em;
		padding: 2px 5px;
		font-weight: bold;
	}

	.calDay .iconDiv {
		white-space: nowrap;
		padding-top: 22px;
		padding-bottom: 5px;
	}

	/* COMPACT CALENDAR MODE — restores tight v10.0.0 grid sizing when compactMode: true */
	.month-grid.compact .calTitleContainer {
		padding: 2px 4px 4px 4px;
	}
	.month-grid.compact td.cal.day {
		padding: 2px;
		vertical-align: middle;
	}
	.month-grid.compact .calDay {
		aspect-ratio: unset;
		height: 38px;
		max-width: 38px;
		margin: auto;
	}
	.month-grid.compact .calDay .iconDiv {
		padding-top: 14px;
		padding-bottom: 0;
	}
	.month-grid.compact .calIcon {
		--mdc-icon-size: 10px;
		width: 10px;
		height: 10px;
		margin-top: 0;
	}
	.month-grid.compact .currentDay {
		width: 14px;
		height: 14px;
		line-height: 14px;
	}

	.calendar-icon-container {
		display: inline-block;
		margin-right: 10px; /* adjust this value to fit your layout */
	}

	.calendar-icon-container:nth-child(4n) {
		margin-right: 0;
	}

	.currentDay {
		width: 20px;
		height: 20px;
		background-color: var(--primary-color);
		color: var(--text-primary-color);
		text-align: center;
		line-height: 20px;
		border-radius: 50%;
		display: inline-block;
	}

	.weekendSat {
		background-color: var(--cal-weekend-sat-bg, rgba(255, 255, 255, 0.05));
	}

	.weekendSun {
		background-color: var(--cal-weekend-sun-bg, rgba(255, 255, 255, 0.15));
	}

	.differentMonth {
		opacity: 0.35;
	}

	tr.cal {
		width: 100%;
	}

	.calTableContainer {
		width: 100%;
	}

	.summary-div {
		font-size: 90%;
	}

	.summary-event-div {
		padding-top: 3px;
	}

	.bullet-event-div-accepted {
		-webkit-border-radius: 8px;
		border-radius: 8px;
		border: 4px solid;
		height: 0;
		width: 0;
		display: inline-block;
		vertical-align: middle;
	}

	.bullet-event-div-declined {
		-webkit-border-radius: 8px;
		border-radius: 8px;
		border: 1px solid;
		height: 6px;
		width: 6px;
		display: inline-block;
		vertical-align: middle;
	}

	.bullet-event-span {
		overflow: hidden;
		white-space: nowrap;
		display: inline-block;
		vertical-align: middle;
		margin: 0 5px;
		text-decoration: none !important;
	}

	.summary-fullday-div-accepted {
		-webkit-border-radius: 5px;
		border-radius: 5px;
		border: 2px solid;
		border-left: 7px solid;
		padding: 0 4px;
		margin: 5px 0;
		line-height: 16px;
	}

	.summary-fullday-div-declined {
		-webkit-border-radius: 5px;
		border-radius: 5px;
		border: 1px solid;
		padding: 0 4px;
		margin: 5px 0;
		height: 18px;
		line-height: 16px;
	}

	.calDescription {
		display: flex;
		justify-content: space-between;
		padding: 0px 5px 0 5px;
		color: var(--cal-description-color, inherit);
		font-size: var(--cal-description-size, 80%);
	}

	.calMain {
		flex-direction: row nowrap;
		display: inline-block;
		vertical-align: top;
	}

	.calIcon {
		--mdc-icon-size: 16px;
		width: 16px;
		height: 16px;
		padding-top: 0px;
		margin-top: -10px;
		margin-right: -1px;
		margin-left: -1px;
	}

	.event-icon {
		--mdc-icon-size: 15px !important;
		padding-top: 0px;
		margin-top: -10px;
		margin-right: -1px;
		margin-left: -1px;
	}

	.loader {
		border: 4px solid var(--cal-loader-track-color, #f3f3f3);
		border-top: 4px solid var(--cal-loader-color, var(--primary-color, grey));
		border-radius: 50%;
		width: 14px;
		height: 14px;
		animation: spin 2s linear infinite;
		float: left;
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	/* PLANNER VIEW */
	.planner-container {
		display: flex;
		flex-direction: column;
		overflow-x: auto;
	}

	.planner-header-row {
		display: flex;
		flex-direction: row;
	}

	.planner-corner {
		min-width: 150px;
		width: 150px;
		flex-shrink: 0;
		border-bottom: 1px solid var(--divider-color);
	}

	.planner-header {
		flex: 1;
		text-align: center;
		font-weight: bold;
		padding: 8px;
		min-width: 150px;
		border-bottom: 1px solid var(--divider-color);
	}

	.planner-row {
		display: flex;
		flex-direction: row;
		border-bottom: 1px solid var(--divider-color);
	}

	.planner-day-label {
		min-width: 150px;
		width: 150px;
		flex-shrink: 0;
		padding: 8px;
		border-right: 1px solid var(--divider-color);
		border-left: 1px solid var(--divider-color);
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		overflow: hidden;
	}

	.day-name {
		font-weight: bold;
	}

	.day-date {
		font-size: 0.9em;
		opacity: 0.8;
	}

	.planner-cell {
		flex: 1;
		min-width: 150px;
		padding: 4px;
		border-right: 1px solid var(--divider-color);
	}

	.planner-event {
		background-color: var(--cal-event-background-color, rgba(0, 0, 0, 0.1));
		border-radius: 4px;
		padding: 4px;
		margin-bottom: 4px;
		font-size: 0.9em;
	}

	.planner-event-time {
		font-size: 0.8em;
		opacity: 0.8;
	}

	/* INLINE CALENDAR VIEW */
	.calDay.inline {
		aspect-ratio: unset;
		height: auto;
		max-width: none;
		min-height: 100px;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		text-align: left;
		margin: 0;
		width: 100%;
	}

	.calDay.inline .events {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 2px;
		overflow-y: auto;
		max-height: 150px;
	}

	.event-bar {
		padding: 2px 4px;
		border-radius: 3px;
		font-size: 0.8em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		cursor: pointer;
		margin-bottom: 2px;
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.event-bar:hover {
		opacity: 0.8;
	}

	.event-bar .time {
		font-weight: bold;
	}

	.event-bar .title {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.event-bar .event-icon {
		--mdc-icon-size: 14px;
	}

	/* MODAL */
	.modal {
		display: none;
		position: fixed;
		z-index: 1000;
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		overflow: auto;
		background-color: var(--cal-modal-overlay-bg, rgba(0, 0, 0, 0.4));
	}

	.modal.open {
		display: block;
	}

	.modal-content {
		background-color: var(--cal-modal-bg, var(--card-background-color, white));
		margin: 15% auto;
		padding: 20px;
		border: 1px solid var(--cal-modal-border-color, #888);
		width: 80%;
		max-width: 500px;
		border-radius: 8px;
		position: relative;
		color: var(--cal-modal-color, var(--primary-text-color));
	}

	.modal-close {
		color: var(--cal-modal-close-color, #aaa);
		float: right;
		font-size: 28px;
		font-weight: bold;
		cursor: pointer;
	}

	.modal-close:hover,
	.modal-close:focus {
		color: var(--cal-modal-close-hover-color, var(--primary-text-color, black));
		text-decoration: none;
		cursor: pointer;
	}

	.modal-event-title {
		font-size: 1.5em;
		font-weight: bold;
		margin-bottom: 10px;
	}

	.modal-event-time {
		font-size: 1.1em;
		color: var(--secondary-text-color);
		margin-bottom: 10px;
	}
`;
