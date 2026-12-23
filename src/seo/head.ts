/**
 * What each page says about itself in <head>: title, description, canonical
 * URL, link-preview tags, and on the home page a schema.org Person built from
 * the career corpus. The prerender writes these into each page's HTML; the
 * app updates the title and canonical on client-side navigation.
 */
import { corpus } from '../career/corpus.ts';
import { shelves } from '../rail/model.ts';
import { routeFor, SITE_ORIGIN } from './site-routes.ts';

export const SITE_NAME = 'Josh M Leslie';

export interface Head {
	title: string;
	description: string;
	canonical: string;
	/** Link-preview image, as a site path. */
	image?: string;
	jsonLd?: object;
}

const profile = corpus.profile;

function clip(text: string, max = 160): string {
	const flat = text.replace(/\s+/g, ' ').trim();
	if (flat.length <= max) return flat;
	return flat.slice(0, flat.lastIndexOf(' ', max - 1)).replace(/[,;:.]$/, '') + '…';
}

/** The first paragraph of a blog post's content blocks. */
function firstParagraph(data: unknown): string | undefined {
	const content = (data as { content?: { type: string; text: string }[] })?.content;
	return content?.find((b) => b.type === 'p')?.text;
}

function person(): object {
	const current = corpus.experience.find((e) => !e.end && e.category === 'professional');
	const links = profile.links ?? {};
	return {
		'@context': 'https://schema.org',
		'@type': 'Person',
		name: profile.name,
		alternateName: SITE_NAME,
		url: SITE_ORIGIN + '/',
		jobTitle: current?.title ?? profile.headline,
		...(current && { worksFor: { '@type': 'Organization', name: current.org } }),
		description: profile.summary,
		sameAs: Object.entries(links)
			.filter(([key, url]) => key !== 'site' && /^https:\/\//.test(url))
			.map(([, url]) => url),
	};
}

export function headFor(pathname: string, data?: unknown): Head {
	const route = routeFor(pathname);
	const canonical = SITE_ORIGIN + (route?.path ?? pathname);
	if (!route || route.path === '/') {
		return {
			title: route ? SITE_NAME : `Not found · ${SITE_NAME}`,
			description: clip(profile.summary ?? `${SITE_NAME}, ${profile.headline}.`),
			canonical,
			jsonLd: route ? person() : undefined,
		};
	}
	const fallback = `${route.name}: ${SITE_NAME}, ${profile.headline}.`;
	if (route.path === '/resume') {
		return {
			title: `Résumé · ${SITE_NAME}`,
			description: `The résumé of ${SITE_NAME}, ${profile.headline}, generated from the same career data served at /mcp.`,
			canonical,
		};
	}
	const shelf = Object.values(shelves).find((s) => s.path === route.path);
	if (shelf) {
		return {
			title: `${shelf.heading ?? shelf.label} · ${SITE_NAME}`,
			description: clip(`${shelf.heading ?? shelf.label} by ${SITE_NAME}:${shelf.items.map((i) => `${i.title}. ${i.hook}`).join(' ')}`),
			canonical,
			image: shelf.items.find((i) => i.art?.wide)?.art?.wide,
		};
	}
	if (route.path === '/calendar') {
		return {
			title: `Calendar · ${SITE_NAME}`,
			description: `Book a 30-minute call with ${SITE_NAME}.`,
			canonical,
		};
	}
	if (route.path.startsWith('/blog/')) {
		const title = (data as { header?: { title?: string } })?.header?.title ?? route.name;
		return {
			title: `${title} · ${SITE_NAME}`,
			description: clip(firstParagraph(data) ?? fallback),
			canonical,
		};
	}
	const description = (data as { description?: string })?.description;
	return {
		title: `${route.name} · Case study · ${SITE_NAME}`,
		description: clip(description ?? fallback),
		canonical,
	};
}

const escapeHtml = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The tags the prerender writes into <head>, replacing the template's <title>. */
export function headTags(head: Head): string {
	const t = escapeHtml(head.title);
	const d = escapeHtml(head.description);
	const c = escapeHtml(head.canonical);
	const tags = [
		`<title>${t}</title>`,
		`<meta name="description" content="${d}" />`,
		`<link rel="canonical" href="${c}" />`,
		`<meta property="og:type" content="${head.jsonLd ? 'profile' : 'website'}" />`,
		`<meta property="og:site_name" content="${SITE_NAME}" />`,
		`<meta property="og:title" content="${t}" />`,
		`<meta property="og:description" content="${d}" />`,
		`<meta property="og:url" content="${c}" />`,
		`<meta name="twitter:card" content="${head.image ? 'summary_large_image' : 'summary'}" />`,
		...(head.image ? [`<meta property="og:image" content="${SITE_ORIGIN}${escapeHtml(head.image)}" />`] : []),
		// The same facts as JSON, for agents: see /mcp for the queryable version.
		`<link rel="alternate" type="application/json" href="/mcp/corpus" title="Career corpus (JSON)" />`,
	];
	if (head.jsonLd) {
		tags.push(
			`<script type="application/ld+json">${JSON.stringify(head.jsonLd).replace(/</g, '\\u003c')}</script>`,
		);
	}
	return tags.join('\n\t\t');
}

/** Client-side navigation: keep the tab title and canonical URL in step. */
export function applyHead(head: Head): void {
	document.title = head.title;
	document.querySelector('link[rel="canonical"]')?.setAttribute('href', head.canonical);
	document.querySelector('meta[property="og:url"]')?.setAttribute('content', head.canonical);
}
