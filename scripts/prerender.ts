/**
 * Renders every site route to its own HTML file in dist/, so GitHub Pages
 * answers each URL with a real page (HTTP 200) instead of 404.html, and
 * crawlers and agents read the content without running the app.
 *
 * Runs after `vite build` (the client, into dist/) and
 * `vite build --ssr src/entry-server.tsx --outDir dist-ssr` (the renderer).
 * File names are flat (dist/resume.html, dist/blog/adp.html): Pages serves
 * /resume from resume.html without the trailing-slash redirect a
 * resume/index.html would cost.
 *
 * Also writes robots.txt, sitemap.xml, and llms.txt from the same route list.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SERVER_ENTRY = join(ROOT, 'dist-ssr', 'entry-server.js');

interface SiteRoute {
	path: string;
	name: string;
	data?: { key: string; file: string };
}
interface Head {
	title: string;
	description: string;
	canonical: string;
}
interface Renderer {
	render(url: string, initialData?: Record<string, unknown>): string;
	headFor(pathname: string, data?: unknown): Head;
	headTags(head: Head): string;
	serializeInitialData(entries: Record<string, unknown>): string;
	siteRoutes: SiteRoute[];
	SITE_ORIGIN: string;
	corpus: {
		profile: { name: string; headline?: string; summary?: string; links?: Record<string, string> };
	};
}

const r = (await import(pathToFileURL(SERVER_ENTRY).href)) as Renderer;
const template = await readFile(join(DIST, 'index.html'), 'utf8');
const ROOT_DIV = '<div id="root"></div>';
if (!template.includes(ROOT_DIV) || !/<title>[^<]*<\/title>/.test(template)) {
	throw new Error('dist/index.html lacks the <title> or empty root div the prerender fills');
}

const fileFor = (path: string) => join(DIST, path === '/' ? 'index.html' : `${path.slice(1)}.html`);

async function write(file: string, body: string) {
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, body);
}

for (const route of r.siteRoutes) {
	// Read from dist/, where Vite copied public/, so the page and its data agree.
	const data = route.data
		? JSON.parse(await readFile(join(DIST, route.data.file), 'utf8'))
		: undefined;
	const initial = route.data ? { [route.data.key]: data } : {};
	const body = r.render(route.path, initial);
	const inline = route.data
		? `<script type="application/json" id="initial-data">${r.serializeInitialData(initial)}</script>`
		: '';
	const page = template
		.replace(/<title>[^<]*<\/title>/, () => r.headTags(r.headFor(route.path, data)))
		.replace(ROOT_DIV, () => `<div id="root">${body}</div>${inline}`);
	await write(fileFor(route.path), page);
}

// /about was always a redirect to the home page; keep old links landing there.
await write(
	join(DIST, 'about.html'),
	`<!DOCTYPE html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<title>Josh M Leslie</title>
		<link rel="canonical" href="${r.SITE_ORIGIN}/" />
		<meta http-equiv="refresh" content="0; url=/" />
	</head>
	<body><a href="/">joshmleslie.com</a></body>
</html>
`,
);

const urls = r.siteRoutes.map((route) => r.SITE_ORIGIN + route.path);
await write(
	join(DIST, 'sitemap.xml'),
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `\t<url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`,
);

await write(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${r.SITE_ORIGIN}/sitemap.xml\n`);

// https://llmstxt.org: a plain-text map for language models, pointing them at
// the structured sources first.
const { profile } = r.corpus;
const pages = r.siteRoutes
	.map((route) => `- [${route.name}](${r.SITE_ORIGIN}${route.path})`)
	.join('\n');
await write(
	join(DIST, 'llms.txt'),
	`# ${profile.name}

> ${profile.headline ? `${profile.headline}. ` : ''}${profile.summary ?? ''}

## Career data

- [MCP server](${r.SITE_ORIGIN}/mcp): query this career history with the Model Context Protocol
- [Career corpus](${r.SITE_ORIGIN}/mcp/corpus): the whole history as one JSON document, the same data this site and its résumé are built from
- [Résumé (PDF)](${r.SITE_ORIGIN}/josh-leslie-resume.pdf)

## Pages

${pages}
`,
);

console.log(`prerendered ${r.siteRoutes.length} routes, plus about.html, sitemap.xml, robots.txt, llms.txt`);
