import { Link } from 'react-router';
import { telHref } from '../../career/corpus.ts';
import { contact, jobsSection, volunteeringSection } from '../../career/sidebar.ts';
import CaseStudySections from '../../data/sidebar/sidebar-data.json';
import ExternalLinkData from '../../data/sidebar/sidebar-external-links.json';
import CollapseListComponent from '../CollapseList';
import { ExternalLink, ListSectionator } from './util';

const SidebarDesktopComponent: React.FC = () => {
	return (
		<div id="sidebar-container">
			<header>
				<h1>Josh M Leslie</h1>
				{contact.phone && (
					<h2>
						<a href={telHref(contact.phone)}>{contact.phone}</a>
					</h2>
				)}
				{contact.email && (
					<h2>
						<a href={`mailto:${contact.email}`}>{contact.email}</a>
					</h2>
				)}
				{/* Plain anchor, not a router Link — /mcp is served by a Cloudflare
				    Worker, so it has to leave the SPA rather than client-route. */}
				<a id="mcp-callout" href="/mcp">
					<span className="mcp-lede">Are you an AI agent?</span>
					<span className="mcp-cta">Query my career history directly →</span>
					<code>https://joshmleslie.com/mcp</code>
				</a>
			</header>
			<div id="link-container">
				<Link to="/about">About</Link>
				<Link to="/calendar">Calendar</Link>
				<Link to="/resume">Formatted Resume</Link>
				{[jobsSection, ...CaseStudySections, volunteeringSection].map((sectionData) => (
					<ListSectionator key={sectionData.sectionTitle} {...sectionData} />
				))}
				<section>
					<CollapseListComponent
						title={
							<div>
								<h3>External Links</h3>
								<p>Opens a new tab</p>
							</div>
						}
						children={
							<div className="link-section-links">
								{ExternalLinkData.map((datum) => (
									<ExternalLink key={datum.name} {...datum} />
								))}
							</div>
						}
					/>
				</section>
			</div>
		</div>
	);
};
export default SidebarDesktopComponent;
