/**
 * Trip planning for the rail's car, as pure functions over named places. The
 * engine (train.ts) turns places into measured points and animates them.
 *
 * The order is fixed, and the car and the accordion never move together:
 *   1. If the car is in a loop it's leaving, it rides back up to that
 *      section's station.
 *   2. It rides the trunk to where it waits: the target page, or the station
 *      of the section it is heading into.
 *   3. The accordion swaps (one section closes, another opens), if it changes.
 *   4. The car rides down into the open loop to its stop.
 */
import type { SectionId, Stop } from './model.ts';

export type Place =
	| { kind: 'page'; stopId: string }
	| { kind: 'station'; section: SectionId }
	/** The corner where a loop leaves the trunk at 45° and turns down. */
	| { kind: 'entry'; section: SectionId }
	| { kind: 'item'; section: SectionId; stopId: string };

export type Leg =
	| { type: 'ride'; via: Place[] }
	| { type: 'swap'; open: SectionId | null }
	/** Place the car with no travel (it had no place before), or hide it (null). */
	| { type: 'jump'; to: Place | null };

export function samePlace(a: Place | null, b: Place | null): boolean {
	if (!a || !b) return a === b;
	if (a.kind !== b.kind) return false;
	switch (a.kind) {
		case 'page':
			return a.stopId === (b as typeof a).stopId;
		case 'item':
			return a.stopId === (b as typeof a).stopId && a.section === (b as typeof a).section;
		default:
			return a.section === (b as { section: SectionId }).section;
	}
}

/** The section whose loop a place sits in, if any. */
const loopOf = (p: Place | null): SectionId | null =>
	p && (p.kind === 'item' || p.kind === 'entry') ? p.section : null;

/**
 * Where the car ends up: on its stop when the stop's section is open, on that
 * section's station when it's closed ("you are in Jobs"), on the page station
 * for a page, or nowhere for a page the rail doesn't list.
 */
export function restingPlace(target: Stop | null, open: SectionId | null): Place | null {
	if (!target) return null;
	if (!target.sectionId) return { kind: 'page', stopId: target.id };
	if (target.sectionId === open) return { kind: 'item', section: target.sectionId, stopId: target.id };
	return { kind: 'station', section: target.sectionId };
}

export interface TripInput {
	/** Where the car is now; null when it has no place yet or is hidden. */
	car: Place | null;
	/** The stop the URL names. */
	target: Stop | null;
	/** The section open now, and the one open when the trip ends. */
	open: SectionId | null;
	nextOpen: SectionId | null;
}

export function planTrip({ car, target, open, nextOpen }: TripInput): Leg[] {
	const end = restingPlace(target, nextOpen);
	const swap: Leg[] = open !== nextOpen ? [{ type: 'swap', open: nextOpen }] : [];

	// Nothing to ride from, or nowhere to park: no travel.
	if (!car || !end) {
		return [...swap, ...(samePlace(car, end) ? [] : [{ type: 'jump' as const, to: end }])];
	}

	const legs: Leg[] = [];
	const via: Place[] = [car];
	let at: Place = car;
	const carLoop = loopOf(car);

	// Within one open loop, ride straight along it.
	if (carLoop && end.kind === 'item' && end.section === carLoop && open === carLoop && nextOpen === carLoop) {
		return samePlace(car, end) ? [] : [{ type: 'ride', via: [car, end] }];
	}

	// 1. Out of the current loop, back up to its station.
	if (carLoop) {
		if (car.kind === 'item') via.push({ kind: 'entry', section: carLoop });
		at = { kind: 'station', section: carLoop };
		via.push(at);
	}

	// 2. Along the trunk to the page, or to the station the car waits at.
	const wait: Place = end.kind === 'item' ? { kind: 'station', section: end.section } : end;
	if (!samePlace(at, wait)) {
		via.push(wait);
		at = wait;
	}
	if (via.length > 1) legs.push({ type: 'ride', via });

	// 3. The accordion, while the car waits.
	legs.push(...swap);

	// 4. Down into the loop.
	if (end.kind === 'item') {
		legs.push({ type: 'ride', via: [at, { kind: 'entry', section: end.section }, end] });
	}
	return legs;
}

/** The car's place once a trip's legs have run. */
export function placeAfter(car: Place | null, legs: Leg[]): Place | null {
	let at = car;
	for (const leg of legs) {
		if (leg.type === 'ride') at = leg.via[leg.via.length - 1];
		if (leg.type === 'jump') at = leg.to;
	}
	return at;
}
