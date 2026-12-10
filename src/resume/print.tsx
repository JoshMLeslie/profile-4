import { createRoot } from 'react-dom/client';
import '../font.css';
import ResumeDocument from './ResumeDocument.tsx';

// Standalone entry for resume-print.html, the page the build prints to PDF. Nothing
// but the document renders, so the print has no site chrome to hide.
createRoot(document.getElementById('resume')!).render(<ResumeDocument />);
