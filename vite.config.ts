import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Versions the PDF link so a deploy isn't hidden behind the CDN's cached copy.
// Taken from the commit, not the clock: the client build and the prerender's
// server build must agree, or the link mismatches on hydration.
function commitId(): string {
	if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA
	try {
		return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim()
	} catch {
		return 'dev'
	}
}
const buildId = commitId().slice(0, 8)

export default defineConfig({
  plugins: [react()],
	define: { __BUILD_ID__: JSON.stringify(buildId) },
	// Absolute, so assets resolve from nested pages like /blog/adp.
	base: "/",
	build: {
		rollupOptions: {
			// resume-print.html is the standalone page scripts/print-resume.ts prints to
			// PDF. Not resume.html: GitHub Pages would serve that for /resume.
			input: { main: 'index.html', resumePrint: 'resume-print.html' },
		},
	},
})
