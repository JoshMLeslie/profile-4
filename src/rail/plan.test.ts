import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { locate } from './locate.ts';
import { allStops, rail, SECTION_ORDER, type SectionId } from './model.ts';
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

	it('item to a section above: out the top, into the bottom', () => {
		const legs = planTrip({
			car: item('/blog/adp'),
			target: stop('/case-study/driverless-2017'),
			open: 'jobs',
			nextOpen: 'cases',
		});
		// Case Studies is above Jobs: up out of Jobs' top, into Case Studies' bottom.
		assert.deepEqual(describeLegs(legs), [
			'ride item:jobs:adp > entry:jobs > station:jobs > exit:cases',
			'swap cases',
			'ride exit:cases > exitCorner:cases > item:cases:driverless-2017',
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
		// Volunteering is below Jobs: down out of Jobs' bottom, into Volunteering's top.
		assert.deepEqual(describeLegs(legs), [
			'ride item:jobs:adp > exitCorner:jobs > exit:jobs > station:vol',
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

	it('leaving a loop southward takes its bottom exit', () => {
		const legs = planTrip({ car: item('/blog/adp'), target: stop('/blog/pcw', '', 'vol'), open: 'jobs', nextOpen: 'vol' });
		assert.equal(describeLegs(legs)[0], 'ride item:jobs:adp > exitCorner:jobs > exit:jobs > station:vol');
	});

	it('entering a loop from below comes up through its bottom', () => {
		const legs = planTrip({ car: item('/blog/pcw', 'vol'), target: stop('/blog/adp'), open: 'vol', nextOpen: 'jobs' });
		assert.deepEqual(describeLegs(legs), [
			'ride item:vol:pcw > entry:vol > station:vol > exit:jobs',
			'swap jobs',
			'ride exit:jobs > exitCorner:jobs > item:jobs:adp',
		]);
	});

	it('a game stop rides into Games like any item', () => {
		const legs = planTrip({ car: page('/'), target: stop('/games', '?play=gravediner'), open: null, nextOpen: 'games' });
		assert.equal(describeLegs(legs).at(-1), 'ride station:games > entry:games > item:games:gravediner');
	});
});

/**
 * Every place's height on the rail, top to bottom, for checking that a trip
 * only ever runs one way. Pages sit above the sections; within a section the
 * station, the top corner, the stops in order, the bottom corner, the exit.
 */
function height(p: Place): number {
	if (p.kind === 'page') return rail.pages.findIndex((s) => s.id === p.stopId) - 10;
	const base = SECTION_ORDER.indexOf(p.section) * 100;
	switch (p.kind) {
		case 'station':
			return base;
		case 'entry':
			return base + 1;
		case 'item':
			return base + 2 + rail.sections.find((s) => s.id === p.section)!.stops.findIndex((s) => s.id === p.stopId);
		case 'exitCorner':
			return base + 98;
		case 'exit':
			return base + 99;
	}
}

describe('planTrip never doubles back', () => {
	const stops = allStops();
	for (const from of stops) {
		for (const to of stops) {
			const open = initialOpenFor(from);
			const nextOpen = to.sectionId ?? null;
			const car = restingPlace(from, open)!;
			it(`${from.id} → ${to.id}`, () => {
				const legs = planTrip({ car, target: to, open, nextOpen });
				const heights = legs.flatMap((l) => (l.type === 'ride' ? l.via.map(height) : []));
				const deltas = heights.slice(1).map((h, i) => Math.sign(h - heights[i])).filter(Boolean);
				assert.ok(deltas.every((d) => d === deltas[0]), `${describeLegs(legs).join(' | ')}`);
			});
		}
	}
});

/** A stop's own section is open while the car sits at it; pages have none. */
function initialOpenFor(stop: { sectionId?: SectionId }): SectionId | null {
	return stop.sectionId ?? null;
}
