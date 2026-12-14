import React from 'react';
import { usePageActions } from '../page-actions.tsx';
import ResumeDocument from '../resume/ResumeDocument.tsx';

// Versioned per build so the CDN can't keep serving the previous deploy's PDF.
const PDF = `/josh-leslie-resume.pdf?v=${__BUILD_ID__}`;

/**
 * The résumé, rendered from the same career corpus the MCP server serves. The
 * PDF is not uploaded by hand: the build prints this same document to it.
 */
const ResumeComponent: React.FC = () => {
	// On phones the download sits in the bar by the Nav button instead.
	usePageActions(
		<a className="page-button" href={PDF} download>
			Download PDF
		</a>,
	);
	return (
	<div className="resume-page">
		<p className="resume-download">
			<a href={PDF} download>
				Download PDF
			</a>
		</p>
		<ResumeDocument />
	</div>
	);
};

export default ResumeComponent;
