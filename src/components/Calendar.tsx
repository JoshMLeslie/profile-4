import React, { useEffect, useRef } from 'react';

const CALENDLY_URL = 'https://calendly.com/joshmleslie/30m';
const WIDGET_SCRIPT = 'https://assets.calendly.com/assets/external/widget.js';

declare global {
	interface Window {
		Calendly?: {
			initInlineWidget(options: { url: string; parentElement: HTMLElement }): void;
		};
	}
}

/**
 * Calendly's widget mounts in the browser only. Rendered on the server, its
 * iframe would land in the prerendered markup before hydration and be thrown
 * away, and an already-loaded script doesn't scan the page again.
 */
const CalendarComponent: React.FC = () => {
	const widgetRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const parent = widgetRef.current;
		if (!parent) return;
		const mount = () => window.Calendly?.initInlineWidget({ url: CALENDLY_URL, parentElement: parent });

		let script = document.querySelector<HTMLScriptElement>(`script[src="${WIDGET_SCRIPT}"]`);
		if (window.Calendly) {
			mount();
		} else {
			if (!script) {
				script = document.createElement('script');
				script.src = WIDGET_SCRIPT;
				script.async = true;
				document.head.appendChild(script);
			}
			script.addEventListener('load', mount, { once: true });
		}
		return () => {
			script?.removeEventListener('load', mount);
			parent.replaceChildren();
		};
	}, []);

	return (
		<div className="full-bleed no-scroll">
			<h2
				style={{
					position: 'absolute',
					left: '50%',
					top: '50%',
					transform: 'translate(-50%, -50%)',
				}}
			>
				Loading... If you still see this after a few seconds, try refreshing.
			</h2>
			<div ref={widgetRef} style={{ position: 'relative', width: '100%', height: '95%' }}></div>
		</div>
	);
};

export default CalendarComponent;
