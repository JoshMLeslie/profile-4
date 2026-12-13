/**
 * Every page the build prerenders, with the name each one goes by. The
 * sidebar's lists are the source, so a role added to the corpus gets a page
 * (and a sitemap entry) without a second list to keep in step.
 */
import { jobsSection, volunteeringSection } from '../career/sidebar.ts';
import CaseStudySections from '../data/sidebar/sidebar-data.json';

export const SITE_ORIGIN = 'https://www.joshmleslie.com';

export interface SiteRoute {
	path: string;
	/** Short name for the page title. */
	name: string;
	/** Where its prerender data lives under public/, for blog posts and case studies. */
	data?: { key: string; file: string };
}

function sectionRoutes(): SiteRoute[] {
	const seen = new Set<string>();
	const routes: SiteRoute[] = [];
	for (const child of [...jobsSection.children, ...volunteeringSection.children]) {
		const path = `/blog/${child.url}`;
		if (seen.has(path)) continue; // roles listed under both Jobs and Volunteering
		seen.add(path);
		routes.push({
			path,
			name: child.name,
			data: { key: `blog/${child.url}`, file: `blog/${child.url}.json` },
		});
	}
	for (const section of CaseStudySections) {
		for (const child of section.children) {
			routes.push({
				path: `/case-study/${child.url}`,
				name: child.name,
				data: {
					key: `case-study/${child.url}`,
					file: `case-study-assets/${child.url}/${child.url}.json`,
				},
			});
		}
	}
	return routes;
}

export const siteRoutes: SiteRoute[] = [
	{ path: '/', name: 'About' },
	{ path: '/resume', name: 'Résumé' },
	{ path: '/calendar', name: 'Calendar' },
	{ path: '/games', name: 'Games' },
	...sectionRoutes(),
];

export function routeFor(pathname: string): SiteRoute | undefined {
	const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	return siteRoutes.find((r) => r.path === path);
}
