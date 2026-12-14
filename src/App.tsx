import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import './App.scss';
import SidebarComponent from './components/sidebar/Sidebar';
import { PageActionsProvider } from './page-actions.tsx';
import { applyHead, headFor } from './seo/head.ts';

function App() {
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const firstPath = useRef(pathname);

	useEffect(() => {
		const redirectPath = sessionStorage.getItem('redirectFromExternal');
		if (redirectPath) {
			sessionStorage.removeItem('redirectFromExternal');
			navigate(redirectPath, {replace: true});
		}
	}, [navigate]);

	// The prerendered <head> is right for the page that loaded; after that, keep
	// the title and canonical URL in step with client-side navigation.
	useEffect(() => {
		if (pathname === firstPath.current) return;
		firstPath.current = '';
		applyHead(headFor(pathname));
	}, [pathname]);

	return (
		<PageActionsProvider>
		<div id="app-container">
			<SidebarComponent />
			<div id="app-outlet">
				<Outlet />
			</div>
		</div>
		</PageActionsProvider>
	);
}

export default App;
