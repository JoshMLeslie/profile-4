import { Dialect, SetAnimating, SetDialect } from '../types/util';
import './dialect-switchers.scss';

const trinaryText: Record<Dialect, Record<Dialect, string>> = {
	conversational: {
		conversational: 'Conversational',
		corporate: 'Corporate',
		absurdist: 'Absurdist',
	},
	absurdist: {
		conversational: 'Disruptively Authentic',
		corporate: 'Traditionally Structured',
		absurdist: 'Synergistically Optimized',
	},
	corporate: {
		conversational: 'Informal',
		corporate: 'Professional',
		absurdist: 'Enterprise-Grade',
	},
};

export const DialectSwitcher: React.FC<{
	dialect: Dialect;
	setDialect: SetDialect;
	animating: boolean;
	setAnimating: SetAnimating;
	onClick?: (d: Dialect) => void;
}> = ({animating, setAnimating, dialect, setDialect, onClick}) => {
	const handleClick = (d: Dialect) => {
		if (d === dialect) {
			return;
		}
		setAnimating(true);
		setDialect(d);
		onClick?.(d);
		setTimeout(() => setAnimating(false), 500);
	};

	const dialects: Dialect[] = ['conversational', 'corporate', 'absurdist'];

	// Both render; CSS shows the pill on wide screens and the dropdown on narrow
	// ones, where the absurdist labels run past the edge as three buttons.
	return (
		<div className={animating ? 'dialect-switch animating' : 'dialect-switch'}>
			<div id="dialect-switcher" role="group" aria-label="Voice">
				<div
					id="DS_highlight-overlay"
					className={dialect === 'conversational' ? 'left' : dialect === 'corporate' ? 'mid' : 'right'}
				></div>
				{dialects.map((d) => (
					<button
						key={d}
						className={dialect === d ? 'selected' : ''}
						aria-pressed={dialect === d}
						onClick={() => handleClick(d)}
					>
						{trinaryText[dialect][d]}
					</button>
				))}
			</div>
			<label className="dialect-select">
				<span className="visually-hidden">Voice</span>
				<select value={dialect} onChange={(e) => handleClick(e.target.value as Dialect)}>
					{dialects.map((d) => (
						<option key={d} value={d}>
							{trinaryText[dialect][d]}
						</option>
					))}
				</select>
			</label>
		</div>
	);
};
