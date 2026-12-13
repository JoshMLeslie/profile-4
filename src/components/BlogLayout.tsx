import React, { useEffect, useRef, useState } from 'react';
import { initialDataKey, readInitialData } from '../initial-data';
import { useTypedParams } from '../use/use-typed-params';
import './blog-layout.scss';

interface Content {
	type: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div';
	text: string;
}

interface Header {
	title: string;
	hero?: string;
}

interface BlogProps {
	content: Content[];
	header: Header;
}

/** A post's data, tagged with the slug it belongs to so a stale post never shows. */
interface Loaded {
	slug: string;
	data: BlogProps | null;
}

const BlogElement: React.FC<{block: Content}> = ({block}) =>
	React.createElement(block.type, {}, block.text);

const BlogLayoutComponent: React.FC = () => {
	const {blogName} = useTypedParams();
	const heroRef = useRef<null | HTMLImageElement>(null);
	// A prerendered page starts with its post already in hand (see initial-data.ts).
	const [loaded, setLoaded] = useState<Loaded | null>(() => {
		const data = blogName && readInitialData<BlogProps>(initialDataKey('blog', blogName));
		return data ? {slug: blogName, data} : null;
	});
	const [imgLoading, setImgLoading] = useState(true);

	useEffect(() => {
		if (!blogName || loaded?.slug === blogName) return;
		let live = true;
		(async () => {
			let data: BlogProps | null = null;
			try {
				data = await fetch(`/blog/${blogName}.json`).then((r) => r.json());
			} catch (e) {
				console.warn('error retrieving blog info. ref:', blogName, e);
				alert('broken link');
			}
			if (live) {
				setImgLoading(true);
				setLoaded({slug: blogName, data});
			}
		})();
		return () => {
			live = false;
		};
	}, [blogName, loaded?.slug]);

	// A prerendered hero can finish loading before React attaches onLoad.
	useEffect(() => {
		if (heroRef.current?.complete) setImgLoading(false);
	}, [loaded]);

	const handleFullscreenHero = () => {
		if (heroRef.current) {
			if (!document.fullscreenElement) {
				heroRef.current.requestFullscreen();
			} else {
				document.exitFullscreen();
			}
		}
	};

	const current = loaded?.slug === blogName ? loaded : null;
	if (!current?.data) {
		return current ? <>No post found</> : <>Loading</>;
	}

	const {header, content} = current.data;

	return (
		<div id="blog-layout-container" className="prose">
			<header>
				{header.hero && (
					<button
						style={{opacity: imgLoading ? 0.5 : 1}}
						type="button"
						onClick={handleFullscreenHero}
						className="blog-hero-image"
					>
						<img
							ref={heroRef}
							src={header.hero}
							loading="lazy"
							onLoad={() => setImgLoading(false)}
						/>
					</button>
				)}
				<h1 className="page-title">{header.title}</h1>
			</header>
			<div className="blog-layout-content">
				{content.map((block) => (
					<BlogElement key={block.type + block.text.slice(0, 10)} block={block} />
				))}
			</div>
		</div>
	);
};

export default BlogLayoutComponent;
