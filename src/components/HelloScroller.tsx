import { useEffect, useState } from 'react';
import './hello-scroller.scss';

/** The greeting, machine-translated. The first is also the last, so the loop is seamless. */
const GREETINGS = [
	'Hello and welcome!',
	'Përshëndetje dhe mirëseardhje!',
	'مرحباً بكم!',
	'您好，欢迎光临',
	'Dobrý den a vítejte!',
	'Hej og velkommen!',
	'Hallo en welkom!',
	'Bonjour et bienvenue!',
	'Hallo und herzlich willkommen!',
	'Γεια σας και καλωσορίσατε!',
	'Aloha a ho\'okipa!',
	'!שלום וברוכים הבאים',
	'हैलो और स्वागत है!',
	'Halo dan selamat datang!',
	'Ciao e benvenuti!',
	'こんにちは、ようこそ！',
	'안녕하세요, 환영합니다!',
	'Hei og velkommen!',
	'Witam i zapraszam!',
	'Olá e bem-vindo!',
	'Здравствуйте и добро пожаловать!',
	'¡Hola y bienvenido!',
	'Habari na karibu!',
	'Hej och välkommen!',
	'Merhaba ve hoş geldiniz!',
];

/** How long each greeting holds before the next slides in. */
const HOLD_MS = 2200;
/** The slide itself; keep in step with $slide in hello-scroller.scss. */
const SLIDE_MS = 600;

/**
 * Cycles through the greeting in 25 languages, one line at a time: each holds,
 * then the next slides up. Pausing stops on whichever line is showing, never
 * between two; a slide already under way finishes first. Reduced motion starts
 * paused on the first line.
 */
const HelloScroller: React.FC = () => {
	const [index, setIndex] = useState(0);
	const [playing, setPlaying] = useState(true);
	// No slide for the jump from the trailing copy of the first line back to the real one.
	const [instant, setInstant] = useState(false);

	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
	}, []);

	useEffect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			setInstant(false);
			setIndex((i) => i + 1);
		}, HOLD_MS + SLIDE_MS);
		return () => clearInterval(timer);
	}, [playing]);

	// After sliding onto the copy of the first line, swap to the real one unseen.
	useEffect(() => {
		if (index < GREETINGS.length) return;
		const timer = setTimeout(() => {
			setInstant(true);
			setIndex(0);
		}, SLIDE_MS);
		return () => clearTimeout(timer);
	}, [index]);

	const shown = GREETINGS[index % GREETINGS.length];
	return (
		<div id="hello-scroller-container">
			<button
				id="hello-text-super"
				type="button"
				aria-pressed={!playing}
				aria-label={playing ? 'Pause the greeting' : 'Play the greeting'}
				onClick={() => setPlaying((p) => !p)}
			>
				<span
					id="hello-text-container"
					className={instant ? 'instant' : undefined}
					style={{ transform: `translateY(calc(${index} * var(--hello-line) * -1))` }}
					translate="no"
					aria-hidden="true"
				>
					{[...GREETINGS, GREETINGS[0]].map((g, i) => (
						<span key={i} className="hello-line">
							{g}
						</span>
					))}
				</span>
				<span className="visually-hidden">{shown}</span>
			</button>
			<label htmlFor="hello-text-super">
				<span>Machine translations. Click to {playing ? 'pause' : 'play'}.</span>
			</label>
		</div>
	);
};
export default HelloScroller;
