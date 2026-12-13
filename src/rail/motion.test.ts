import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { heading, nearestIndex, pathLength, pointAlong, rideDurations, rideKeyframes, rideMs, TIMING, tripScale } from './motion.ts';

const P = (x: number, y: number) => ({ x, y });

describe('pathLength', () => {
	it('adds up the segments', () => {
		assert.equal(pathLength([P(0, 0), P(0, 30), P(40, 60)]), 80);
	});
});

describe('rideDurations', () => {
	it('keeps one speed across rides of different lengths', () => {
		const [a, b] = rideDurations([[P(0, 0), P(0, 180)], [P(0, 0), P(0, 360)]]);
		assert.equal(b / a, 2);
		assert.equal(a, 180 / TIMING.speed);
	});

	it('gives a short hop a minimum duration', () => {
		assert.deepEqual(rideDurations([[P(0, 0), P(0, 10)]]), [TIMING.minRideMs]);
	});

	it('spends no time on a ride that goes nowhere', () => {
		assert.deepEqual(rideDurations([[P(5, 5), P(5, 5)]]), [0]);
	});

	it('speeds a long trip up to fit the cap, keeping the proportions', () => {
		const ms = rideDurations([[P(0, 0), P(0, 900)], [P(0, 0), P(0, 450)]]);
		assert.ok(Math.abs(ms[0] + ms[1] - TIMING.maxTripMs) < 1e-9);
		assert.ok(Math.abs(ms[0] / ms[1] - 2) < 1e-9);
	});
});

describe('heading', () => {
	it('reads the same riding up or down the trunk', () => {
		assert.equal(heading(P(0, 0), P(0, 10)), 90);
		assert.equal(heading(P(0, 10), P(0, 0)), 90);
	});
	it('reads the same into and out of a loop corner', () => {
		assert.equal(heading(P(38, 0), P(62, 24)), 45);
		assert.equal(heading(P(62, 24), P(38, 0)), 45);
	});
});

describe('rideKeyframes', () => {
	it('spaces keyframes by distance, not by count', () => {
		const frames = rideKeyframes([P(38, 0), P(38, 100), P(38, 400)]);
		assert.deepEqual(
			frames.map((f) => f.offset),
			[0, 0.25, 1],
		);
	});

	it('turns sharply at a corner: two keyframes, same offset, two headings', () => {
		const frames = rideKeyframes([P(38, 0), P(62, 24), P(62, 124)]);
		const atCorner = frames.filter((f) => f.offset === frames[1].offset);
		assert.equal(atCorner.length, 2);
		assert.match(String(atCorner[0].transform), /rotate\(45deg\)/);
		assert.match(String(atCorner[1].transform), /rotate\(90deg\)/);
	});

	it('keeps offsets in order, as the Web Animations API requires', () => {
		const frames = rideKeyframes([P(38, 0), P(38, 50), P(62, 74), P(62, 300), P(62, 300)]);
		const offsets = frames.map((f) => f.offset as number);
		assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
		assert.equal(offsets.at(-1), 1);
	});

	it('eases from and to a parked heading on the first and last segments', () => {
		// Station (trunk) to loop corner to an item, starting and ending upright.
		const frames = rideKeyframes([P(38, 0), P(62, 24), P(62, 124)], 90, 90);
		assert.match(String(frames[0].transform), /rotate\(90deg\)/); // leaves upright, turns to 45° along the diagonal
		assert.match(String(frames[1].transform), /rotate\(45deg\)/); // at the corner
		assert.match(String(frames.at(-1)!.transform), /rotate\(90deg\)/);
		const back = rideKeyframes([P(62, 124), P(62, 24), P(38, 0)], 90, 90);
		assert.match(String(back.at(-1)!.transform), /rotate\(90deg\)/); // merges onto the trunk upright
	});

	it('holds still for a ride with one point', () => {
		const frames = rideKeyframes([P(10, 10)], 45);
		assert.equal(frames.length, 2);
		assert.equal(frames[0].transform, frames[1].transform);
	});
});

describe('pointAlong', () => {
	const route = [P(38, 0), P(38, 100), P(62, 124)];
	it('finds the point a fraction of the way by distance', () => {
		const half = pathLength(route) / 2;
		const { point, heading: h } = pointAlong(route, half / pathLength(route));
		assert.ok(Math.abs(point.y - half) < 1e-9 && point.x === 38);
		assert.equal(h, 90);
	});
	it('clamps to the ends', () => {
		assert.deepEqual(pointAlong(route, -1).point, P(38, 0));
		assert.deepEqual(pointAlong(route, 2).point, P(62, 124));
	});
});

describe('nearestIndex', () => {
	it('picks the closest candidate', () => {
		assert.equal(nearestIndex(P(38, 61), [P(38, 0), P(38, 60), P(38, 120)]), 1);
	});
});

describe('tripScale and rideMs', () => {
	it('leave a short trip at cruising speed', () => {
		assert.equal(tripScale([[P(0, 0), P(0, 200)]]), 1);
		assert.equal(rideMs([P(0, 0), P(0, 180)]), 200);
	});
	it('scale a long trip so its rides sum to the cap', () => {
		const rides = [[P(0, 0), P(0, 900)], [P(0, 0), P(0, 900)]];
		const scale = tripScale(rides);
		const total = rides.reduce((sum, r) => sum + rideMs(r, scale), 0);
		assert.ok(Math.abs(total - TIMING.maxTripMs) < 1e-9);
	});
});
