/**
 * The rail's contents as one typed model: pinned page stations at the top,
 * collapsible sections in the middle, Contact and the MCP stop at the bottom.
 *
 * Built from the same sources the old sidebar read: the career corpus (Jobs,
 * Volunteering), the case-study list, the external links, and the games,
 * apps, and muNode lists. Nothing here is a second copy of a career fact.
 */
import { telHref } from '../career/corpus.ts';
import { contact, jobs, volunteering } from '../career/sidebar.ts';
import AppsData from '../data/apps.json';
import GamesData from '../data/games.json';
import MunodeData from '../data/munode-apps.json';
import CaseStudies from '../data/sidebar/sidebar-data.json';
import ExternalLinkData from '../data/sidebar/sidebar-external-links.json';

/** A row the car can park at: a page inside this site. */
export interface Stop {
	/** Unique across the rail, e.g. "page:about" or "item:jobs:adp". */
	id: string;
	label: string;
	/** Router path, with the query for shelf stops ("/games?play=gravediner"). */
	href: string;
	date?: string;
	sectionId?: SectionId;
}

/** A row that leaves the site (new tab or full page load); the car never parks there. */
export interface ExternalItem {
	id: string;
	label: string;
	href: string;
}

export type ShelfId = 'games' | 'apps' | 'munode';
export type SectionId = ShelfId | 'cases' | 'jobs' | 'vol' | 'links';

/** Top to bottom down the rail. The trip planner reads it to tell north from south. */
export const SECTION_ORDER: readonly SectionId[] = ['games', 'apps', 'munode', 'cases', 'jobs', 'vol', 'links'];

export interface Section {
	id: SectionId;
	label: string;
	/** When its newest item was added (YYYY-MM-DD), for the "New" badge. Shelves only. */
	newest?: string;
	/** How many things the section holds; a shelf's "All" stop isn't one. */
	count: number;
	stops: Stop[];
	externals: ExternalItem[];
}

/** One game or app: a card on its shelf's page, and a stop on the rail. */
export interface ShelfItem {
	slug: string;
	title: string;
	/** Where it's served (a separate Worker, outside this app). */
	url: string;
	hook: string;
	/** The day it went live on the site (YYYY-MM-DD). Its section reads "New" for NEW_FOR_DAYS after. */
	added: string;
	/** How finished it is. Cards without one show no status bar. */
	status?: Status;
	/** Square for the card and launch screen, wide for link previews. Without art the card is text only. */
	art?: { square?: string; wide?: string };
}

/** How finished a game or app is, least to most; each card's status bar fills to its step. */
export const STATUSES = ['idea', 'wip', 'alpha', 'beta', 'stable'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { idea: 'Idea', wip: 'WIP', alpha: 'Alpha', beta: 'Beta', stable: 'Stable' };

/** How long a newly added game or app marks its section "New". */
export const NEW_FOR_DAYS = 30;

/** Whether something added on `added` (YYYY-MM-DD) still counts as new at `now` (ms). */
export function isNew(added: string | undefined, now: number): boolean {
	if (!added) return false;
	const age = now - Date.parse(`${added}T00:00:00Z`);
	return age >= 0 && age < NEW_FOR_DAYS * 86_400_000;
}

/**
 * A page of things that open in their own tab, like /games. Each item's stop
 * is the shelf page plus a query (/games?play=gravediner), which shows a
 * loading screen and then opens the item.
 */
export interface Shelf {
	id: ShelfId;
	/** The rail section: "Games". */
	label: string;
	/** The page's heading and title, when the section name alone would clash with another page's. */
	heading?: string;
	/** The shelf page's own stop, and the way back from a launch screen: "All games". */
	indexLabel: string;
	/** The shelf page; its items are served under it (/games/gravediner/). */
	path: string;
	/** The query that names an item. */
	param: string;
	/** The button on a card: "Play", "Open". */
	verb: string;
	items: ShelfItem[];
}

const titleOrder = (a: ShelfItem, b: ShelfItem) => a.title.localeCompare(b.title, 'en', { numeric: true, sensitivity: 'base' });

/** A to Z, ignoring case, with numbers in number order ("App 2" before "App 10"). */
export function byTitle(items: ShelfItem[]): ShelfItem[] {
	return [...items].sort(titleOrder);
}

/** Most finished first (Stable down to Idea), A to Z within a step; items without a status last. */
export function byCompletion(items: ShelfItem[]): ShelfItem[] {
	const rank = (i: ShelfItem) => (i.status ? STATUSES.indexOf(i.status) : -1);
	return [...items].sort((a, b) => rank(b) - rank(a) || titleOrder(a, b));
}

// Every shelf runs A to Z by title, on the rail and as its page's default order.
export const shelves: Record<ShelfId, Shelf> = {
	games: { id: 'games', label: 'Games', indexLabel: 'All games', path: '/games', param: 'play', verb: 'Play', items: byTitle(GamesData as ShelfItem[]) },
	apps: { id: 'apps', label: 'Apps', indexLabel: 'All apps', path: '/apps', param: 'open', verb: 'Open', items: byTitle(AppsData as ShelfItem[]) },
	munode: {
		id: 'munode',
		label: 'muNode',
		// /blog/munode, the muNode job, is already titled "muNode".
		heading: 'muNode apps',
		indexLabel: 'All muNode apps',
		path: '/munode/apps',
		param: 'open',
		verb: 'Open',
		items: byTitle(MunodeData as ShelfItem[]),
	},
};

export const shelfHref = (shelf: Shelf, slug: string) => `${shelf.path}?${shelf.param}=${encodeURIComponent(slug)}`;

export interface Rail {
	pages: Stop[];
	sections: Section[];
	contact: ExternalItem[];
	mcp: { href: string; label: string };
}

/** A shelf's section: its index stop, then one stop per item. Empty shelves stay off the rail. */
function shelfSection(shelf: Shelf): Section[] {
	if (shelf.items.length === 0) return [];
	return [
		{
			id: shelf.id,
			label: shelf.label,
			newest: shelf.items.map((i) => i.added).sort().at(-1),
			count: shelf.items.length,
			stops: [
				{ id: `item:${shelf.id}:all`, label: shelf.indexLabel, href: shelf.path, sectionId: shelf.id },
				...shelf.items.map((item) => ({
					id: `item:${shelf.id}:${item.slug}`,
					label: item.title,
					href: shelfHref(shelf, item.slug),
					sectionId: shelf.id,
				})),
			],
			externals: [],
		},
	];
}

function itemStops(sectionId: SectionId, base: string, children: { url: string; name: string; dateText?: string }[]): Stop[] {
	return children.map((child) => ({
		id: `item:${sectionId}:${child.url}`,
		label: child.name,
		href: `/${base}/${child.url}`,
		date: child.dateText || undefined,
		sectionId,
	}));
}

function buildRail(): Rail {
	const sections: Section[] = [
		...shelfSection(shelves.games),
		...shelfSection(shelves.apps),
		...shelfSection(shelves.munode),
		{
			id: 'cases',
			label: 'Case Studies',
			count: CaseStudies.length,
			stops: itemStops('cases', 'case-study', CaseStudies),
			externals: [],
		},
		{
			id: 'jobs',
			label: 'Jobs',
			count: jobs.length,
			stops: itemStops('jobs', 'blog', jobs),
			externals: [],
		},
		{
			id: 'vol',
			label: 'Volunteering',
			count: volunteering.length,
			stops: itemStops('vol', 'blog', volunteering),
			externals: [],
		},
		{
			id: 'links',
			label: 'External Links',
			count: ExternalLinkData.length,
			stops: [],
			externals: ExternalLinkData.map((l) => ({
				id: `link:${l.name.toLowerCase()}`,
				label: l.name,
				href: l.link,
			})),
		},
	];

	return {
		pages: [
			{ id: 'page:about', label: 'About', href: '/' },
			{ id: 'page:resume', label: 'Résumé', href: '/resume' },
			{ id: 'page:calendar', label: 'Calendar', href: '/calendar' },
		],
		sections,
		contact: [
			...(contact.phone ? [{ id: 'contact:phone', label: contact.phone, href: telHref(contact.phone) }] : []),
			...(contact.email ? [{ id: 'contact:email', label: contact.email, href: `mailto:${contact.email}` }] : []),
		],
		// Plain anchor: /mcp is a Cloudflare Worker, outside the app.
		mcp: { href: '/mcp', label: 'joshmleslie.com/mcp' },
	};
}

export const rail = buildRail();

/** Every stop on the rail, pages first. */
export function allStops(): Stop[] {
	return [...rail.pages, ...rail.sections.flatMap((s) => s.stops)];
}
