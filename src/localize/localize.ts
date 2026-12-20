import { FEATURE_REQUEST } from '../const';
import { globalData } from '../helpers/globals';
import * as ar from './languages/ar.json';
import * as ca from './languages/ca.json';
import * as cs from './languages/cs.json';
import * as da from './languages/da.json';
import * as de from './languages/de.json';
import * as en from './languages/en.json';
import * as es from './languages/es.json';
import * as et from './languages/et.json';
import * as fi from './languages/fi.json';
import * as fr from './languages/fr.json';
import * as hu from './languages/hu.json';
import * as it from './languages/it.json';
import * as nb from './languages/nb.json';
import * as nl from './languages/nl.json';
import * as pt from './languages/pt.json';
import * as ru from './languages/ru.json';
import * as sk from './languages/sk.json';
import * as sl from './languages/sl.json';
import * as sv from './languages/sv.json';
import * as uk from './languages/uk.json';

const languages: Record<string, Record<string, unknown>> = {
	ar,
	ca,
	cs,
	da,
	de,
	en,
	'en-GB': en,
	es,
	et,
	fi,
	fr,
	hu,
	it,
	nb,
	nl,
	pt,
	ru,
	sk,
	sl,
	sv,
	uk,
};

const DEFAULT_LANG = 'en';

function getTranslatedString(key: string, lang: string): string | undefined {
	const value = key
		.split('.')
		.reduce<unknown>(
			(current, part) =>
				current && typeof current === 'object' ? (current as Record<string, unknown>)[part] : undefined,
			languages[lang],
		);
	return typeof value === 'string' ? value : undefined;
}

let languageNotSupportedMessage = false;

// Treat empty strings, the literal strings "null"/"undefined" and JSON-quoted
// values (Home Assistant stores selectedLanguage with JSON.stringify, e.g.
// '"ar"') as a plain language code so they resolve instead of falling back to
// DEFAULT_LANG or warning about an unsupported language.
export function normaliseLang(value: string | null | undefined): string | undefined {
	if (!value) return undefined;
	let trimmed = value.trim();
	while (
		trimmed.length >= 2 &&
		((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'")))
	) {
		trimmed = trimmed.slice(1, -1).trim();
	}
	if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined') return undefined;
	return trimmed;
}

export function getActiveLanguage(): string {
	return (
		normaliseLang(globalData.language) ??
		normaliseLang(globalData.hass?.locale?.language) ??
		normaliseLang(globalData.hass?.language) ??
		normaliseLang(localStorage.getItem('selectedLanguage')) ??
		DEFAULT_LANG
	);
}

export default function localize(key: string, explicitLang?: string) {
	const lang = normaliseLang(explicitLang) ?? getActiveLanguage();
	if (languages[lang]) {
		return getTranslatedString(key, lang) ?? getTranslatedString(key, DEFAULT_LANG) ?? key;
	}

	const translated = getTranslatedString(key, DEFAULT_LANG);
	if (!languageNotSupportedMessage) {
		console.warn(`Language "${lang}" not supported by Atomic Calendar, request it ${FEATURE_REQUEST}`);
		languageNotSupportedMessage = true;
	}
	return translated ?? key;
}
