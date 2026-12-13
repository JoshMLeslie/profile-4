import React, { useEffect, useState } from 'react';
import { Link, useNavigationType, useSearchParams } from 'react-router';
import { gameHref, games, type Game } from '../rail/model.ts';
import { useHydrated } from '../use/use-hydrated.ts';
import './games.scss';

/** How long the loading screen shows before the game's tab opens. Browsers only
 * allow a page to open a tab shortly after a click, so this stays well under 1s. */
const LAUNCH_DELAY_MS = 600;

type Launch = 'loading' | 'opened' | 'blocked' | 'ready';

/**
 * A game's stop on the rail: its title art and "Now loading…", then the game
 * opens in a new tab. The link below the art is always there; it's the way in
 * when the browser blocks the tab, and the only way in on a direct load or a
 * reload, which have no click behind them.
 */
const GameLaunch: React.FC<{ game: Game }> = ({ game }) => {
	const navigationType = useNavigationType();
	// A click inside the site is a PUSH; a direct load or reload is a POP.
	const [launch, setLaunch] = useState<Launch>(navigationType === 'PUSH' ? 'loading' : 'ready');

	useEffect(() => {
		if (launch !== 'loading') return;
		const timer = setTimeout(() => {
			const tab = window.open(game.url, '_blank');
			if (tab) tab.opener = null;
			setLaunch(tab ? 'opened' : 'blocked');
		}, LAUNCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [launch, game.url]);

	const status: Record<Launch, string> = {
		loading: 'Now loading…',
		opened: 'Opened in a new tab.',
		blocked: 'Your browser blocked the new tab.',
		ready: `${game.title} opens in a new tab.`,
	};

	return (
		<div id="game-launch">
			<img className="game-launch-art" src={game.art.square} alt={`${game.title} title art`} width={1200} height={1200} />
			<p className="game-launch-status" role="status">
				{status[launch]}
			</p>
			<a className="game-play" href={game.url} target="_blank" rel="noopener">
				Play {game.title} →
			</a>
			<Link className="game-launch-back" to="/games">
				All games
			</Link>
		</div>
	);
};

const GamesComponent: React.FC = () => {
	const [params] = useSearchParams();
	// The prerendered page can't see the query (see useHydrated).
	const play = useHydrated() ? params.get('play') : null;
	const game = play ? games.find((g) => g.slug === play) : undefined;
	if (game) return <GameLaunch key={game.slug} game={game} />;

	return (
		<div id="games-container">
			<h1>Games</h1>
			<ul className="games-grid">
				{games.map((g) => (
					<li key={g.slug} className="game-card">
						<Link to={gameHref(g.slug)} state={{ railSection: 'games' }}>
							<img src={g.art.square} alt="" width={1200} height={1200} loading="lazy" />
							<span className="game-card-text">
								<span className="game-card-title">{g.title}</span>
								<span className="game-card-hook">{g.hook}</span>
								<span className="game-play">Play</span>
							</span>
						</Link>
					</li>
				))}
				<li className="games-slot" aria-hidden="true">
					More to come
				</li>
			</ul>
		</div>
	);
};

export default GamesComponent;
