import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import './sidebar.scss';
import SidebarDesktopComponent from './SidebarDesktopComponent';

/**
 * One markup for every width. On wide screens it is the sidebar; under the
 * breakpoint (sidebar.scss) it becomes a full-screen overlay with Nav and Hide
 * buttons. The open state starts from the URL during render, so the
 * prerendered HTML and the first client render agree: open on the home page,
 * closed everywhere else.
 */
const SidebarComponent: React.FC = () => {
	const { pathname } = useLocation();
	const [open, setOpen] = useState(() => pathname === '/');
	const openRef = useRef<null | HTMLButtonElement>(null);
	const firstPath = useRef(pathname);

	// Close after a navigation away from home; the first render already matches.
	useEffect(() => {
		if (pathname === firstPath.current) return;
		firstPath.current = '';
		if (pathname !== '/') setOpen(false);
	}, [pathname]);

	const handleOpenClick = () => {
		openRef.current!.classList.add('click');
		setTimeout(() => {
			setOpen(true);
			openRef.current!.classList.remove('click');
		}, 300);
	};

	return (
		<div id="sidebar-super">
			<div id="sidebar-mobile-container" className={open ? 'open' : 'close'}>
				<button
					ref={openRef}
					id="open-button"
					aria-expanded={open}
					aria-controls="sidebar-container"
					onClick={handleOpenClick}
				>
					Nav
				</button>
				<SidebarDesktopComponent />
				<footer>
					<button onClick={() => setOpen(false)}>Hide</button>
				</footer>
			</div>
		</div>
	);
};

export default SidebarComponent;
