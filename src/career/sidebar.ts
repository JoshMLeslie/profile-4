/**
 * The sidebar's Jobs and Volunteering lists, derived from the career corpus
 * instead of kept as a second copy in sidebar-data.json. Which section a role
 * lands in, its dates, and its order all come from the corpus; this file only
 * holds presentation: short display names and the blog slugs pages live at.
 */
import { corpus, type Experience } from './corpus.ts';

interface SidebarEntry {
	url: string;
	name: string;
	dateText: string;
}

export interface SidebarSection {
	sectionTitle: string;
	urlBase?: string;
	initCollapsed?: boolean;
	children: SidebarEntry[];
}

/** Sidebar labels where the corpus org name is too long for the column. */
const SHORT_NAME: Record<string, string> = {
	quinky: 'Shop Quinky',
	munode: 'muNode',
	dynepic: 'Dynepic',
	'ny-fed': 'Fed. Reserve',
	osms: 'OSMS',
	pcw: 'PCW',
	pwl: 'Punks With Lunch',
};

/** Blog page slugs that predate the corpus ids. */
const SLUG: Record<string, string> = {
	'ace-makerspace': 'amt',
};

function months(value: string): number {
	const [year, month] = value.split('-').map(Number);
	return year * 12 + (month || 1) - 1;
}

/** The site's "YYYY.MM + months" label; "+ ??" while the role is current. */
function dateText(e: Experience): string {
	const start = e.start.replace('-', '.');
	return `${start} + ${e.end ? String(months(e.end) - months(e.start)).padStart(2, '0') : '??'}`;
}

function entries(category: Experience['category']): SidebarEntry[] {
	return corpus.experience
		// Paid roles that began as volunteering show in both lists.
		.filter((e) => e.category === category || (category === 'volunteer' && e.volunteerFirst))
		// Newest start first; corpus order follows end dates, which put a
		// long-running side venture between two later jobs.
		.sort((a, b) => months(b.start) - months(a.start))
		.map((e) => ({
			url: SLUG[e.id] ?? e.id,
			name: SHORT_NAME[e.id] ?? e.org,
			dateText: dateText(e),
		}));
}

export const jobsSection: SidebarSection = {
	sectionTitle: 'Jobs',
	urlBase: 'blog',
	initCollapsed: false,
	children: entries('professional'),
};

export const volunteeringSection: SidebarSection = {
	sectionTitle: 'Volunteering',
	urlBase: 'blog',
	initCollapsed: true,
	children: entries('volunteer'),
};

const links = corpus.profile.links ?? {};

export const contact = {
	phone: corpus.profile.phone,
	email: links.email,
};
