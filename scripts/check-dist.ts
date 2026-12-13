/**
 * Fails the build if dist/ would publish something GitHub Pages serves wrong.
 * `vite preview` can't catch these: it answers /foo from foo.html and falls
 * back to index.html for everything else, where Pages answers 404 or
 * redirects. This is the only check before production.
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const { siteRoutes } = (await import(pathToFileURL(join(ROOT, 'dist-ssr', 'entry-server.js')).href)) as {
	siteRoutes: { path: string; data?: { key: string } }[];
};

const problems: string[] = [];
const exists = (p: string) => stat(p).then((s) => s, () => null);

for (const { path, data } of siteRoutes) {
	const file = join(DIST, path === '/' ? 'index.html' : `${path.slice(1)}.html`);
	const html = await readFile(file, 'utf8').catch(() => null);
	if (html === null) {
		problems.push(`${path}: no ${file.slice(DIST.length + 1)}`);
		continue;
	}
	// A folder at the same path makes Pages redirect /foo to /foo/ and 404.
	if (path !== '/' && (await exists(join(DIST, path.slice(1))))?.isDirectory()) {
		problems.push(`${path}: dist/${path.slice(1)}/ is a folder, so Pages redirects to a trailing slash`);
	}
	const root = html.match(/<div id="root">([\s\S]*)<\/div>/)?.[1] ?? '';
	const text = root.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
	if (text.length < 200) problems.push(`${path}: prerendered page has almost no text`);
	if (data) {
		if (/<div id="root">\s*Loading/.test(html) || /<h1>Loading<\/h1>/.test(html)) {
			problems.push(`${path}: prerendered as "Loading"; its data didn't reach the render`);
		}
		if (!html.includes('id="initial-data"')) problems.push(`${path}: no inlined data`);
	}
	if (!html.includes('<link rel="canonical"')) problems.push(`${path}: no canonical link`);
}

for (const file of ['about.html', 'robots.txt', 'sitemap.xml', 'llms.txt', '404.html']) {
	if (!(await exists(join(DIST, file)))) problems.push(`missing dist/${file}`);
}
const pdf = await exists(join(DIST, 'josh-leslie-resume.pdf'));
if (!pdf || pdf.size < 40_000) problems.push(`dist/josh-leslie-resume.pdf missing or too small (${pdf?.size ?? 0} bytes)`);

if (problems.length) {
	console.error(`dist check failed:\n- ${problems.join('\n- ')}`);
	process.exit(1);
}
console.log(`dist check: ${siteRoutes.length} routes, all served as files with content`);
