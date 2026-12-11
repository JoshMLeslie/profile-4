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
 *   CAREER_EXPECT_BUILD=d5cca0b npm run sync:career            # only accept that deploy
 *
 * The snapshot keeps the server's `build` stamp (the resume-mcp commit that
 * served it), so the committed copy says which deploy it came from.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = new URL('../src/data/career.json', import.meta.url);
const SOURCE = process.env.CAREER_CORPUS_URL ?? 'https://joshmleslie.com/mcp/corpus';
const KEYS = ['profile', 'experience', 'projects', 'skills'] as const;

type Corpus = Record<(typeof KEYS)[number], unknown> & { build?: { sha?: string; version?: string } };

const EXPECT = process.env.CAREER_EXPECT_BUILD;

async function fromDir(dir: string): Promise<Corpus> {
	const entries = await Promise.all(
		KEYS.map(async (key) => [key, JSON.parse(await readFile(join(dir, `${key}.json`), 'utf8'))] as const)
	);
	return Object.fromEntries(entries) as Corpus;
}

async function fromServer(url: string): Promise<Corpus> {
	// A never-seen query string skips the CDN's 5-minute copy, so a build right
	// after a server deploy reads that deploy (check the logged build sha).
	const fresh = `${url}${url.includes('?') ? '&' : '?'}fresh=${Date.now()}`;
	const res = await fetch(fresh, {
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
	if (EXPECT && corpus.build?.sha !== EXPECT) {
		throw new Error(`server is on build ${corpus.build?.sha ?? 'unknown'}, expected ${EXPECT}`);
	}
	return corpus;
}

const dir = process.env.CAREER_CORPUS_DIR;
const from = dir ?? SOURCE;
try {
	const corpus = check(dir ? await fromDir(dir) : await fromServer(SOURCE));
	const build = corpus.build ?? { sha: dir ? 'local' : 'unknown' };
	const picked = { build, ...Object.fromEntries(KEYS.map((key) => [key, corpus[key]])) };
	await writeFile(OUT, `${JSON.stringify(picked, null, '\t')}\n`);
	console.log(`career corpus synced from ${from} (build ${build.sha})`);
} catch (error) {
	console.warn(`career corpus NOT synced from ${from} (${(error as Error).message}); building from the committed snapshot`);
}
