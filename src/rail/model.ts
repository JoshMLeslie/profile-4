/**
 * The rail's contents as one typed model: pinned page stations at the top,
 * collapsible sections in the middle, Contact and the MCP stop at the bottom.
 *
 * Built from the same sources the old sidebar read: the career corpus (Jobs,
 * Volunteering), the case-study list, the external links, and the games list.
 * Nothing here is a second copy of a career fact.
 */
import { telHref } from '../career/corpus.ts';
import { contact, jobsSection, volunteeringSection } from '../career/sidebar.ts';
import GamesData from '../data/games.json';
import CaseStudySections from '../data/sidebar/sidebar-data.json';
import ExternalLinkData from '../data/sidebar/sidebar-external-links.json';

/** A row the car can park at: a page inside this site. */
export interface Stop {
	/** Unique across the rail, e.g. "page:about" or "item:jobs:adp". */
	id: string;
	label: string;
	/** Router path, with the query for game stops ("/games?play=gravediner"). */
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

export type SectionId = 'games' | 'cases' | 'jobs' | 'vol' | 'links';

/** Top to bottom down the rail. The trip planner reads it to tell north from south. */
export const SECTION_ORDER: readonly SectionId[] = ['games', 'cases', 'jobs', 'vol', 'links'];

export interface Section {
	id: SectionId;
	label: string;
	/** Small badge beside the label, e.g. "New". */
	tag?: string;
	/** How many things the section holds; the Games "All" stop isn't one. */
	count: number;
	stops: Stop[];
	externals: ExternalItem[];
}

export interface Game {
	slug: string;
	title: string;
	/** Where the game itself is served (a separate Worker, outside the app). */
	url: string;
	hook: string;
	art: { square: string; wide: string };
}

export interface Rail {
	pages: Stop[];
	sections: Section[];
	contact: ExternalItem[];
	mcp: { href: string; label: string };
}

export const games = GamesData as Game[];

export const gameHref = (slug: string) => `/games?play=${encodeURIComponent(slug)}`;

function itemStops(sectionId: SectionId, base: string, children: { url: string; name: string; dateText?: string }[]): Stop[] {
	return children.map((child) => ({
		id: `item:${sectionId}:${child.url}`,
		label: child.name,
		href: `/${base}/${child.url}`,
		date: child.dateText || undefined,
		sectionId,
	}));
}

export function buildRail(): Rail {
	const caseChildren = CaseStudySections.flatMap((s) => s.children);
	const sections: Section[] = [
		{
			id: 'games',
			label: 'Games',
			tag: 'New',
			count: games.length,
			stops: [
				{ id: 'item:games:all', label: 'All games', href: '/games', sectionId: 'games' },
				...games.map((g) => ({
					id: `item:games:${g.slug}`,
					label: g.title,
					href: gameHref(g.slug),
					sectionId: 'games' as const,
				})),
			],
			externals: [],
		},
		{
			id: 'cases',
			label: 'Case Studies',
			count: caseChildren.length,
			stops: itemStops('cases', 'case-study', caseChildren),
			externals: [],
		},
		{
			id: 'jobs',
			label: 'Jobs',
			count: jobsSection.children.length,
			stops: itemStops('jobs', 'blog', jobsSection.children),
			externals: [],
		},
		{
			id: 'vol',
			label: 'Volunteering',
			count: volunteeringSection.children.length,
			stops: itemStops('vol', 'blog', volunteeringSection.children),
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
export function allStops(r: Rail = rail): Stop[] {
	return [...r.pages, ...r.sections.flatMap((s) => s.stops)];
}
