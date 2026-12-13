import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { serializeInitialData } from '../initial-data.ts';
import { headFor, headTags } from './head.ts';
import { routeFor, siteRoutes } from './site-routes.ts';

describe('headFor', () => {
	it('uses the www host for canonicals, which is what Pages and the Workers serve', () => {
		for (const route of siteRoutes) {
			assert.equal(headFor(route.path).canonical, `https://www.joshmleslie.com${route.path}`);
		}
	});

	it('gives every page its own title', () => {
		const titles = siteRoutes.map((r) => headFor(r.path).title);
		assert.equal(new Set(titles).size, titles.length);
	});

	it('puts the Person JSON-LD on the home page only', () => {
		const home = headFor('/').jsonLd as Record<string, unknown>;
		assert.equal(home['@type'], 'Person');
		assert.ok((home.sameAs as string[]).every((u) => u.startsWith('https://')));
		for (const route of siteRoutes.filter((r) => r.path !== '/')) {
			assert.equal(headFor(route.path).jsonLd, undefined, route.path);
		}
	});

	it('takes a blog title and description from its data', () => {
		const data = { header: { title: 'A Post' }, content: [{ type: 'h2', text: 'x' }, { type: 'p', text: 'First paragraph.' }] };
		const head = headFor('/blog/adp', data);
		assert.match(head.title, /^A Post · /);
		assert.equal(head.description, 'First paragraph.');
	});

	it('clips long descriptions at a word', () => {
		const long = 'word '.repeat(80);
		const { description } = headFor('/case-study/rro', { description: long });
		assert.ok(description.length <= 161, String(description.length));
		assert.ok(description.endsWith('…'));
	});

	it('gives /games a large link-preview image', () => {
		const tags = headTags(headFor('/games'));
		assert.match(tags, /og:image" content="https:\/\/www\.joshmleslie\.com\/image\/games\//);
		assert.match(tags, /summary_large_image/);
	});

	it('escapes markup in tag values', () => {
		const tags = headTags({ title: '<b>"x"</b>', description: 'a & b', canonical: 'https://x/' });
		assert.ok(tags.includes('&lt;b&gt;&quot;x&quot;&lt;/b&gt;'));
		assert.ok(tags.includes('a &amp; b'));
	});
});

describe('routeFor', () => {
	it('treats a trailing slash as the same page', () => {
		assert.equal(routeFor('/resume/')?.path, '/resume');
	});
});

describe('serializeInitialData', () => {
	it('cannot close the script element it sits in', () => {
		const json = serializeInitialData({ k: '</script><script>alert(1)</script>' });
		assert.ok(!json.includes('</script'));
		assert.deepEqual(JSON.parse(json), { k: '</script><script>alert(1)</script>' });
	});
});
