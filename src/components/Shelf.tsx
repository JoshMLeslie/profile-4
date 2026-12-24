import React, { useEffect, useState } from 'react';
import { Link, useNavigationType, useSearchParams } from 'react-router';
import { byCompletion, shelfHref, shelves, STATUS_LABEL, STATUSES, type Shelf, type ShelfId, type ShelfItem, type Status } from '../rail/model.ts';
import { useHydrated } from '../use/use-hydrated.ts';
import './shelf.scss';

/** How long the loading screen shows before the item's tab opens. Browsers only
 * allow a page to open a tab shortly after a click, so this stays well under 1s. */
const LAUNCH_DELAY_MS = 600;

type Launch = 'loading' | 'opened' | 'blocked' | 'ready';

/** The item's square art. Items without art show none; their title is already on the page. */
const Art: React.FC<{ item: ShelfItem; className: string; alt: string; lazy?: boolean }> = ({ item, className, alt, lazy }) =>
	item.art?.square ? (
		<img className={className} src={item.art.square} alt={alt} width={1200} height={1200} loading={lazy ? 'lazy' : undefined} />
	) : null;

/** How finished an item is: one segment per step from Idea to Stable, filled up to its own, with the step named. */
const StatusBar: React.FC<{ status: Status }> = ({ status }) => {
	const step = STATUSES.indexOf(status);
	return (
		<span className="shelf-status">
			<span className="shelf-status-bar" aria-hidden="true">
				{STATUSES.map((s, n) => (
					<span key={s} className={n <= step ? 'on' : undefined} />
				))}
			</span>
			<span className="shelf-status-label">
				<span className="visually-hidden">Status: </span>
				{STATUS_LABEL[status]}
			</span>
		</span>
	);
};

/**
 * An item's stop on the rail: its art and "Now loading…", then the item opens
 * in a new tab. The link below the art is always there; it's the way in when
 * the browser blocks the tab, and the only way in on a direct load or a
 * reload, which have no click behind them.
 */
const Launcher: React.FC<{ shelf: Shelf; item: ShelfItem }> = ({ shelf, item }) => {
	const navigationType = useNavigationType();
	// A click inside the site is a PUSH; a direct load or reload is a POP.
	const [launch, setLaunch] = useState<Launch>(navigationType === 'PUSH' ? 'loading' : 'ready');

	useEffect(() => {
		if (launch !== 'loading') return;
		const timer = setTimeout(() => {
			const tab = window.open(item.url, '_blank');
			if (tab) tab.opener = null;
			setLaunch(tab ? 'opened' : 'blocked');
		}, LAUNCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [launch, item.url]);

	const status: Record<Launch, string> = {
		loading: 'Now loading…',
		opened: 'Opened in a new tab.',
		blocked: 'Your browser blocked the new tab.',
		ready: `${item.title} opens in a new tab.`,
	};

	return (
		<div className="shelf-launch" data-shelf={shelf.id}>
			<Art item={item} className="shelf-launch-art" alt={`${item.title} title art`} />
			<p className="shelf-launch-status" role="status">
				{status[launch]}
			</p>
			<a className="shelf-go" href={item.url} target="_blank" rel="noopener">
				{shelf.verb} {item.title} →
			</a>
			<Link className="page-button" to={shelf.path}>
				{shelf.indexLabel}
			</Link>
		</div>
	);
};

/** The page's card orders. The shelf's own order is already A to Z. */
const SORTS = {
	az: { label: 'A–Z', order: (items: ShelfItem[]) => items },
	status: { label: 'Completion', order: byCompletion },
};
type SortKey = keyof typeof SORTS;

/** /games and /apps: a grid of cards, or one item's launch screen when the query names it. */
const ShelfPage: React.FC<{ id: ShelfId }> = ({ id }) => {
	const shelf = shelves[id];
	const [params] = useSearchParams();
	// The prerendered page can't see the query (see useHydrated).
	const slug = useHydrated() ? params.get(shelf.param) : null;
	const item = slug ? shelf.items.find((i) => i.slug === slug) : undefined;
	const [sort, setSort] = useState<SortKey>('az');
	if (item) return <Launcher key={item.slug} shelf={shelf} item={item} />;

	return (
		<div className="shelf" data-shelf={shelf.id}>
			<div className="shelf-head">
				<h1>{shelf.heading ?? shelf.label}</h1>
				<label className="shelf-sort">
					<span>Sort</span>
					<select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
						{(Object.keys(SORTS) as SortKey[]).map((key) => (
							<option key={key} value={key}>
								{SORTS[key].label}
							</option>
						))}
					</select>
				</label>
			</div>
			<ul className="shelf-grid">
				{SORTS[sort].order(shelf.items).map((i) => (
					<li key={i.slug} className="shelf-card">
						<Link to={shelfHref(shelf, i.slug)} state={{ railSection: shelf.id }}>
							<Art item={i} className="shelf-card-art" alt="" lazy />
							<span className="shelf-card-text">
								<span className="shelf-card-title">{i.title}</span>
								<span className="shelf-card-hook">{i.hook}</span>
								<span className="shelf-card-foot">
									<span className="shelf-go">{shelf.verb}</span>
									{i.status && <StatusBar status={i.status} />}
								</span>
							</span>
						</Link>
					</li>
				))}
				<li className="shelf-slot" aria-hidden="true">
					More to come
				</li>
			</ul>
		</div>
	);
};

export default ShelfPage;
