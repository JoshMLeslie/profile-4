import React, { useRef, useState } from 'react';
import { useLocation } from 'react-router';
import './sidebar.scss';
import Rail from '../../rail/Rail.tsx';
import { usePageActionsSlot } from '../../page-actions.tsx';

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
	const actions = usePageActionsSlot();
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
					aria-controls="site-rail"
					onClick={handleOpenClick}
				>
					Nav
				</button>
				{/* Phones: the page's own actions, beside the Nav button (page-actions.tsx). */}
				{actions && (
					<div id="page-actions" role="toolbar" aria-label="Page actions">
						{actions}
					</div>
				)}
				<div id="site-rail">
					{/* On a phone, the car finishes its trip, then the overlay slides away. */}
					<Rail onArrive={() => setOpen(false)} />
				</div>
				<footer>
					<button onClick={() => setOpen(false)}>Hide</button>
				</footer>
			</div>
		</div>
	);
};

export default SidebarComponent;
