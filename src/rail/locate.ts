/**
 * Which stop the URL names. The car parks there and that row carries
 * aria-current. Runs during render, so the prerendered HTML and the first
 * client render agree.
 */
import { allStops, shelves, type SectionId, type Stop } from './model.ts';

export interface LocateHints {
	/** The section open right now, if any. */
	open?: SectionId | null;
	/** The section whose row was clicked, passed as router state. */
	from?: SectionId | null;
}

/** "/blog/adp/" and "/blog/adp" are one page; a shelf's own query (?play= on /games) is part of its item's stop. */
export function stopHref(pathname: string, search = ''): string {
	const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	const shelf = Object.values(shelves).find((s) => s.path === path);
	const slug = shelf && new URLSearchParams(search).get(shelf.param);
	return shelf && slug ? `${path}?${shelf.param}=${encodeURIComponent(slug)}` : path;
}

/**
 * The stop for a URL, or null for a page the rail doesn't list.
 *
 * Ace Makerspace and OSMS are listed under both Jobs and Volunteering with one
 * URL. The tie goes to the open section, then the section the click came from,
 * then the first listing. A first render has no open section and no click, so
 * it always takes the first listing.
 */
export function locate(pathname: string, search = '', hints: LocateHints = {}): Stop | null {
	const href = stopHref(pathname, search);
	const matches = allStops().filter((s) => s.href === href);
	if (matches.length <= 1) return matches[0] ?? null;
	return (
		matches.find((s) => s.sectionId && s.sectionId === hints.open) ??
		matches.find((s) => s.sectionId && s.sectionId === hints.from) ??
		matches[0]
	);
}

/** The section open when a page first loads: the stop's own, or Jobs on the home page. */
export function initialOpen(stop: Stop | null): SectionId | null {
	if (stop?.sectionId) return stop.sectionId;
	return stop?.id === 'page:about' ? 'jobs' : null;
}
