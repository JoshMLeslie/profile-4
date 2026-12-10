import React from 'react';
import { corpus } from '../career/corpus.ts';
import { buildResume, type ResumeEntry } from './model.ts';
import './resume.scss';

const resume = buildResume(corpus);

const Entry: React.FC<{ entry: ResumeEntry }> = ({ entry }) => (
	<article className="resume-entry">
		<header className="resume-entry-head">
			<h3>
				{entry.url ? <a href={entry.url}>{entry.heading}</a> : entry.heading}
				{entry.subheading && <span className="resume-org">{entry.subheading}</span>}
			</h3>
			<p className="resume-when">
				{entry.dates}
				{entry.location && <span className="resume-where">{entry.location}</span>}
			</p>
		</header>
		{entry.lines.length > 0 && (
			<ul>
				{entry.lines.map((line) => (
					<li key={line}>{line}</li>
				))}
			</ul>
		)}
	</article>
);

const Section: React.FC<{ title: string; entries: ResumeEntry[] }> = ({ title, entries }) =>
	entries.length === 0 ? null : (
		<section className="resume-section">
			<h2>{title}</h2>
			{entries.map((entry) => (
				<Entry key={entry.id} entry={entry} />
			))}
		</section>
	);

/**
 * The résumé, rendered from the career corpus. The /resume route shows it on
 * the site, and the build prints the same component to josh-leslie-resume.pdf.
 */
const ResumeDocument: React.FC = () => (
	<div className="resume-doc">
		<header className="resume-head">
			<h1>{resume.name}</h1>
			<p className="resume-tagline">
				{[resume.headline, resume.location].filter(Boolean).join(' · ')}
			</p>
			<p className="resume-contact">
				{resume.contact.map((item, i) => (
					<React.Fragment key={item.label}>
						{i > 0 && <span aria-hidden="true"> · </span>}
						{item.href ? <a href={item.href}>{item.label}</a> : item.label}
					</React.Fragment>
				))}
			</p>
			{resume.summary && <p className="resume-summary">{resume.summary}</p>}
		</header>
		<Section title="Experience" entries={resume.experience} />
		<Section title="Projects" entries={resume.projects} />
		<Section title="Community" entries={resume.volunteer} />
		{resume.skills.length > 0 && (
			<section className="resume-section">
				<h2>Skills</h2>
				<dl className="resume-skills">
					{resume.skills.map((group) => (
						<div key={group.label}>
							<dt>{group.label}</dt>
							<dd>{group.names.join(', ')}</dd>
						</div>
					))}
				</dl>
			</section>
		)}
		<Section title="Education" entries={resume.education} />
	</div>
);

export default ResumeDocument;
