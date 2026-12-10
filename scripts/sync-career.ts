/**
 * Pulls the career corpus the MCP server serves (joshmleslie.com/mcp) into
 * src/data/career.json, so the generated résumé is built from the same data
 * a bot querying the server sees.
 *
 * The snapshot is committed: if the server can't be reached, the build keeps
 * the last good copy and says so rather than failing the deploy.
 *
 *   npm run sync:career
 *   CAREER_CORPUS_DIR=../resume-mcp/data npm run sync:career   # unmerged corpus
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = new URL('../src/data/career.json', import.meta.url);
const SOURCE = process.env.CAREER_CORPUS_URL ?? 'https://joshmleslie.com/mcp/corpus';
const KEYS = ['profile', 'experience', 'projects', 'skills'] as const;

type Corpus = Record<(typeof KEYS)[number], unknown>;

async function fromDir(dir: string): Promise<Corpus> {
	const entries = await Promise.all(
		KEYS.map(async (key) => [key, JSON.parse(await readFile(join(dir, `${key}.json`), 'utf8'))] as const)
	);
	return Object.fromEntries(entries) as Corpus;
}

async function fromServer(url: string): Promise<Corpus> {
	const res = await fetch(url, {
		headers: { accept: 'application/json' },
		signal: AbortSignal.timeout(15_000),
	});
	if (!res.ok) throw new Error(`${url} answered ${res.status}`);
	return (await res.json()) as Corpus;
}

function check(corpus: Corpus): Corpus {
	for (const key of KEYS) {
		if (corpus[key] == null) throw new Error(`corpus has no "${key}"`);
	}
	if (!Array.isArray(corpus.experience) || corpus.experience.length === 0) {
		throw new Error('corpus has no experience entries');
	}
	// The résumé prints only highlights carrying a `resume` line; a corpus
	// with none would print an empty résumé, so treat it as a bad sync.
	const lines = (corpus.experience as { highlights?: { resume?: string }[] }[]).flatMap(
		(e) => e.highlights ?? []
	);
	if (!lines.some((h) => h.resume)) throw new Error('corpus has no résumé lines');
	return corpus;
}

const dir = process.env.CAREER_CORPUS_DIR;
const from = dir ?? SOURCE;
try {
	const corpus = check(dir ? await fromDir(dir) : await fromServer(SOURCE));
	const picked = Object.fromEntries(KEYS.map((key) => [key, corpus[key]]));
	await writeFile(OUT, `${JSON.stringify(picked, null, '\t')}\n`);
	console.log(`career corpus synced from ${from}`);
} catch (error) {
	console.warn(`career corpus NOT synced from ${from} (${(error as Error).message}); building from the committed snapshot`);
}
