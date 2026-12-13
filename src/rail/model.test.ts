import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { siteRoutes } from '../seo/site-routes.ts';
import { allStops, gameHref, games, rail } from './model.ts';

describe('rail model', () => {
	it('lists the sections in the agreed order', () => {
		assert.deepEqual(
			rail.sections.map((s) => s.label),
			['Games', 'Case Studies', 'Jobs', 'Volunteering', 'External Links'],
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

	it('starts Games with the index, then one stop per game', () => {
		const stops = rail.sections.find((s) => s.id === 'games')!.stops;
		assert.equal(stops[0].href, '/games');
		assert.deepEqual(
			stops.slice(1).map((s) => s.href),
			games.map((g) => gameHref(g.slug)),
		);
	});

	it('never links a game stop straight to the game', () => {
		for (const stop of allStops()) assert.ok(!stop.href.startsWith('/games/'), stop.href);
	});

	it('gives every stop a unique id', () => {
		const ids = allStops().map((s) => s.id);
		assert.equal(new Set(ids).size, ids.length);
	});

	it('counts what a section holds, not its index stop', () => {
		for (const section of rail.sections) {
			const things = section.id === 'games' ? section.stops.length - 1 : section.stops.length + section.externals.length;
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
