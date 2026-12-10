import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
	base: "./",
	build: {
		rollupOptions: {
			// resume.html is the standalone page scripts/print-resume.ts prints to PDF.
			input: { main: 'index.html', resume: 'resume.html' },
		},
	},
})
