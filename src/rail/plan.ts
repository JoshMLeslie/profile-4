/**
 * Trip planning for the rail's car, as pure functions over named places. The
 * engine (train.ts) turns places into measured points and animates them.
 *
 * Each loop joins the trunk at both ends: at the top through its station, and
 * at the bottom through the exit back onto the trunk. The car always takes the
 * end that faces where it's going, so a trip only ever runs one way, north or
 * south, and never overshoots a stop to come back to it.
 *
 * The order is fixed, and the car and the accordion never move together:
 *   1. If the car is in a loop it's leaving, it rides to that loop's end that
 *      faces the destination.
 *   2. It rides the trunk to where it waits: the target page, or the end of
 *      the loop it is heading into that faces it.
 *   3. The accordion swaps (one section closes, another opens), if it changes.
 *   4. The car rides into the open loop to its stop.
 */
import { SECTION_ORDER, type SectionId, type Stop } from './model.ts';

export type Place =
	| { kind: 'page'; stopId: string }
	/** The section's station on the trunk: the loop's top junction. */
	| { kind: 'station'; section: SectionId }
	/** The top corner, where the loop leaves the station at 45° and turns down. */
	| { kind: 'entry'; section: SectionId }
	| { kind: 'item'; section: SectionId; stopId: string }
	/** The bottom corner, where the loop turns back toward the trunk at 45°. */
	| { kind: 'exitCorner'; section: SectionId }
	/** The loop's bottom junction, on the trunk below it. */
	| { kind: 'exit'; section: SectionId };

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

/** The section whose loop a place sits on, if any (junctions are on the trunk). */
const loopOf = (p: Place | null): SectionId | null =>
	p && (p.kind === 'item' || p.kind === 'entry' || p.kind === 'exitCorner') ? p.section : null;

const order = (s: SectionId) => SECTION_ORDER.indexOf(s);

/**
 * Where a trunk place sits, top to bottom: pages above every section, and a
 * loop's exit between its station and the next section's.
 */
function trunkRank(p: Place): number {
	if (p.kind === 'page') return -1;
	return order(p.section) + (p.kind === 'exit' ? 0.5 : 0);
}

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

	const carLoop = loopOf(car);

	// Within one open loop, ride straight along it.
	if (carLoop && end.kind === 'item' && end.section === carLoop && open === carLoop && nextOpen === carLoop) {
		return samePlace(car, end) ? [] : [{ type: 'ride', via: [car, end] }];
	}

	const legs: Leg[] = [];
	const via: Place[] = [car];
	let at: Place = car;

	// 1. Out of the current loop, by the end that faces the destination.
	if (carLoop) {
		const south = end.kind !== 'page' && order(end.section) > order(carLoop);
		const [corner, junction]: Place[] = south
			? [{ kind: 'exitCorner', section: carLoop }, { kind: 'exit', section: carLoop }]
			: [{ kind: 'entry', section: carLoop }, { kind: 'station', section: carLoop }];
		if (!samePlace(car, corner)) via.push(corner);
		via.push(junction);
		at = junction;
	}

	// 2. Along the trunk to the page, or to the end of the next loop that faces the car.
	let into: Place[] = [];
	let wait: Place = end;
	if (end.kind === 'item') {
		const fromAbove = trunkRank(at) <= order(end.section);
		wait = fromAbove ? { kind: 'station', section: end.section } : { kind: 'exit', section: end.section };
		into = fromAbove
			? [wait, { kind: 'entry', section: end.section }, end]
			: [wait, { kind: 'exitCorner', section: end.section }, end];
	}
	if (!samePlace(at, wait)) {
		via.push(wait);
		at = wait;
	}
	if (via.length > 1) legs.push({ type: 'ride', via });

	// 3. The accordion, while the car waits.
	legs.push(...swap);

	// 4. Into the loop.
	if (into.length) legs.push({ type: 'ride', via: into });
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
