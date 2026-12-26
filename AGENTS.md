# AGENTS.md

joshmleslie.com. The README is still Vite's template; the site's design and pipeline are in [docs/site-refresh-plan.md](docs/site-refresh-plan.md). This repo is public.

- **Career facts live in resume-mcp,** never here. The build syncs its corpus and generates `/resume` and the PDF from it
- **Keep what makes the site readable to machines:** the prerender, the MCP callout, and `scripts/check-dist.ts`, which checks the build
- **`/games` cards are in `src/data/games.json`.** The games are in their own repo
- **Small changes go to `staging`;** larger ones start on a feature branch. Check at staging.joshmleslie.com, then fast-forward `main`. No PRs
- **A production deploy republishes `/staging/` too,** copied across as it was
