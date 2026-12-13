import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { locate } from './locate.ts';
import type { SectionId } from './model.ts';
import { placeAfter, planTrip, restingPlace, type Leg, type Place } from './plan.ts';

const stop = (path: string, search = '', open: SectionId | null = null) => locate(path, search, { open })!;
const item = (path: string, open: SectionId | null = null): Place => restingPlace(stop(path, '', open), stop(path, '', open).sectionId!)!;
const page = (path: string): Place => restingPlace(stop(path), null)!;
const station = (section: SectionId): Place => ({ kind: 'station', section });
const entry = (section: SectionId): Place => ({ kind: 'entry', section });

/** Legs, written compactly: "ride a > b > c", "swap jobs", "jump x". */
function describeLegs(legs: Leg[]): string[] {
	const name = (p: Place | null) => {
		if (!p) return 'nowhere';
		if (p.kind === 'page' || p.kind === 'item') return p.stopId;
		return `${p.kind}:${p.section}`;
	};
	return legs.map((l) => {
		if (l.type === 'ride') return `ride ${l.via.map(name).join(' > ')}`;
		if (l.type === 'swap') return `swap ${l.open ?? 'none'}`;
		return `jump ${name(l.to)}`;
	});
}

describe('planTrip', () => {
	it('page to item: down the trunk, open the section, then into the loop', () => {
		const legs = planTrip({ car: page('/'), target: stop('/blog/adp'), open: null, nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), [
			'ride page:about > station:jobs',
			'swap jobs',
			'ride station:jobs > entry:jobs > item:jobs:adp',
		]);
	});

	it('page to item in the section already open: no swap', () => {
		const legs = planTrip({ car: page('/'), target: stop('/blog/adp'), open: 'jobs', nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), ['ride page:about > station:jobs', 'ride station:jobs > entry:jobs > item:jobs:adp']);
	});

	it('item to item across sections: out, along, swap, in', () => {
		const legs = planTrip({
			car: item('/blog/adp'),
			target: stop('/case-study/driverless-2017'),
			open: 'jobs',
			nextOpen: 'cases',
		});
		assert.deepEqual(describeLegs(legs), [
			'ride item:jobs:adp > entry:jobs > station:jobs > station:cases',
			'swap cases',
			'ride station:cases > entry:cases > item:cases:driverless-2017',
		]);
	});

	it('item to item within one section rides straight along the loop', () => {
		const legs = planTrip({ car: item('/blog/adp'), target: stop('/blog/opendoor'), open: 'jobs', nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), ['ride item:jobs:adp > item:jobs:opendoor']);
	});

	it('item to page: out to the page, then the section closes', () => {
		const legs = planTrip({ car: item('/blog/adp'), target: stop('/resume'), open: 'jobs', nextOpen: null });
		assert.deepEqual(describeLegs(legs), ['ride item:jobs:adp > entry:jobs > station:jobs > page:resume', 'swap none']);
	});

	it('page to page with a section open: rides, then closes it', () => {
		const legs = planTrip({ car: page('/'), target: stop('/calendar'), open: 'vol', nextOpen: null });
		assert.deepEqual(describeLegs(legs), ['ride page:about > page:calendar', 'swap none']);
	});

	it('opening another section with the car inside: rides out, parks on its station', () => {
		const legs = planTrip({ car: item('/blog/adp'), target: stop('/blog/adp'), open: 'jobs', nextOpen: 'cases' });
		assert.deepEqual(describeLegs(legs), ['ride item:jobs:adp > entry:jobs > station:jobs', 'swap cases']);
		assert.deepEqual(placeAfter(item('/blog/adp'), legs), station('jobs'));
	});

	it('collapsing the open section with the car inside: rides out first', () => {
		const legs = planTrip({ car: item('/blog/adp'), target: stop('/blog/adp'), open: 'jobs', nextOpen: null });
		assert.deepEqual(describeLegs(legs), ['ride item:jobs:adp > entry:jobs > station:jobs', 'swap none']);
	});

	it("reopening the car's section: swaps, then rides back in", () => {
		const legs = planTrip({ car: station('jobs'), target: stop('/blog/adp'), open: null, nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), ['swap jobs', 'ride station:jobs > entry:jobs > item:jobs:adp']);
	});

	it('toggling a section the car is not in: only the swap', () => {
		const legs = planTrip({ car: page('/'), target: stop('/'), open: 'jobs', nextOpen: 'vol' });
		assert.deepEqual(describeLegs(legs), ['swap vol']);
	});

	it('staying put plans nothing', () => {
		assert.deepEqual(planTrip({ car: item('/blog/adp'), target: stop('/blog/adp'), open: 'jobs', nextOpen: 'jobs' }), []);
		assert.deepEqual(planTrip({ car: page('/'), target: stop('/'), open: null, nextOpen: null }), []);
	});

	it('a duplicated stop goes into the section it was clicked from', () => {
		const target = stop('/blog/amt', '', 'vol');
		const legs = planTrip({ car: item('/blog/adp'), target, open: 'jobs', nextOpen: 'vol' });
		assert.deepEqual(describeLegs(legs), [
			'ride item:jobs:adp > entry:jobs > station:jobs > station:vol',
			'swap vol',
			'ride station:vol > entry:vol > item:vol:amt',
		]);
	});

	it('the same stop in the other section moves the car between loops', () => {
		const legs = planTrip({ car: item('/blog/amt'), target: stop('/blog/amt', '', 'vol'), open: 'jobs', nextOpen: 'vol' });
		assert.equal(describeLegs(legs).at(-1), 'ride station:vol > entry:vol > item:vol:amt');
	});

	it('an interrupted car snapped to a loop corner rides out from there', () => {
		const legs = planTrip({ car: entry('jobs'), target: stop('/calendar'), open: 'jobs', nextOpen: null });
		assert.deepEqual(describeLegs(legs), ['ride entry:jobs > station:jobs > page:calendar', 'swap none']);
	});

	it('a car with no place jumps straight to its stop', () => {
		const legs = planTrip({ car: null, target: stop('/blog/adp'), open: null, nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), ['swap jobs', 'jump item:jobs:adp']);
	});

	it('an unlisted page hides the car', () => {
		const legs = planTrip({ car: page('/'), target: null, open: 'jobs', nextOpen: null });
		assert.deepEqual(describeLegs(legs), ['swap none', 'jump nowhere']);
	});

	it('a game stop rides into Games like any item', () => {
		const legs = planTrip({ car: page('/'), target: stop('/games', '?play=gravediner'), open: null, nextOpen: 'games' });
		assert.equal(describeLegs(legs).at(-1), 'ride station:games > entry:games > item:games:gravediner');
	});
});
