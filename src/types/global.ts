import { LovelaceCard, LovelaceCardEditor } from '../types/lovelace';

declare global {
	interface HTMLElementTagNameMap {
		'atomic-calendar-revive-editor': LovelaceCardEditor;
		'atomic-calendar-revive': LovelaceCard;
	}
}
