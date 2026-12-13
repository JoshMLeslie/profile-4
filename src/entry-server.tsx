/**
 * Build-time renderer: scripts/prerender.ts imports this bundle (built with
 * `vite build --ssr`) and renders every site route to static HTML, so GitHub
 * Pages serves real pages instead of 404s and crawlers get the content.
 */
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { corpus } from './career/corpus.ts';
import { seedInitialData, type InitialData } from './initial-data.ts';
import AppRoutes from './routes.tsx';

export { headFor, headTags } from './seo/head.ts';
export { siteRoutes, SITE_ORIGIN } from './seo/site-routes.ts';
export { serializeInitialData } from './initial-data.ts';
export { corpus };

export function render(url: string, initialData: InitialData = {}): string {
	seedInitialData(initialData);
	try {
		return renderToString(
			<StaticRouter location={url}>
				<AppRoutes />
			</StaticRouter>,
		);
	} finally {
		seedInitialData({});
	}
}
