import { FEATURE_REQUEST } from '../const';
import * as ar from './languages/ar.json';
import * as ca from './languages/ca.json';
import * as cs from './languages/cs.json';
import * as da from './languages/da.json';
import * as de from './languages/de.json';
import * as en from './languages/en.json';
import * as en_GB from './languages/en.json';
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
import { globalData } from '../helpers/globals';

const languages: object = {
	ar,
	ca,
	cs,
	da,
	de,
	en,
	'en-GB': en_GB,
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
	try {
		return key.split('.').reduce((o, i) => (o as Record<string, unknown>)[i], languages[lang]) as string;
	} catch (error) {
		console.error(`Error translating key "${key}" in language "${lang}":`, error);
		return undefined;
	}
}

let languageNotSupportedMessage = false;

// Treat empty strings and the literal string "null"/"undefined" (which can end
// up persisted in localStorage) as "no language selected" so we fall back to
// DEFAULT_LANG instead of warning about an unsupported language.
function normaliseLang(value: string | null | undefined): string | undefined {
	if (!value) return undefined;
	const trimmed = value.trim();
	if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined') return undefined;
	return trimmed;
}

export default function localize(key: string) {
	const lang =
		normaliseLang(globalData.language) ??
		normaliseLang(globalData.hass?.locale?.language) ??
		normaliseLang(globalData.hass?.language) ??
		normaliseLang(localStorage.getItem('selectedLanguage')) ??
		DEFAULT_LANG;
	if (languages[lang]) {
		// eslint-disable-next-line no-var
		var translated = getTranslatedString(key, lang);
	} else {
		translated = getTranslatedString(key, DEFAULT_LANG);
		if (!languageNotSupportedMessage) {
			console.warn(`Language "${lang}" not supported by Atomic Calendar, request it ${FEATURE_REQUEST}`);
			languageNotSupportedMessage = true;
		}
	}

	return translated ?? key;
}
