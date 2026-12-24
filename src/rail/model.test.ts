import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { siteRoutes } from '../seo/site-routes.ts';
import { allStops, byCompletion, byTitle, isNew, NEW_FOR_DAYS, rail, SECTION_ORDER, shelfHref, shelves, STATUSES, type Status } from './model.ts';

const shelfList = Object.values(shelves);
const shelfIds = new Set<string>(Object.keys(shelves));

describe('rail model', () => {
	it('lists the sections in the agreed order, leaving out empty shelves', () => {
		const expected = SECTION_ORDER.filter((id) => !shelfIds.has(id) || shelves[id as keyof typeof shelves].items.length > 0);
		assert.deepEqual(
			rail.sections.map((s) => s.id),
			expected,
		);
		assert.deepEqual(
			rail.sections.filter((s) => !shelfIds.has(s.id)).map((s) => s.label),
			['Case Studies', 'Jobs', 'Volunteering', 'External Links'],
		);
	});

	it('pins About, Résumé, and Calendar as page stations', () => {
		assert.deepEqual(
			rail.pages.map((p) => [p.label, p.href]),
			[
				['About', '/'],
				['Résumé', '/resume'],
				['Calendar', '/calendar'],
			],
		);
	});

	it('starts each shelf with its index, then one stop per item', () => {
		for (const shelf of shelfList.filter((s) => s.items.length > 0)) {
			const stops = rail.sections.find((s) => s.id === shelf.id)!.stops;
			assert.equal(stops[0].href, shelf.path);
			assert.equal(stops[0].label, shelf.indexLabel);
			assert.deepEqual(
				stops.slice(1).map((s) => s.href),
				shelf.items.map((i) => shelfHref(shelf, i.slug)),
			);
		}
	});

	for (const id of ['apps', 'munode'] as const) {
		it(`lists ${id} A to Z by title, on the rail and the page`, () => {
			const titles = shelves[id].items.map((i) => i.title);
			assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })));
			const section = rail.sections.find((s) => s.id === id);
			if (section) assert.deepEqual(section.stops.slice(1).map((s) => s.label), titles);
		});
	}

	it('sorts by completion, most finished first, A to Z within a step, unrated last', () => {
		const item = (title: string, status?: Status) => ({ slug: title, title, url: '', hook: '', added: '2026-12-01', status });
		const sorted = byCompletion([item('b', 'alpha'), item('z'), item('c', 'stable'), item('a', 'alpha'), item('d', 'idea')]);
		assert.deepEqual(
			sorted.map((i) => i.title),
			['c', 'a', 'b', 'd', 'z'],
		);
	});

	it('runs every shelf A to Z by default', () => {
		for (const shelf of shelfList) assert.deepEqual(shelf.items, byTitle(shelf.items), shelf.id);
	});

	it('only uses the five statuses, Idea to Stable', () => {
		for (const item of shelfList.flatMap((s) => s.items)) {
			if (item.status !== undefined) assert.ok((STATUSES as readonly string[]).includes(item.status), `${item.slug}: ${item.status}`);
		}
	});

	it('dates every game and app with a real day', () => {
		for (const item of shelfList.flatMap((s) => s.items)) {
			assert.match(item.added, /^\d{4}-\d{2}-\d{2}$/, item.slug);
			assert.ok(!Number.isNaN(Date.parse(item.added)), item.slug);
		}
	});

	it("marks a shelf with its newest item's date", () => {
		for (const shelf of shelfList.filter((s) => s.items.length > 0)) {
			const section = rail.sections.find((s) => s.id === shelf.id)!;
			assert.equal(section.newest, shelf.items.map((i) => i.added).sort().at(-1));
		}
		assert.ok(rail.sections.filter((s) => !shelfIds.has(s.id)).every((s) => s.newest === undefined));
	});

	it(`counts something as new for ${NEW_FOR_DAYS} days from the day it was added`, () => {
		const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
		assert.equal(isNew('2026-12-01', day('2026-12-01')), true);
		assert.equal(isNew('2026-12-01', day('2026-12-30')), true);
		assert.equal(isNew('2026-12-01', day('2026-12-31')), false);
		assert.equal(isNew('2026-12-01', day('2026-11-30')), false);
		assert.equal(isNew(undefined, day('2026-12-01')), false);
	});

	it('never links a shelf stop straight to the item', () => {
		for (const shelf of shelfList) {
			for (const stop of allStops()) assert.ok(!stop.href.startsWith(`${shelf.path}/`), stop.href);
		}
	});

	it('serves every item from under its shelf, where the shelf Worker routes it', () => {
		for (const shelf of shelfList) {
			for (const item of shelf.items) {
				assert.match(item.url, new RegExp(`^${shelf.path}/${item.slug}/$`), item.url);
				assert.match(item.slug, /^[a-z0-9-]+$/, item.slug);
			}
		}
	});

	it('only points art at files that exist', () => {
		for (const shelf of shelfList) {
			for (const item of shelf.items) {
				for (const path of [item.art?.square, item.art?.wide].filter(Boolean) as string[]) {
					assert.ok(existsSync(new URL(`../../public${path}`, import.meta.url)), path);
				}
			}
		}
	});

	it('gives every stop a unique id', () => {
		const ids = allStops().map((s) => s.id);
		assert.equal(new Set(ids).size, ids.length);
	});

	it('counts what a section holds, not its index stop', () => {
		for (const section of rail.sections) {
			const things = shelfIds.has(section.id) ? section.stops.length - 1 : section.stops.length + section.externals.length;
			assert.equal(section.count, things, section.id);
		}
	});

	it('only links internal stops to pages the build prerenders', () => {
		const routes = new Set(siteRoutes.map((r) => r.path));
		for (const stop of allStops()) {
			const path = stop.href.split('?')[0];
			assert.ok(routes.has(path), `${stop.label} links to ${path}, which isn't prerendered`);
		}
	});

	it('keeps external links and contact out of the stops', () => {
		const links = rail.sections.find((s) => s.id === 'links')!;
		assert.equal(links.stops.length, 0);
		assert.ok(links.externals.every((l) => /^https:\/\//.test(l.href)));
		assert.ok(rail.contact.some((c) => c.href.startsWith('tel:+1')));
		assert.ok(rail.contact.some((c) => c.href.startsWith('mailto:')));
	});
});
