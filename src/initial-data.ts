/**
 * Page data the prerender already fetched, so a prerendered blog post or case
 * study ships its body in the HTML instead of "Loading".
 *
 * The build (scripts/prerender.ts) seeds this before rendering a route and
 * inlines the same entries as <script id="initial-data">; main.tsx reads that
 * tag back in before hydrating. Keys name the data, not the URL, so a client
 * navigation to another post finds nothing and fetches as before.
 */
const store = new Map<string, unknown>();

export type InitialData = Record<string, unknown>;

/**
 * Where a blog post's or case study's data lives: its key in the inlined data
 * and its URL (a file under public/). The prerender reads the file and the
 * client fetches the URL, so both must come from here.
 */
export function pageData(kind: 'blog' | 'case-study', slug: string): { key: string; url: string } {
	return {
		key: `${kind}/${slug}`,
		url: kind === 'blog' ? `/blog/${slug}.json` : `/case-study-assets/${slug}/${slug}.json`,
	};
}

export function seedInitialData(entries: InitialData): void {
	store.clear();
	for (const [key, value] of Object.entries(entries)) store.set(key, value);
}

export function readInitialData<T>(key: string): T | undefined {
	return store.get(key) as T | undefined;
}

/** JSON safe to place inside a <script> element. */
export function serializeInitialData(entries: InitialData): string {
	return JSON.stringify(entries).replace(/</g, '\\u003c');
}
