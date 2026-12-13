import { useRef } from 'react';
import './hello-scroller.scss';

const HelloScroller: React.FC = () => {
	const elRef = useRef<HTMLSpanElement | null>(null);

	const toggleAnimate = () => {
		elRef.current!.style.animationPlayState =
			elRef.current!.style.animationPlayState === 'paused'
				? 'running'
				: 'paused';
	};
	return (
		<div id="hello-scroller-container">
			<button id="hello-text-super" type="button" onClick={toggleAnimate}>
				<span id="hello-text-container" ref={elRef} translate="no">
					<span className="hello-line">Hello and welcome!</span>
					<span className="hello-line">Përshëndetje dhe mirëseardhje!</span>
					<span className="hello-line">مرحباً بكم!</span>
					<span className="hello-line">您好，欢迎光临</span>
					<span className="hello-line">Dobrý den a vítejte!</span>
					<span className="hello-line">Hej og velkommen!</span>
					<span className="hello-line">Hallo en welkom!</span>
					<span className="hello-line">Bonjour et bienvenue!</span>
					<span className="hello-line">Hallo und herzlich willkommen!</span>
					<span className="hello-line">Γεια σας και καλωσορίσατε!</span>
					<span className="hello-line">Aloha a ho'okipa!</span>
					<span className="hello-line">!שלום וברוכים הבאים</span>
					<span className="hello-line">हैलो और स्वागत है!</span>
					<span className="hello-line">Halo dan selamat datang!</span>
					<span className="hello-line">Ciao e benvenuti!</span>
					<span className="hello-line">こんにちは、ようこそ！</span>
					<span className="hello-line">안녕하세요, 환영합니다!</span>
					<span className="hello-line">Hei og velkommen!</span>
					<span className="hello-line">Witam i zapraszam!</span>
					<span className="hello-line">Olá e bem-vindo!</span>
					<span className="hello-line">Здравствуйте и добро пожаловать!</span>
					<span className="hello-line">¡Hola y bienvenido!</span>
					<span className="hello-line">Habari na karibu!</span>
					<span className="hello-line">Hej och välkommen!</span>
					<span className="hello-line">Merhaba ve hoş geldiniz!</span>
				</span>
			</button>
			<label htmlFor="hello-text-super">
				<span>Machine translations. Click to pause.</span>
			</label>
		</div>
	);
};
export default HelloScroller;
