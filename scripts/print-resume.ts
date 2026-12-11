/**
 * Prints the built résumé page (dist/resume-print.html) to dist/josh-leslie-resume.pdf,
 * so the downloadable PDF is generated from the career corpus on every build
 * instead of being uploaded by hand.
 *
 * Serves dist/ on a local port and prints with headless Chrome (what CI has),
 * falling back to Firefox over WebDriver (what the homelab box has). Set
 * RESUME_PDF=skip to build without a browser; the deploy must not.
 *
 *   npm run print:resume
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const OUT = join(DIST, 'josh-leslie-resume.pdf');
const PAGE = '/resume-print.html';
/** A blank or failed render prints a few KB; the real two pages with fonts run ~100 KB. */
const MIN_BYTES = 40_000;

const TYPES: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.otf': 'font/otf',
	'.ttf': 'font/ttf',
	'.woff2': 'font/woff2',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.ico': 'image/x-icon',
};

function serve(): Promise<{ server: Server; url: string }> {
	const server = createServer(async (req, res) => {
		const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
		try {
			const body = await readFile(join(DIST, path));
			res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
			res.end(body);
		} catch {
			res.writeHead(404).end();
		}
	});
	return new Promise((resolve) =>
		server.listen(0, '127.0.0.1', () => {
			const address = server.address();
			const port = typeof address === 'object' && address ? address.port : 0;
			resolve({ server, url: `http://127.0.0.1:${port}${PAGE}` });
		})
	);
}

function which(names: string[]): string | undefined {
	for (const name of names) {
		const found = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' }).stdout.trim();
		if (found) return found;
	}
	return undefined;
}

/**
 * Async on purpose: this process also serves the page Chrome is loading, so a
 * synchronous spawn would block the server and deadlock the print.
 */
function printWithChrome(chrome: string, url: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const proc = spawn(
			chrome,
			[
				'--headless=new',
				'--no-sandbox',
				'--disable-gpu',
				'--no-first-run',
				'--no-pdf-header-footer',
				'--run-all-compositor-stages-before-draw',
				'--virtual-time-budget=10000',
				`--print-to-pdf=${OUT}`,
				url,
			],
			{ stdio: ['ignore', 'ignore', 'pipe'] }
		);
		let stderr = '';
		proc.stderr?.on('data', (chunk) => (stderr += chunk));
		const timer = setTimeout(() => {
			proc.kill('SIGKILL');
			reject(new Error('chrome did not finish printing within 90s'));
		}, 90_000);
		proc.on('exit', (code) => {
			clearTimeout(timer);
			if (code === 0 && existsSync(OUT)) resolve();
			else reject(new Error(`chrome exited ${code}: ${stderr.slice(-2000)}`));
		});
	});
}

/** Firefox prints through WebDriver's print command; the snap ships geckodriver. */
async function printWithFirefox(driver: string, url: string): Promise<void> {
	const port = 40000 + Math.floor(Math.random() * 20000);
	const proc = spawn(driver, ['--port', String(port)], { stdio: 'ignore' });
	const base = `http://127.0.0.1:${port}`;
	const call = async (method: string, path: string, body?: unknown) => {
		const res = await fetch(base + path, {
			method,
			headers: { 'content-type': 'application/json' },
			body: body === undefined ? undefined : JSON.stringify(body),
		});
		return ((await res.json()) as { value: Record<string, unknown> & string }).value;
	};
	let session: string | undefined;
	try {
		for (let i = 0; i < 100; i++) {
			try {
				await fetch(`${base}/status`);
				break;
			} catch {
				await new Promise((r) => setTimeout(r, 200));
			}
		}
		const caps = { 'moz:firefoxOptions': { args: ['-headless'] } };
		session = (await call('POST', '/session', { capabilities: { alwaysMatch: caps } })).sessionId as string;
		await call('POST', `/session/${session}/url`, { url });
		await call('POST', `/session/${session}/execute/async`, {
			script: 'const done = arguments[0]; document.fonts.ready.then(() => done(true));',
			args: [],
		});
		// Page size and margins come from the page's own @page rule.
		const pdf = await call('POST', `/session/${session}/print`, {
			page: { width: 21.59, height: 27.94 },
			margin: { top: 0, bottom: 0, left: 0, right: 0 },
			background: true,
			shrinkToFit: false,
		});
		await writeFile(OUT, Buffer.from(pdf, 'base64'));
	} finally {
		if (session) await call('DELETE', `/session/${session}`).catch(() => undefined);
		proc.kill();
	}
}

if (process.env.RESUME_PDF === 'skip') {
	console.warn('RESUME_PDF=skip: no résumé PDF in this build');
	process.exit(0);
}

const chrome =
	process.env.CHROME_PATH ?? which(['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']);
const gecko = which(['geckodriver', 'firefox.geckodriver']);
if (!chrome && !gecko) {
	console.error('No Chrome or Firefox to print the résumé with. Install one, or set RESUME_PDF=skip for a local build.');
	process.exit(1);
}

const { server, url } = await serve();
try {
	if (chrome) await printWithChrome(chrome, url);
	else await printWithFirefox(gecko as string, url);
	// A render error still prints, just blank; don't ship that.
	const { size } = await stat(OUT);
	if (size < MIN_BYTES) throw new Error(`printed PDF is only ${size} bytes; the résumé likely failed to render`);
	// Each page object carries "/Type /Page"; the page tree is "/Type /Pages".
	const pages = (await readFile(OUT)).toString('latin1').match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
	if (pages > 2) console.warn(`WARNING: the résumé printed to ${pages} pages; trim résumé lines in the corpus or tighten print spacing`);
	console.log(`printed ${url} → dist/josh-leslie-resume.pdf (${pages} pages, ${Math.round(size / 1024)} KB) with ${chrome ? 'Chrome' : 'Firefox'}`);
} finally {
	server.close();
}
