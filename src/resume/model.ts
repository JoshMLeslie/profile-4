/**
 * Turns the career corpus (src/data/career.json, synced from the MCP server)
 * into what the résumé prints. No content lives here: the corpus decides what
 * appears by giving a highlight or project a `resume` line, and this file only
 * orders, groups, and formats.
 */

import { telHref, type Corpus, type Experience } from '../career/corpus.ts';

export interface ResumeEntry {
	id: string;
	heading: string;
	subheading?: string;
	dates: string;
	location?: string;
	lines: string[];
	url?: string;
}

export interface ResumeModel {
	name: string;
	headline?: string;
	location?: string;
	summary?: string;
	contact: { label: string; href?: string }[];
	experience: ResumeEntry[];
	volunteer: ResumeEntry[];
	projects: ResumeEntry[];
	skills: { label: string; names: string[] }[];
	education: ResumeEntry[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-09" → "Sep 2025"; a bare year passes through. */
export function month(value: string): string {
	const [year, mm] = value.split('-');
	const index = Number(mm) - 1;
	return mm && MONTHS[index] ? `${MONTHS[index]} ${year}` : year;
}

export function span(start: string, end: string | null): string {
	const from = month(start);
	const to = end ? month(end) : 'present';
	return from === to ? from : `${from} – ${to}`;
}

/** Skills below working level are real but don't belong on a résumé. */
const LISTED_LEVELS = new Set(['expert', 'advanced', 'working']);

const SKILL_GROUPS: { label: string; categories: string[] }[] = [
	{ label: 'Languages', categories: ['language'] },
	{ label: 'Frameworks', categories: ['framework', 'styling'] },
	{ label: 'Infrastructure', categories: ['infrastructure'] },
	{ label: 'Tools', categories: ['tooling'] },
	{ label: 'Practice', categories: ['practice'] },
];

const LEVEL_ORDER = ['expert', 'advanced', 'working'];

function roles(corpus: Corpus, category: Experience['category']): ResumeEntry[] {
	return corpus.experience
		.filter((e) => e.category === category)
		// Reverse-chronological: current roles first, then by end, then by start.
		.sort((a, b) => (b.end ?? '9999').localeCompare(a.end ?? '9999') || b.start.localeCompare(a.start))
		.map((e) => ({
			id: e.id,
			heading: e.title,
			subheading: e.org,
			dates: span(e.start, e.end),
			location: e.location ?? undefined,
			lines: e.highlights.flatMap((h) => (h.resume ? [h.resume] : [])),
		}))
		.filter((entry) => entry.lines.length > 0);
}

function stripScheme(url: string): string {
	return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

export function buildResume(corpus: Corpus): ResumeModel {
	const { profile } = corpus;
	const links = profile.links ?? {};
	const contact: ResumeModel['contact'] = [];
	if (links.email) contact.push({ label: links.email, href: `mailto:${links.email}` });
	if (profile.phone) contact.push({ label: profile.phone, href: telHref(profile.phone) });
	for (const key of ['site', 'github', 'linkedin'] as const) {
		if (links[key]) contact.push({ label: stripScheme(links[key]), href: links[key] });
	}

	const skills = SKILL_GROUPS.map(({ label, categories }) => ({
		label,
		names: corpus.skills
			.filter((s) => categories.includes(s.category) && LISTED_LEVELS.has(s.level))
			.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level))
			.map((s) => s.name),
	})).filter((group) => group.names.length > 0);

	return {
		name: profile.name,
		headline: profile.headline,
		location: profile.location,
		summary: profile.summary,
		contact,
		experience: roles(corpus, 'professional'),
		volunteer: roles(corpus, 'volunteer'),
		projects: corpus.projects
			.filter((p) => p.resume)
			.map((p) => ({
				id: p.id,
				heading: p.name,
				dates: span(p.start, p.end),
				lines: [p.resume as string],
				url: p.url ?? undefined,
			})),
		skills,
		education: (profile.education ?? []).map((ed) => ({
			id: ed.credential,
			heading: ed.credential,
			subheading: ed.institution,
			dates: month(ed.end),
			lines: [],
		})),
	};
}
