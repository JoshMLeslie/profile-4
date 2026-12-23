import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { initialOpen, locate, stopHref } from './locate.ts';

describe('stopHref', () => {
	it('drops a trailing slash but keeps the root', () => {
		assert.equal(stopHref('/blog/adp/'), '/blog/adp');
		assert.equal(stopHref('/'), '/');
	});
	it('keeps the play query on /games only', () => {
		assert.equal(stopHref('/games', '?play=gravediner'), '/games?play=gravediner');
		assert.equal(stopHref('/games', '?utm=x'), '/games');
		assert.equal(stopHref('/resume', '?play=gravediner'), '/resume');
	});
	it("keeps each shelf's own query only", () => {
		assert.equal(stopHref('/apps/', '?open=wcc'), '/apps?open=wcc');
		assert.equal(stopHref('/apps', '?play=wcc'), '/apps');
		assert.equal(stopHref('/games', '?open=gravediner'), '/games');
		assert.equal(stopHref('/munode/apps/', '?open=hats'), '/munode/apps?open=hats');
	});
});

describe('locate', () => {
	it('finds page stations', () => {
		assert.equal(locate('/')?.id, 'page:about');
		assert.equal(locate('/resume')?.id, 'page:resume');
	});

	it('finds an item and its section', () => {
		const stop = locate('/blog/adp');
		assert.equal(stop?.id, 'item:jobs:adp');
		assert.equal(stop?.sectionId, 'jobs');
	});

	it('finds the games index and a game stop', () => {
		assert.equal(locate('/games')?.id, 'item:games:all');
		assert.equal(locate('/games', '?play=gravediner')?.id, 'item:games:gravediner');
	});

	it('returns null for pages the rail does not list', () => {
		assert.equal(locate('/nope'), null);
		assert.equal(locate('/games', '?play=nope'), null);
	});

	describe('a stop listed under both Jobs and Volunteering', () => {
		it('takes the first listing on a first render', () => {
			assert.equal(locate('/blog/amt')?.sectionId, 'jobs');
		});
		it('prefers the open section', () => {
			assert.equal(locate('/blog/amt', '', { open: 'vol' })?.sectionId, 'vol');
		});
		it('then the section the click came from', () => {
			assert.equal(locate('/blog/amt', '', { open: 'cases', from: 'vol' })?.sectionId, 'vol');
		});
		it('lets the open section beat the click', () => {
			assert.equal(locate('/blog/osms', '', { open: 'jobs', from: 'vol' })?.sectionId, 'jobs');
		});
	});
});

describe('initialOpen', () => {
	it('opens Jobs on the home page', () => {
		assert.equal(initialOpen(locate('/')), 'jobs');
	});
	it("opens a stop's own section", () => {
		assert.equal(initialOpen(locate('/games')), 'games');
		assert.equal(initialOpen(locate('/case-study/rro')), 'cases');
	});
	it('opens nothing on other pages', () => {
		assert.equal(initialOpen(locate('/resume')), null);
		assert.equal(initialOpen(null), null);
	});
});
