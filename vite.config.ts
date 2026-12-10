import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Versions the PDF link so a deploy isn't hidden behind the CDN's cached copy.
const buildId = (process.env.GITHUB_SHA ?? Date.now().toString(36)).slice(0, 8)

export default defineConfig({
  plugins: [react()],
	define: { __BUILD_ID__: JSON.stringify(buildId) },
	base: "./",
	build: {
		rollupOptions: {
			// resume-print.html is the standalone page scripts/print-resume.ts prints to
			// PDF. Not resume.html: GitHub Pages would serve that for /resume.
			input: { main: 'index.html', resumePrint: 'resume-print.html' },
		},
	},
})
