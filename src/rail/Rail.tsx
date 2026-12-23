import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigationType } from 'react-router';
import { initialOpen, locate } from './locate.ts';
import { isNew, rail, type ExternalItem, type Section, type SectionId, type Stop } from './model.ts';
import { planTrip, restingPlace } from './plan.ts';
import './rail.scss';
import { placeKey, Train } from './train.ts';
import { useHydrated } from '../use/use-hydrated.ts';

/** Startup navigations (the 404 page's bounce back to the real URL) don't animate. */
const STARTUP_MS = 1500;

interface RailState {
	railSection?: SectionId;
}

const Dot: React.FC<{ kind: 'ring' | 'station-ring' | 'dot' }> = ({ kind }) => (
	<span className={`rail-${kind}`} data-rail-dot aria-hidden="true" />
);

const StopRow: React.FC<{ stop: Stop; current: boolean }> = ({ stop, current }) => (
	<li>
		<Link
			className={stop.sectionId ? 'rail-row rail-item' : 'rail-row rail-page'}
			to={stop.href}
			state={stop.sectionId ? ({ railSection: stop.sectionId } satisfies RailState) : undefined}
			aria-current={current ? 'page' : undefined}
			data-rail-place={placeKey(
				stop.sectionId ? { kind: 'item', section: stop.sectionId, stopId: stop.id } : { kind: 'page', stopId: stop.id },
			)}
		>
			<Dot kind={stop.sectionId ? 'dot' : 'ring'} />
			<span className="rail-label">{stop.label}</span>
			{stop.date && <span className="rail-date">{stop.date}</span>}
		</Link>
	</li>
);

const ExternalRow: React.FC<{ item: ExternalItem; newTab?: boolean }> = ({ item, newTab = true }) => (
	<li>
		<a
			className="rail-row rail-item"
			href={item.href}
			{...(newTab && { target: '_blank', rel: 'noopener' })}
		>
			<Dot kind="dot" />
			<span className="rail-label">{item.label}</span>
			{newTab && (
				<span className="rail-ext">
					<span aria-hidden="true">↗</span>
					<span className="visually-hidden"> (opens in a new tab)</span>
				</span>
			)}
		</a>
	</li>
);

const SectionBlock: React.FC<{
	section: Section;
	open: boolean;
	current: string | null;
	onToggle: (id: SectionId) => void;
}> = ({ section, open, current, onToggle }) => {
	// "New" depends on today, so it waits for the browser: the prerendered HTML
	// can't know the day it's read, and rendering it there would go stale
	// until the next deploy.
	const isFresh = useHydrated() && isNew(section.newest, Date.now());
	return (
		<section className={open ? 'rail-section open' : 'rail-section'}>
			<button
				type="button"
				className="rail-row rail-station"
				aria-expanded={open}
				aria-controls={`rail-${section.id}`}
				data-rail-place={placeKey({ kind: 'station', section: section.id })}
				onClick={() => onToggle(section.id)}
			>
				<Dot kind="station-ring" />
				<span className="rail-label">
					{section.label}
					<span className="rail-count">· {section.count}</span>
					{isFresh && <span className="rail-tag">New</span>}
				</span>
				<span className="rail-toggle" aria-hidden="true">
					<svg viewBox="0 0 10 10">
						<path d={open ? 'M1 5h8' : 'M1 5h8M5 1v8'} />
					</svg>
				</span>
			</button>
			{/* Closed sub-rails stay in the HTML, so crawlers see every link, but out of
			    the tab order and the accessibility tree. */}
			<div id={`rail-${section.id}`} className="rail-loop" data-subrail={section.id} inert={!open}>
				<svg className="rail-jog rail-jog-in" viewBox="0 0 24 24" aria-hidden="true">
					<path d="M0 0L24 24" />
				</svg>
				<ul>
					{section.stops.map((stop) => (
						<StopRow key={stop.id} stop={stop} current={stop.id === current} />
					))}
					{section.externals.map((item) => (
						<ExternalRow key={item.id} item={item} />
					))}
				</ul>
				<svg className="rail-jog rail-jog-out" viewBox="0 0 24 24" aria-hidden="true">
					<path d="M24 0L0 24" />
				</svg>
			</div>
		</section>
	);
};

/**
 * The site's navigation: a subway line. Pages are pinned stations at the top,
 * sections are stations with collapsible sub-rails in the middle (one open at
 * a time), Contact and the MCP stop are pinned at the bottom. A silver car marks
 * the current page and rides the line when it changes.
 *
 * The URL is the source of truth for where the car is. Which section is open is
 * client state, changed only by the Train at the swap step of a trip, so the car
 * and the accordion never move at once.
 */
interface RailProps {
	/** Called when a navigation's trip has finished (not for section toggles). */
	onArrive?: () => void;
}

const Rail: React.FC<RailProps> = ({ onArrive }) => {
	const location = useLocation();
	const navigationType = useNavigationType();
	const from = (location.state as RailState | null)?.railSection ?? null;

	// Located once per navigation, with the open section and the clicked section
	// as tie-breakers for stops listed twice. The first render has neither, and
	// ignores the query the prerender couldn't see, so the prerendered HTML and
	// the first client render agree.
	const search = useHydrated() ? location.search : '';
	const [nav, setNav] = useState(() => ({ key: location.key, search, stop: locate(location.pathname, search) }));
	const [open, setOpen] = useState<SectionId | null>(() => initialOpen(nav.stop));
	let stop = nav.stop;
	if (nav.key !== location.key || nav.search !== search) {
		stop = locate(location.pathname, search, { open, from });
		setNav({ key: location.key, search, stop });
	}

	const rootRef = useRef<HTMLElement>(null);
	const layerRef = useRef<HTMLDivElement>(null);
	const carRef = useRef<HTMLSpanElement>(null);
	const middleRef = useRef<HTMLDivElement>(null);
	const train = useRef<Train | null>(null);
	const openRef = useRef(open);
	const stopRef = useRef(stop);
	stopRef.current = stop;
	const mountedAt = useRef(0);
	const onArriveRef = useRef(onArrive);
	onArriveRef.current = onArrive;

	// Build the train and park the car where the page loaded.
	useEffect(() => {
		const root = rootRef.current!;
		const middle = middleRef.current!;
		const t = new Train({
			root,
			layer: layerRef.current!,
			car: carRef.current!,
			middle,
			swap: (next) => {
				openRef.current = next;
				flushSync(() => setOpen(next));
			},
		});
		train.current = t;
		mountedAt.current = performance.now();
		queueMicrotask(() => void t.go(() => [{ type: 'jump', to: restingPlace(stopRef.current, openRef.current) }], { instant: true }));

		const repark = () => t.repark();
		const resize = new ResizeObserver(repark);
		resize.observe(root);
		middle.addEventListener('scroll', repark, { passive: true });
		void document.fonts?.ready.then(repark);
		return () => {
			resize.disconnect();
			middle.removeEventListener('scroll', repark);
			train.current = null;
		};
	}, []);

	// Every navigation after the first is a trip. Trips start in a microtask:
	// the swap commits with flushSync, which can't run inside React's effects.
	const lastNav = useRef(nav);
	useEffect(() => {
		if (nav === lastNav.current) return;
		const correction = nav.key === lastNav.current.key; // same page, query now readable
		lastNav.current = nav;
		const target = nav.stop;
		// Corrections and the 404 page's bounce to the real URL land like a fresh load.
		const startup =
			correction || (navigationType === 'REPLACE' && performance.now() - mountedAt.current < STARTUP_MS);
		// Pages close the open section (Josh, 2026-12-13); a stop opens its own.
		const nextOpen = startup ? initialOpen(target) : (target?.sectionId ?? null);
		queueMicrotask(() => {
			const trip = train.current?.go((car) => planTrip({ car, target, open: openRef.current, nextOpen }), {
				instant: startup,
			});
			if (!startup) void trip?.then((arrived) => arrived && onArriveRef.current?.());
		});
	}, [nav, navigationType]);

	const toggle = (id: SectionId) => {
		const nextOpen = openRef.current === id ? null : id;
		void train.current?.go((car) => planTrip({ car, target: stopRef.current, open: openRef.current, nextOpen }));
	};

	const current = stop?.id ?? null;
	return (
		<nav className="rail" aria-label="Site" ref={rootRef}>
			<span className="rail-trunk" aria-hidden="true" />
			<ul className="rail-pages">
				{rail.pages.map((page) => (
					<StopRow key={page.id} stop={page} current={page.id === current} />
				))}
			</ul>
			<div className="rail-middle" ref={middleRef}>
				{rail.sections.map((section) => (
					<SectionBlock key={section.id} section={section} open={open === section.id} current={current} onToggle={toggle} />
				))}
			</div>
			<div className="rail-bottom">
				<div className="rail-section open rail-contact">
					<div className="rail-row rail-station rail-static">
						<Dot kind="station-ring" />
						<span className="rail-label">Contact</span>
					</div>
					<div className="rail-loop">
						<svg className="rail-jog rail-jog-in" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M0 0L24 24" />
						</svg>
						<ul>
							{rail.contact.map((item) => (
								<ExternalRow key={item.id} item={item} newTab={false} />
							))}
						</ul>
						<svg className="rail-jog rail-jog-out" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M24 0L0 24" />
						</svg>
					</div>
				</div>
				{/* A plain anchor: /mcp is a Cloudflare Worker, outside the app. */}
				<a className="rail-row rail-mcp" href={rail.mcp.href}>
					<Dot kind="ring" />
					<span className="rail-mcp-text">
						<span className="rail-mcp-q">Are you an AI agent?</span>
						<span className="rail-mcp-how">
							Query my career history <span className="nowrap">directly&nbsp;→</span>
						</span>
						<span className="rail-mcp-url">{rail.mcp.label}</span>
					</span>
				</a>
			</div>
			<div className="rail-car-layer" ref={layerRef} aria-hidden="true">
				<span className="rail-car" ref={carRef} />
			</div>
		</nav>
	);
};

export default Rail;
