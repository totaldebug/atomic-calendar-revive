import { beforeEach, describe, expect, test } from 'vitest';

import {
	getAppearanceSchema,
	getCalendarSchema,
	getEventSchema,
	getMainSchema,
	getPlannerSchema,
} from '../editor-schema';
import { setHass, setLanguage } from '../helpers/globals';

beforeEach(() => {
	setHass(null as never);
	setLanguage(null);
	localStorage.clear();
});

describe('editor schemas', () => {
	test('resolve labels when the schema is built, not at module import time', () => {
		setLanguage('de');
		expect(getMainSchema().find((field) => field.name === 'defaultMode')?.label).toBe('Standardmodus');

		setLanguage('fr');
		expect(getMainSchema().find((field) => field.name === 'defaultMode')?.label).toBe('Mode par défaut');
	});

	test('resolve labels from the hass locale when no card language is set', () => {
		setHass({ locale: { language: 'ar' } } as never);
		expect(getEventSchema().find((field) => field.name === 'showEventIcon')?.label).toBe('إظهار أيقونة الحدث');
	});

	test('fall back to English labels when a locale lacks planner keys', () => {
		setLanguage('de');
		expect(getPlannerSchema().find((field) => field.name === 'plannerDaysToShow')?.label).toBe('Days to Show');
	});

	test('build every section schema against the active language', () => {
		setLanguage('de');
		expect(getCalendarSchema().find((field) => field.name === 'calShowDescription')?.label).toBe(
			'Beschreibung anzeigen?',
		);
		expect(getAppearanceSchema().find((field) => field.name === 'dimFinishedEvents')?.label).toBe(
			'Erledigte Einträge blasser anzeigen?',
		);
	});
});
