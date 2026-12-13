import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './index.css';
import { seedInitialData } from './initial-data.ts';
import AppRoutes from './routes.tsx';

// DEV Clear console on hot reloading
if (import.meta.hot) {
	import.meta.hot.on('vite:beforeUpdate', console.clear);
}
// end DEV

// Data the prerender inlined for this page (see scripts/prerender.ts).
const inlined = document.getElementById('initial-data');
if (inlined?.textContent) {
	seedInitialData(JSON.parse(inlined.textContent));
}

const root = document.getElementById('root')!;
const app = (
	<BrowserRouter>
		<AppRoutes />
	</BrowserRouter>
);

if (root.hasChildNodes()) {
	// A prerendered page. A mismatch still renders correctly (React redraws it), so
	// flag it on <html> where a page check can see it instead of it passing silently.
	hydrateRoot(root, app, {
		onRecoverableError(error) {
			document.documentElement.dataset.hydrationError = String(error).slice(0, 300);
			console.warn('hydration mismatch', error);
		},
	});
} else {
	// The dev server and the 404 fallback serve an empty root.
	createRoot(root).render(app);
}
