import React, { useState } from 'react';
import AboutContent from '../data/about-content.json';
import AboutWelcomeContent from '../data/about-welcome-content.json';
import { ContentBlock, Dialect } from '../types/util';
import './about.scss';
import { RenderContent } from './AboutParser';
import { DialectSwitcher } from './DialectSwitcher';
import HelloScroller from './HelloScroller';

const AboutComponent: React.FC = () => {
	const [dialect, setDialect] = useState<Dialect>('conversational');
	const [animating, setAnimating] = useState(false);
	const [aboutContent, setAboutContent] = useState<ContentBlock[]>(
		AboutContent[dialect] as ContentBlock[]
	);

	const handleDialectUpdate = (d: Dialect) => {
		setAboutContent(AboutContent[d] as ContentBlock[]);
	};

	return (
		<div id="about-container">
			<header className="about-mast">
				<img className="about-shot" src="/image/selfie.jpg" alt="" width={84} height={84} />
				<div className="about-mast-top">
					<h1 className="about-name">Josh M Leslie</h1>
					<DialectSwitcher
						dialect={dialect}
						setDialect={setDialect}
						animating={animating}
						setAnimating={setAnimating}
						onClick={handleDialectUpdate}
					/>
				</div>
				<HelloScroller />
			</header>
			<article className={animating ? 'prose animating' : 'prose'}>
				<h2>Welcome</h2>
				<p>{AboutWelcomeContent[dialect][0]}</p>
				<p>{AboutWelcomeContent[dialect][1]}</p>
				<RenderContent blocks={aboutContent} />
			</article>
		</div>
	);
};

export default AboutComponent;
