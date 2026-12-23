/**
 * Every page the build prerenders, with the name each one goes by. The rail
 * is the source: every stop on it is a page, so a role added to the corpus
 * gets a page (and a sitemap entry) without a second list to keep in step.
 */
import { pageData } from '../initial-data.ts';
import { rail } from '../rail/model.ts';

export const SITE_ORIGIN = 'https://www.joshmleslie.com';

export interface SiteRoute {
	path: string;
	/** Short name for the page title. */
	name: string;
	/** Where its prerender data lives under public/, for blog posts and case studies. */
	data?: { key: string; file: string };
}

function dataFor(path: string): SiteRoute['data'] {
	const match = path.match(/^\/(blog|case-study)\/([^/]+)$/);
	if (!match) return undefined;
	const { key, url } = pageData(match[1] as 'blog' | 'case-study', match[2]);
	return { key, file: url.slice(1) };
}

function buildRoutes(): SiteRoute[] {
	const routes = new Map<string, SiteRoute>();
	for (const stop of [...rail.pages, ...rail.sections.flatMap((s) => s.stops)]) {
		// Shelf stops are /games or /apps plus a query; Pages serves each shelf from one file.
		const path = stop.href.split('?')[0];
		// Roles listed under both Jobs and Volunteering are one page.
		if (!routes.has(path)) routes.set(path, { path, name: stop.label, data: dataFor(path) });
	}
	return [...routes.values()];
}

export const siteRoutes: SiteRoute[] = buildRoutes();

export function routeFor(pathname: string): SiteRoute | undefined {
	const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	return siteRoutes.find((r) => r.path === path);
}
