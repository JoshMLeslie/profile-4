import React, { useEffect, useRef, useState } from 'react';
import { usePageActions } from '../page-actions.tsx';
import AnimateHeight from 'react-animate-height';
import { pageData, readInitialData } from '../initial-data';
import { routeFor } from '../seo/site-routes';
import { useTypedParams } from '../use/use-typed-params';
import './case-study.scss';
import { NoRelLink } from './util';

interface CaseStudyImageDatum {
	type: 'image';
	fileName: string; // via /public/case-study-assets/<slug>/image/*
	text?: string; // injected into buttons alike "Expand CONTENT image" / "Open CONTENT image in new tab"
	hideExpand?: boolean;
	hideNewTab?: boolean;
	expanded?: boolean; // starts open; use for at most one opener image
}
type CaseStudyDatum =
	| {
			type: 'h2' | 'h3' | 'p';
			text: string;
	  }
	| {
			type: 'list';
			text: string[];
	  }
	| CaseStudyImageDatum;

const CaseStudyImage: React.FC<
	Omit<CaseStudyImageDatum, 'type'> & {caseStudyImageUrl: string}
> = ({caseStudyImageUrl, expanded, hideExpand, hideNewTab, text}) => {
	const [height, setHeight] = useState<'auto' | number>(expanded ? 'auto' : 0);
	const toggleHeight = () => setHeight((h) => (h === 0 ? 'auto' : 0));

	return (
		<div className="case-study-images">
			<div className="case-study-actions">
				{!hideNewTab && (
					<NoRelLink className="page-button" href={caseStudyImageUrl}>
						{`Open ${text || ''} image in new tab`}
					</NoRelLink>
				)}
				{!hideExpand && (
					<button type="button" className="page-button" onClick={toggleHeight}>
						{height === 0 ? 'Expand' : 'Collapse'} {text} image
					</button>
				)}
			</div>

			{!hideExpand && (
				<AnimateHeight
					duration={250}
					height={height}
					className="inline-case-image"
				>
					<img src={caseStudyImageUrl} loading="lazy" />
				</AnimateHeight>
			)}
		</div>
	);
};

const CaseStudyElement: React.FC<CaseStudyDatum & {caseStudyBase: string}> = ({
	type,
	text,
	caseStudyBase,
	...imgData
}) => {
	if (type === 'list') {
		return React.createElement(
			'ol',
			{},
			text.map((text) => <li key={text.slice(0, 20)}>{text}</li>)
		);
	} else if (type === 'image') {
		const imageName = (imgData as CaseStudyImageDatum).fileName;
		// Assets live outside /case-study/ so no folder shares a path with a page.
		const caseStudyImageUrl = `/case-study-assets/${caseStudyBase}/image/${imageName}`;
		return (
			<CaseStudyImage
				caseStudyImageUrl={caseStudyImageUrl}
				text={text}
				{...(imgData as CaseStudyImageDatum)}
			/>
		);
	} else {
		return React.createElement(type, {}, text);
	}
};

interface CaseStudyData {
	urlTitle: string;
	description: string;
	examination: CaseStudyDatum[];
	suggestion: CaseStudyDatum[];
}

const CaseStudyComponent: React.FC = () => {
	const {caseName} = useTypedParams();

	// A prerendered page starts with its case study already in hand (initial-data.ts);
	// the slug tag keeps a previous case study from showing after navigation.
	const [loaded, setLoaded] = useState<{slug: string; data: CaseStudyData | null} | null>(
		() => {
			const data =
				caseName && readInitialData<CaseStudyData>(pageData('case-study', caseName).key);
			return data ? {slug: caseName, data} : null;
		}
	);
	const [selectedTab, setSelectedTab] = useState<'examination' | 'suggestion'>(
		'examination'
	);

	// The Examination / Suggestion switch, also in the phone action bar so it's
	// reachable deep into a long case study. From the bar, it jumps back up to
	// the start of the tab's content.
	const tabsRef = useRef<HTMLDivElement>(null);
	const tabs = (fromBar: boolean) =>
		(['examination', 'suggestion'] as const).map((tab) => (
			<button
				key={tab}
				type="button"
				className={fromBar ? 'page-button' : selectedTab === tab ? 'selected' : ''}
				aria-pressed={selectedTab === tab}
				onClick={() => {
					setSelectedTab(tab);
					if (fromBar) tabsRef.current?.scrollIntoView({ block: 'start' });
				}}
			>
				{tab === 'examination' ? 'Examination' : 'Suggestion'}
			</button>
		));
	usePageActions(loaded?.data ? tabs(true) : null);

	useEffect(() => {
		if (!caseName || loaded?.slug === caseName) return;
		let live = true;
		(async () => {
			let data: CaseStudyData | null = null;
			try {
				data = await fetch(pageData('case-study', caseName).url).then((r) =>
					r.json()
				);
			} catch (e) {
				console.warn('error retrieving case study. ref:', caseName, e);
				alert('broken link');
			}
			if (live) setLoaded({slug: caseName, data});
		})();
		return () => {
			live = false;
		};
	}, [caseName, loaded?.slug]);

	const current = loaded?.slug === caseName ? loaded : null;
	if (!caseName || !current?.data) {
		return current ? <>No post found</> : <>Loading</>;
	}
	const caseData = current.data;

	const {urlTitle, description} = caseData;

	return (
		<div id="case-study-container" className="prose">
			<header id="header">
				<p className="page-label">Case study</p>
				<h1 className="page-title">{routeFor(`/case-study/${caseName}`)?.name ?? 'Case study'}</h1>
				<p className="case-study-source">
					<NoRelLink href={urlTitle}>{urlTitle}</NoRelLink>
				</p>
			</header>
			<h2>Description</h2>
			<p>{description}</p>
			<div className="tab-selector" ref={tabsRef}>
				{tabs(false)}
			</div>
			{caseData[selectedTab].map((data, i) => (
				<CaseStudyElement
					key={i + '-' + data.text?.slice(0, 20)}
					caseStudyBase={caseName}
					{...data}
				/>
			))}
			<p className="case-study-notice">
				All trademarks, logos, and copyrighted material shown here are the property of
				their respective owners, and appear for commentary and critique. No affiliation or
				endorsement is implied.
			</p>
		</div>
	);
};

export default CaseStudyComponent;
