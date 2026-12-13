/**
 * The car's motion as pure math: path lengths, constant-speed timing, the
 * keyframes for one ride, and where the car is partway through one. No DOM
 * here, so it's all testable under Node.
 */

export interface Point {
	x: number;
	y: number;
}

export interface Timing {
	/** Cruising speed, px per ms. */
	speed: number;
	/** No ride is quicker than this, so a short hop still reads as travel. */
	minRideMs: number;
	/** A whole trip's rides fit in this; past it, the speed rises to fit. */
	maxTripMs: number;
}

export const TIMING: Timing = { speed: 0.9, minRideMs: 120, maxTripMs: 900 };

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export function pathLength(points: Point[]): number {
	let total = 0;
	for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
	return total;
}

/**
 * How long each ride takes: length over speed, at least minRideMs, and all
 * of them scaled down together if the trip would run past maxTripMs. A ride
 * that goes nowhere takes no time.
 */
export function rideDurations(rides: Point[][], timing: Timing = TIMING): number[] {
	const raw = rides.map((pts) => {
		const len = pathLength(pts);
		return len === 0 ? 0 : Math.max(timing.minRideMs, len / timing.speed);
	});
	const total = raw.reduce((a, b) => a + b, 0);
	if (total <= timing.maxTripMs) return raw;
	const scale = timing.maxTripMs / total;
	return raw.map((ms) => (ms === 0 ? 0 : Math.max(timing.minRideMs * scale, ms * scale)));
}

/**
 * The car's heading along a segment, folded into (-90°, 90°]: the car is
 * symmetric end to end, so riding up and riding down look the same and it
 * never spins half a turn at a reversal.
 */
export function heading(a: Point, b: Point): number {
	let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
	while (deg <= -90) deg += 180;
	while (deg > 90) deg -= 180;
	return Math.round(deg * 1000) / 1000;
}

export const carTransform = (p: Point, deg: number) => `translate(${round(p.x)}px, ${round(p.y)}px) rotate(${deg}deg)`;

const round = (n: number) => Math.round(n * 100) / 100;

/** Drop repeated points, which would make zero-length segments with no heading. */
function dedupe(points: Point[]): Point[] {
	return points.filter((p, i) => i === 0 || dist(points[i - 1], p) > 0.01);
}

/**
 * Keyframes for one ride, spaced by distance so the car keeps one speed.
 * Each corner gets two keyframes at the same offset, one per heading, so the
 * car turns at the corner instead of rotating slowly along the whole segment.
 */
export function rideKeyframes(points: Point[], startHeading?: number): Keyframe[] {
	const pts = dedupe(points);
	if (pts.length < 2) {
		const deg = startHeading ?? 90;
		return [{ offset: 0, transform: carTransform(pts[0], deg) }, { offset: 1, transform: carTransform(pts[0], deg) }];
	}
	const total = pathLength(pts);
	const frames: Keyframe[] = [];
	let travelled = 0;
	for (let i = 0; i < pts.length; i++) {
		const offset = i === pts.length - 1 ? 1 : travelled / total;
		const incoming = i > 0 ? heading(pts[i - 1], pts[i]) : undefined;
		const outgoing = i < pts.length - 1 ? heading(pts[i], pts[i + 1]) : undefined;
		if (incoming !== undefined) frames.push({ offset, transform: carTransform(pts[i], incoming) });
		if (outgoing !== undefined && outgoing !== incoming) frames.push({ offset, transform: carTransform(pts[i], outgoing) });
		if (i < pts.length - 1) travelled += dist(pts[i], pts[i + 1]);
	}
	return frames;
}

/** Where the car is, and its heading, a fraction of the way along a ride by distance. */
export function pointAlong(points: Point[], fraction: number): { point: Point; heading: number } {
	const pts = dedupe(points);
	if (pts.length < 2) return { point: pts[0], heading: 90 };
	const total = pathLength(pts);
	const target = Math.min(1, Math.max(0, fraction)) * total;
	// The ends exactly, without float drift from summing segments.
	if (target >= total) return { point: pts[pts.length - 1], heading: heading(pts[pts.length - 2], pts[pts.length - 1]) };
	let travelled = 0;
	for (let i = 1; i < pts.length; i++) {
		const seg = dist(pts[i - 1], pts[i]);
		if (travelled + seg >= target || i === pts.length - 1) {
			const t = seg === 0 ? 0 : Math.min(1, (target - travelled) / seg);
			return {
				point: { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t },
				heading: heading(pts[i - 1], pts[i]),
			};
		}
		travelled += seg;
	}
	return { point: pts[pts.length - 1], heading: heading(pts[pts.length - 2], pts[pts.length - 1]) };
}

/** Index of the candidate nearest a point (the car's position when a trip is cut short). */
export function nearestIndex(point: Point, candidates: Point[]): number {
	let best = -1;
	let bestDist = Infinity;
	candidates.forEach((c, i) => {
		const d = dist(point, c);
		if (d < bestDist) {
			best = i;
			bestDist = d;
		}
	});
	return best;
}
