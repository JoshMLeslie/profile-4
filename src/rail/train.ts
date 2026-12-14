/**
 * The car on the rail: measures where each place is on screen, rides the car
 * between them with the Web Animations API, and runs the accordion swap while
 * the car waits. The order of a trip comes from plan.ts; this file only moves
 * things.
 *
 * Geometry is read from the DOM every time, never cached across a swap or a
 * scroll: each row's dot ([data-rail-dot]) is the truth. A loop's top corner
 * sits --rail-jog below its station at --rail-loop-x; its bottom junction is
 * the bottom of its container, with the bottom corner --rail-jog above that.
 */
import type { SectionId } from './model.ts';
import { carTransform, nearestIndex, pointAlong, rideKeyframes, rideMs, tripScale, type Point } from './motion.ts';
import { placeAfter, type Leg, type Place } from './plan.ts';

export const SWAP_MS = 240;
/** Every stop sits on a vertical line, so a parked car stands upright. */
const PARKED = 90;
const EASE = 'cubic-bezier(0.45, 0, 0.25, 1)';

export function placeKey(p: Place): string {
	switch (p.kind) {
		case 'page':
			return `page|${p.stopId}`;
		case 'item':
			return `item|${p.section}|${p.stopId}`;
		default:
			return `${p.kind}|${p.section}`;
	}
}

export interface TrainParts {
	/** The rail; every position is measured relative to it. */
	root: HTMLElement;
	/** Full-size layer over the rail that holds the car; clipped to the scrolling middle while the car parks there. */
	layer: HTMLElement;
	car: HTMLElement;
	/** The scrolling middle region. */
	middle: HTMLElement;
	/** Commit a new open section to the DOM synchronously (React: flushSync). */
	swap(open: SectionId | null): void;
}

interface Ride {
	anim: Animation;
	points: Point[];
	via: Place[];
}

export class Train {
	private place: Place | null = null;
	private heading = PARKED;
	private ride: Ride | null = null;
	private swapping: Promise<void> | null = null;
	private run = 0;
	private readonly parts: TrainParts;

	constructor(parts: TrainParts) {
		this.parts = parts;
	}

	get at(): Place | null {
		return this.place;
	}

	/** Re-measure and re-place the parked car, after a scroll, resize, or font load. */
	repark(): void {
		if (!this.ride && !this.swapping) this.park(this.place);
	}

	/**
	 * Run a trip. makeLegs is called once the car's starting place is known,
	 * which may be partway through a trip this one cuts short. Resolves true
	 * when the trip ran to the end, false when a newer trip cut it short.
	 */
	async go(makeLegs: (car: Place | null) => Leg[], opts: { instant?: boolean } = {}): Promise<boolean> {
		const run = ++this.run;
		// A swap in progress always finishes: half-open sections would strand the car.
		if (this.swapping) await this.swapping;
		if (run !== this.run) return false;

		let car = this.place;
		let lead: Point | null = null;
		if (this.ride) {
			// Cut short mid-ride: carry on from where the car is, via the nearest place on its route.
			const { anim, points, via } = this.ride;
			const progress = anim.effect?.getComputedTiming().progress ?? 1;
			const now = pointAlong(points, progress ?? 1);
			anim.cancel();
			this.ride = null;
			const known = via.map((p) => ({ p, pt: this.pointOf(p) })).filter((v): v is { p: Place; pt: Point } => !!v.pt);
			const i = nearestIndex(now.point, known.map((v) => v.pt));
			if (i >= 0) car = known[i].p;
			lead = now.point;
			this.heading = now.heading;
			this.parts.car.style.transform = carTransform(now.point, now.heading);
		}

		const legs = makeLegs(car);
		if (opts.instant || this.stillOnly()) {
			for (const leg of legs) if (leg.type === 'swap') this.parts.swap(leg.open);
			this.park(placeAfter(car, legs));
			return true;
		}

		// One speed for the whole trip, sped up together if it would run long. The
		// estimate uses today's geometry; rides after a swap re-measure their own.
		const scale = tripScale(legs.flatMap((l) => (l.type === 'ride' ? [this.points(l.via)] : [])));

		for (const leg of legs) {
			if (run !== this.run) return false;
			if (leg.type === 'swap') await this.doSwap(leg.open);
			else if (leg.type === 'jump') this.park(leg.to);
			else {
				const finished = await this.doRide(leg.via, lead, scale);
				lead = null;
				if (!finished) return false;
			}
		}
		return run === this.run;
	}

	/** No travel when the user asks for reduced motion or the page isn't visible. */
	private stillOnly(): boolean {
		return document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	private pointOf(p: Place): Point | null {
		if (p.kind === 'entry' || p.kind === 'exit' || p.kind === 'exitCorner') {
			const station = this.pointOf({ kind: 'station', section: p.section });
			if (!station) return null;
			const css = getComputedStyle(this.parts.root);
			const num = (name: string) => parseFloat(css.getPropertyValue(name)) || 0;
			const jog = num('--rail-jog');
			const loopX = station.x + num('--rail-loop-x') - num('--rail-trunk-x');
			if (p.kind === 'entry') return { x: loopX, y: station.y + jog };
			// The bottom junction is where the loop's container ends (rail.scss .rail-jog-out);
			// a closed loop has no height, so it sits just under the station.
			const loop = this.parts.root.querySelector(`[data-subrail="${p.section}"]`);
			if (!loop) return null;
			const bottom = loop.getBoundingClientRect().bottom - this.parts.root.getBoundingClientRect().top;
			return p.kind === 'exit' ? { x: station.x, y: bottom } : { x: loopX, y: bottom - jog };
		}
		const dot = this.parts.root.querySelector(`[data-rail-place="${placeKey(p)}"] [data-rail-dot]`);
		if (!dot) return null;
		const r = dot.getBoundingClientRect();
		const o = this.parts.root.getBoundingClientRect();
		return { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top };
	}

	private points(via: Place[]): Point[] {
		return via.map((p) => this.pointOf(p)).filter((pt): pt is Point => !!pt);
	}

	/** The scrolling middle's visible window, in rail coordinates. */
	private window(): { top: number; bottom: number; railBottom: number } {
		const m = this.parts.middle.getBoundingClientRect();
		const o = this.parts.root.getBoundingClientRect();
		return { top: m.top - o.top, bottom: m.bottom - o.top, railBottom: o.bottom - o.top };
	}

	/**
	 * Where the car may be drawn. The middle's rows that are scrolled out of view
	 * are under the pinned rows above and below, so a car on them must not show:
	 * 'middle' clips to the visible window, 'pages-and-middle' also allows the
	 * pinned page stations above it, and 'all' clips nothing.
	 */
	private clip(to: 'all' | 'middle' | 'pages-and-middle'): void {
		const { layer } = this.parts;
		if (to === 'all') {
			layer.style.clipPath = '';
			return;
		}
		const w = this.window();
		const top = to === 'middle' ? w.top : 0;
		layer.style.clipPath = `inset(${top}px 0 ${w.railBottom - w.bottom}px 0)`;
	}

	/** Scroll the middle, instantly, so a place's row is in view. */
	private reveal(p: Place, block: ScrollLogicalPosition = 'nearest'): void {
		const key = p.kind === 'exit' || p.kind === 'exitCorner' || p.kind === 'entry' ? `station|${p.section}` : placeKey(p);
		this.parts.root.querySelector(`[data-rail-place="${key}"]`)?.scrollIntoView({ block, behavior: 'instant' });
	}

	private visible(p: Place): boolean {
		const pt = this.pointOf(p);
		if (!pt) return false;
		const w = this.window();
		return pt.y >= w.top && pt.y <= w.bottom;
	}

	/** Put the car at a place with no motion, or hide it (null, or a place not on screen). */
	private park(p: Place | null): void {
		this.place = p;
		this.heading = PARKED;
		const pt = p && this.pointOf(p);
		const { car } = this.parts;
		if (!pt) {
			car.classList.remove('placed');
			return;
		}
		car.style.transform = carTransform(pt, this.heading);
		car.classList.add('placed');
		// Parked in the scrolling middle, the car scrolls out of view with its row.
		this.clip(p.kind === 'page' ? 'all' : 'middle');
	}

	/** Ride along places; resolves false if a newer trip cut it short. */
	private async doRide(via: Place[], lead: Point | null, scale: number): Promise<boolean> {
		const last = via[via.length - 1];
		const inMiddle = via.filter((p) => p.kind !== 'page');
		const toPages = inMiddle.length > 0 && inMiddle.length < via.length;

		// Scroll before measuring. A ride between a page and a section crosses into
		// the middle at that section's station, so the station must be in view: every
		// other place on the ride is below it, in view or hidden under the pinned
		// rows below, never under the pages above. Prefer keeping the stop in view too.
		if (toPages) {
			const station = inMiddle.find((p) => p.kind === 'station') ?? inMiddle[0];
			const stop = inMiddle.find((p) => p.kind === 'item');
			if (stop && !this.visible(stop)) this.reveal(stop);
			if (!this.visible(station)) this.reveal(station, 'start');
		} else if (inMiddle.length) {
			this.reveal(last);
		}

		const pts = this.points(via);
		if (lead) pts.unshift(lead);
		if (pts.length < 2) {
			this.park(last);
			return true;
		}
		this.clip(inMiddle.length === 0 ? 'all' : toPages ? 'pages-and-middle' : 'middle');
		const anim = this.parts.car.animate(rideKeyframes(pts, this.heading, PARKED), {
			duration: rideMs(pts, scale),
			easing: EASE,
			fill: 'forwards',
		});
		this.ride = { anim, points: pts, via };
		try {
			await anim.finished;
		} catch {
			return false; // cancelled by a newer trip, which has taken over the car
		}
		this.ride = null;
		// A long loop can leave the stop below the window; bring it up with the car.
		if (last.kind !== 'page' && !this.visible(last)) this.reveal(last);
		this.park(last);
		anim.cancel();
		return true;
	}

	/**
	 * The accordion: commit the new open section, measure every sub-rail before
	 * and after, and animate the heights between. If the car's station moves
	 * because a section above it changed height, the car rides along with it.
	 */
	private async doSwap(open: SectionId | null): Promise<void> {
		const { root, car } = this.parts;
		const loops = [...root.querySelectorAll<HTMLElement>('[data-subrail]')];
		const before = loops.map((l) => l.getBoundingClientRect().height);
		const carBefore = this.place && this.pointOf(this.place);

		this.parts.swap(open);

		const after = loops.map((l) => l.getBoundingClientRect().height);
		const carAfter = this.place && this.pointOf(this.place);
		const timing = { duration: SWAP_MS, easing: EASE };
		const anims = loops.flatMap((loop, i) =>
			Math.abs(after[i] - before[i]) < 0.5
				? []
				: [
						loop.animate(
							[
								{ height: `${before[i]}px`, overflow: 'hidden', visibility: 'visible' },
								{ height: `${after[i]}px`, overflow: 'hidden', visibility: 'visible' },
							],
							timing,
						),
					],
		);
		if (carBefore && carAfter && Math.abs(carAfter.y - carBefore.y) > 0.5) {
			car.style.transform = carTransform(carAfter, this.heading);
			anims.push(
				car.animate([{ transform: carTransform(carBefore, this.heading) }, { transform: carTransform(carAfter, this.heading) }], timing),
			);
		}
		this.swapping = Promise.all(anims.map((a) => a.finished)).then(
			() => undefined,
			() => undefined,
		);
		await this.swapping;
		this.swapping = null;
		this.park(this.place);
	}
}
