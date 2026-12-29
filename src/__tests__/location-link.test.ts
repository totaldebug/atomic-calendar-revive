import { describe, expect, test } from 'vitest';

import { getCalendarLocationHTML, getLocationHTML } from '../lib/common.html';
import EventClass from '../lib/event.class';
import { makeConfig, timedEvent } from './fixtures';

function eventAt(location: string): EventClass {
	return new EventClass(
		timedEvent('2026-04-25T14:00:00', '2026-04-25T15:00:00', 'Meeting', { location }),
		makeConfig(),
	);
}

// The href is the first value of both location templates
const links = (location: string) => [
	getLocationHTML(makeConfig(), eventAt(location)).values[0] as string,
	getCalendarLocationHTML(makeConfig(), eventAt(location)).values[0] as string,
];

describe('location link', () => {
	test.each([
		'10 Downing Street, London',
		'Barnes & Noble, 555 5th Ave, New York',
		'1600 Main St #200, Springfield',
		'C++ Meetup, Room 5',
		'100% Bar, Berlin',
		'Café Größenwahn, Zürich',
		'Public Library\n1001 Arapahoe Ave, Boulder',
	])('searches Google Maps for the whole of "%s"', (location) => {
		for (const link of links(location)) {
			const url = new URL(link);
			expect(url.host).toBe('maps.google.com');
			expect(url.hash).toBe('');
			expect([...url.searchParams]).toEqual([['q', location]]);
		}
	});

	test('a location that is a link is used as it is', () => {
		const location = 'https://zoom.us/j/123456789?pwd=a+b%20c&uname=x#success';
		expect(links(location)).toEqual([location, location]);
	});
});
