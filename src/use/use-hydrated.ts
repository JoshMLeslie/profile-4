import { useEffect, useState } from 'react';

/** Set once the app's first render has committed in the browser. */
let appHydrated = false;

/**
 * False during the server render and the first client render, then true.
 *
 * GitHub Pages serves one file per path and ignores the query, so the
 * prerendered /games can't know ?play= (nor /apps ?open=). Anything that reads the query renders
 * as if there were none until this turns true, so hydration matches. After
 * the first hydration it's true from the start, so client-side navigation
 * reads the query on its first render.
 */
export function useHydrated(): boolean {
	const [hydrated, setHydrated] = useState(appHydrated);
	useEffect(() => {
		appHydrated = true;
		setHydrated(true);
	}, []);
	return hydrated;
}
