# joshmleslie.com refresh: build plan

Build the round-7 "subway trunk" design into profile-4 (`~/repos/profile-4`, Vite 6 + React 19 + react-router 7.2 + TypeScript, GitHub Pages behind Cloudflare).

**References:**

- The rail: `~/design/triui-site-refresh/r7/proto-{dark,light}.html` and its generator `/tmp/r7-gen/gen.py` (palettes, sizes, rail geometry).
- The About header: `a/about-*.html`.
- The games page: `b/games-*.html`.
- The design brief: `BRIEF-2.md`.

The plan went through two rounds of adversarial review on 2026-12-13.

## Decisions already made (Josh)

- **The sidebar is a subway rail with one trunk.**
  - **Top, pinned:** About, Résumé, and Calendar are stations.
  - **Middle, scrolls:** the sections Games, Case Studies, Jobs, Volunteering, and External Links. Each is a station with a count and a collapsible sub-rail of items.
  - **Bottom, pinned:** a Contact station with an always-open sub-rail (phone, email), then the MCP stop.
- **One section open at a time.** Contact is outside the accordion.
- **Whole-row targets.** Each row is the click target, not just its dot.
- **One "you are here" marker:** a silver subway-car pill. No pointer arrow, and no special ring on the MCP stop.
- **The car tracks the URL.** It travels along the rail between stops and into and out of sub-rails.
- **Sequenced motion.** The car finishes riding to the target section's station, then the accordion swaps, then the car rides into the new loop. The two never move at the same time.
- **Defaults:** on About, Jobs is open; on /games, Games is open.
- **Games is a section.** Its first stop is "All" (the `/games` index), then one stop per game. A game stop shows a "Now loading…" screen with the game's title art, then opens the game in a new tab after a short delay.
- **Page stations close the open section.** Clicking About, Résumé, or Calendar closes whatever section is open once the car arrives. On a direct load of `/`, Jobs still opens by default.
- **Typography and color:** Futura and EB Garamond stay. The palette comes from the r7 generator. Rails and labels use the blue accent; the car is silver.
- **/games index page.** Gravediner is the first card. The rail links to /games, never straight to a game.
- **Keep the career pipeline intact:** the corpus sync with its build-sha pin, the corpus-derived role lists and contact details, and the generated /resume plus its CI-printed PDF.
- **MCP and SEO.** Keep the MCP callout and corpus endpoint visible and linked, and improve SEO/AEO.
- **Ship on a branch,** `site-refresh`, merged to main when Josh approves. Personal repo: no PR. Phase 1 merges as soon as it is ready, since it fixes the live 404s and tests the Pages file naming on a small change; `/games` stays out of its routes and sitemap until the page exists.

## Facts already verified (2026-12-13)

- **Routing.** `main.tsx` uses BrowserRouter. Routes: `/` (About), `/about` (redirects to `/`), `/calendar`, `/resume`, `/blog/:blogName`, `/case-study/:caseName`, and `*`. All routes live in `main.tsx`; `<App>` alone renders only the sidebar and an `<Outlet>`.
- **Live SPA routes return 404.** GitHub Pages answers `/resume` and `/games` with HTTP 404; `public/404.html` bounces through sessionStorage to `/`, and `App.tsx` then navigates back in an effect.
- **Case-study URLs already break.** `/case-study/driverless-2017` returns 301 to `/case-study/driverless-2017/`, which is a 404, because `public/case-study/<slug>/` is a real folder.
- **`/resume-print` returns 200.** It's the print source page, a duplicate résumé with no site chrome.
- **`vite.config.ts`:**
  - `base: "./"`.
  - Inputs are `index.html` and `resume-print.html`. `resume.html` is avoided because Pages would serve it for `/resume`.
  - `__BUILD_ID__` comes from `GITHUB_SHA`, or `Date.now()` locally.
- **Vite empties `outDir` when it sits inside the project root** (`resolveEmptyOutDir`).
- **`vite preview` doesn't behave like Pages.** It serves `foo.html` for `/foo` and falls back to `index.html` for anything else, so it can't catch Pages-only failures.
- **Two Workers share the domain; neither covers `/games`.** `/games/gravediner*` is its own Cloudflare Worker (`~/repos/gravediner/deploy/joshmleslie`, `www` host only), and `/mcp*` is the resume-mcp Worker. `/games` itself falls through to Pages. `CNAME` is `www.joshmleslie.com`.
- **Runtime data.**
  - Blog and case-study pages fetch their JSON in `useEffect` and start with `loading = true`, so the h1 reads "Loading" and the body is empty until the fetch lands (`BlogLayout.tsx:27, 84-92`; `CaseStudy.tsx` is the same).
  - Case-study paths appear only at `CaseStudy.tsx:74` and `:107`.
- **Calendar.** `Calendar.tsx` renders Calendly's `<script>` tag inline.
- **Mobile.**
  - Detected by UA sniffing: `is-mobile` adds `body.mobile` at module scope in `main.tsx`, and `useMobile` reads `document.body` during render.
  - The mobile overlay starts `open` and an effect closes it on any route but `/`.
- **About** renders 25 `<h1>`s from HelloScroller.
- **Where the rail's data comes from.**
  - Jobs and Volunteering: `src/career/sidebar.ts`, derived from the corpus. Ace Makerspace and OSMS appear in both lists with the same URL (`/blog/amt`, `/blog/osms`).
  - Case Studies: `src/data/sidebar/sidebar-data.json`.
  - External links: `sidebar-external-links.json`.
- **Deploy.** `.github/workflows/deploy.yml` runs on push to main: lint, then build (prebuild syncs the corpus, build prints the PDF with Chrome), then `gh-pages -d dist`.
- **Missing metadata.** No meta description, OG tags, JSON-LD, robots.txt, sitemap.xml, or llms.txt.
- **react-router 7.2.0 exports `StaticRouter`.**

## Phases

Each phase is one or more commits on `site-refresh` and leaves the site building.

### 1. Real pages, metadata, and one markup for every width

1. **Shared routes.** Move the route tree into `src/routes.tsx`, used by both `main.tsx` and `src/entry-server.tsx`.
2. **Drop UA sniffing.**
   - `is-mobile` and `useMobile` go. The sidebar renders one markup, and media queries (breakpoint about 760px) pick the layout.
   - The mobile overlay's open state starts from the URL during render: `useState(() => pathname === '/' ? 'open' : 'close')`. An effect closes it only after later navigations.
   - The closed overlay is hidden with `visibility: hidden` inside the media query, never with state-driven `inert` or `aria-hidden`. That way the desktop rail never goes inert, and resizing never leaves it hidden.
   - The Menu button keeps `aria-expanded`; it is `display: none` on desktop.
3. **Base path.** Set `base: '/'`, so assets resolve from nested routes.
4. **Build-time render.**
   - `src/entry-server.tsx` renders the shared routes for a URL with `StaticRouter` and `renderToString`.
   - The build order is:

     ```bash
     tsc -b && vite build && vite build --ssr src/entry-server.tsx --outDir dist-ssr && tsx scripts/prerender.ts && npm run print:resume
     ```

   - `dist-ssr/` sits outside `dist`, is gitignored, and is never published.
   - One `BUILD_ID` env var, set before both builds, feeds `__BUILD_ID__`, so the PDF link matches between the server HTML and the client.
5. **Routes and file names.**
   - **Where the list comes from:** the rail model (phase 2 makes it the single source; until then, the same data it will read).
   - **Phase 1 routes:** `/`, `/resume`, `/calendar`, every `/blog/<slug>`, and every `/case-study/<slug>`. `/games` joins in phase 4, along with its page.
   - **File names:** flat, like `dist/resume.html` and `dist/blog/adp.html`, so Pages serves 200 with no trailing-slash redirect.
   - **`/about`:** a stub with a canonical link to `/` and a meta refresh.
6. **Move the case-study assets.**
   - They move from `public/case-study/<slug>/` to `public/case-study-assets/<slug>/` (`CaseStudy.tsx:74, :107`, and the prerender's read path), so no folder shares a name with a route.
   - The current `/case-study/<slug>/image/*` URLs stop working. That loss is accepted; keeping copies at both paths would duplicate data.
7. **Content in the HTML.**
   - The prerender reads each blog or case-study JSON from `public/` and inlines it as `<script type="application/json" id="initial-data">`, with `<` escaped as `<`.
   - `main.tsx` reads that tag once into a module-level map keyed by pathname, before `hydrateRoot`.
   - The components start both their data and `loading` from the map when the slug matches, and fetch otherwise. Matching the slug keeps the next post from reusing the last one's data.
8. **Hydration.**
   - The client calls `hydrateRoot` with an `onRecoverableError` that sets `data-hydration-error` on `<html>`, so a silent mismatch becomes checkable.
   - The fallback, if hydration proves fragile, is `createRoot` over the prerendered markup.
9. **Calendar.** The server renders a placeholder. The widget mounts in `useEffect` and calls `Calendly.initInlineWidget` if the script is already loaded.
10. **Head data** (`src/seo/head.ts`).
    - Per-route title, description, canonical, OG, and Twitter card. Canonicals use `https://www.joshmleslie.com`.
    - On `/`: a JSON-LD `Person` built from the corpus profile (name, URL, `sameAs` links, current role).
    - `<link rel="alternate" type="application/json" href="/mcp/corpus">`.
    - Applied at prerender and again in an effect on every route change.
11. **`/resume-print`** gets `noindex` and a canonical link to `/resume`, and stays out of the sitemap.
12. **Generated files.**
    - `robots.txt`: allow all, plus the sitemap line.
    - `sitemap.xml`: the route list, `www` host.
    - `llms.txt`: from the corpus, a one-paragraph summary plus links to `/mcp`, `/mcp/corpus`, `/resume`, and the PDF.
13. **Keep `404.html`** for unknown paths. The bounce it causes is a `replace` navigation during startup, and it must not count as a click (see phase 3).
14. **`scripts/check-dist.ts`** fails the build if:
    - any route lacks `dist/<route>.html`;
    - any route also has a `dist/<route>/` folder;
    - any internal rail href isn't on the route list;
    - `dist/josh-leslie-resume.pdf` is missing after the whole build.

### 2. Rail data and markup

1. **Data model** (`src/rail/model.ts`): one typed model with `pages`, `sections` (each with items), `contact`, and `mcp`.
   - It reads `career/sidebar.ts` (Jobs, Volunteering), the case-study list, the external-links JSON, and a new `src/data/games.json`.
   - Items carry `href`, `label`, an optional `date`, and `kind`. An `internal` item is a router link the car can stop at. An `external` item opens a new tab or does a full page load, and the car never parks there.
   - The model is also the source of the prerender route list.
   - **Games section:** "All" → `/games`, then one internal stop per game at `/games?play=<slug>`. A query string, not a path: a `/games/<slug>` path would sit under the Gravediner Worker's prefix, and a `dist/games/` folder would collide with `dist/games.html`.
2. **Locating the car** (`src/rail/locate.ts`): map a pathname plus the `play` query to a stop during render, so the server and client agree.
   - **Duplicated stops** (Ace Makerspace, OSMS): prefer the open section, then the section the click came from (router `state`), then the first match. The first render always uses the first match.
   - **Unknown routes:** the car parks nowhere and is hidden.
3. **Open section.**
   - On a direct load it comes from the URL during render: the current stop's section, or the page default (Jobs on `/`, Games on `/games`).
   - After that, it is client state.
4. **Markup** (`src/rail/Rail.tsx`, `rail.scss`).
   - Every internal item is a real `<Link>` spanning the whole row, so cmd-click works and crawlers see the links. The active row carries `aria-current="page"`, in the prerendered HTML too.
   - Each section header is one `<button aria-expanded aria-controls>` covering the row, with the visible +/− inside it.
   - Closed sub-rails stay in the DOM with `inert`, and get `hidden` once their height animation ends. Their links stay in the HTML, out of the tab order.
   - External items are `<a target="_blank" rel="noopener">`; the Contact and MCP rows are plain anchors.
   - Rail lines are SVG sized from measured geometry (phase 3), drawn under the rows. Station and item dots render in the rows, so they never drift from the text.
5. **Replace the old sidebar.** The rail replaces `SidebarDesktopComponent`. `CollapseList` and `react-animate-height` go once nothing uses them.

### 3. The car and the accordion

A small engine in `src/rail/train.ts` on the Web Animations API, with no new dependencies. The car element is `aria-hidden`.

1. **Geometry.**
   - Measure each row's dot center relative to the rail container.
   - Re-measure on a `ResizeObserver`, on `document.fonts.ready`, and after each swap.
   - The trunk's and loop's x positions come from CSS custom properties, so CSS and the engine share one source.
2. **Rail graph and legs.** Nodes are the trunk stations plus each section's loop (out at 45°, down, back at 45°). A trip from A to B is a list of legs:
   1. Out of A's loop to its section station, if A is in a loop.
   2. Along the trunk to B's section station.
   3. A **swap**, when B's section isn't open.
   4. Into B's loop to B.

   Within one section, the trunk leg is skipped.
3. **Section toggles.** Opening another section, or collapsing the open one with its own header, while the car is inside the open loop:
   - The car first rides out to that loop's station, then the swap runs.
   - The car stays parked on that station: you are still "in Jobs".
   - **Trips to a page station** (About, Résumé, Calendar): the car rides out and up the trunk to the page station, then the open section collapses. The pinned top block doesn't move, so the car needn't ride along.
4. **Motion.**
   - Constant speed, about 0.9 px/ms, with each leg at least 120ms. If a whole trip would exceed about 900ms, the speed rises to fit.
   - The car is animated with `transform` keyframes at each vertex, with offsets proportional to segment length.
   - Paired keyframes (two at the same offset) at each vertex turn the car sharply instead of rotating it across the whole segment.
5. **Swap.**
   - The closing and opening sections animate height together (about 240ms) while the car waits.
   - If the car's station moves during the swap, the car animates from the station's before-y to its after-y, with the same timing and easing. The after-y accounts for the clamped `scrollTop`.
   - The scroller sets `overflow-anchor: none`, so the browser doesn't move `scrollTop` during a swap.
6. **Scrolling.**
   - The car sits in an overlay over the rail.
   - **Clipping.** When the car's stop is in the middle region, the overlay is clipped to that region, and the car is hidden while its stop is scrolled out of view. Otherwise it is clipped to the whole rail.
   - **Parked.** Middle-region positions subtract `scrollTop`, updated by a passive scroll listener on the next animation frame.
   - **Starting a trip.** If the target row is out of view, scroll it into view instantly, then start.
   - **Scrolling mid-trip** takes the interrupt path.
7. **Interruptions.** On a new target or a scroll mid-trip:
   - let an in-progress swap finish;
   - read the car's point from the running animation's progress, cancel, and replan from the nearest point on the graph.
8. **When it doesn't animate.**
   - **Reduced motion:** no travel and no height animation; the car and the sections snap.
   - **First load,** and `replace` navigations during startup (the 404 bounce): no animation.
   - **A hidden page:** no animation.
   - **Back and forward** animate like clicks.
9. **A pure-function check.** `scripts/check-rail.ts` uses tsx and `node:assert` (no test framework) to check leg planning for:
   - page → item;
   - item → item across sections;
   - item → item within a section;
   - collapse with the car inside;
   - duplicated stops on first render and after a click;
   - an interrupted trip.

### 4. Pages and surface

1. **Palette and type scale.** The r7 generator's dark and light palettes become CSS custom properties, keyed on `prefers-color-scheme`.
2. **About header, from A.**
   - The name in small Futura caps, as the page's only `<h1>`.
   - The voice switcher as a thin pill on the same line.
   - The italic Garamond greeting; HelloScroller's lines become non-heading elements.
   - The pause control and the round headshot in the left margin.
3. **`/games`, from B.**
   - A card grid of `games.json` with quiet dashed "More to come" slots.
   - The Gravediner card. Its Play is a plain `<a href="/games/gravediner/">` (the Worker route; keep the trailing slash, since the no-slash form redirects), not a router link.
     - **Art:** `public/image/games/gravediner-square.png` (1200×1200, title stacked) on the card; `gravediner-wide.png` (1600×900) as the og:image for `/games`. They are copies of `~/repos/gravediner/art/cover/cover-{square,wide}.png`, where the SVG sources live; re-copy if the art changes. Site assets must never live under `/games/gravediner*`, which the Worker claims.
     - **Copy:** the game's own opening line, "A diner on cemetery land, open dusk to dawn. The living come in for pancakes, and the dead come in for the one meal they died missing."
     - **Card palette:** night navy `#0b0d1a`, title gold `#e0b84a`, teal `#1f5a5a`, cream `#e9e2cc`, neon pink `#ff5ea8`.
     - **No spoilers:** nothing on the page says where in-game things turn up (which plot or dig).
   - `/games` joins the route list and the sitemap in this phase.
4. **Game launch screen** (`/games?play=<slug>`).
   - The content area shows "Now loading…" over the game's square title art. After the car arrives, a short delay (under a second), then `window.open(url, '_blank', 'noopener')`.
   - The delay stays short because browsers only let a page open a tab shortly after a click; past that, Safari and Firefox block it as a popup.
   - The screen always shows a visible "Play Gravediner →" link. It is the fallback when the tab is blocked, and after the tab opens the screen reads "Opened in a new tab" with the same link.
   - A direct load or a reload of the URL has no click behind it, so nothing opens on its own; the screen shows the art and the link.
5. **Other pages** (Résumé, Calendar, blog, case study) take the new surface colors and type scale with no layout changes. The résumé print stylesheet is untouched.

### 5. Mobile drawer

- The phase 1 overlay is restyled as the rail in a drawer, opened by a visible Menu button.
- On a tap, the car makes its trip, then the drawer closes, then the page shows.

### 6. Gravediner back link (separate repo)

- A small "← joshmleslie.com/games" link on Gravediner's start screen, in `~/repos/gravediner`.
- It ships after the site's `/games` page is live.

## Verification

- **Each phase:** `nice npx tsc -b`, `nice npm run lint`, and `nice npx tsx scripts/check-rail.ts` once it exists.
- **Full build:** `nice npm run build`, including the corpus sync, the local Firefox print, and `check-dist.ts`. The PDF must be at least 40,000 bytes and 2 pages.
- **Prerendered content.** For a blog page and a case study, grep `dist` for a sentence from the body inside `<div id="root">`, not just for the inlined JSON. The title, description, and canonical must be in each route's head, and the JSON-LD must be on `/`.
- **Rendering.** `~/.claude/bin/firefox-shot`, one at a time under `nice`:
  - **Screenshots** in dark and light at 1440 and 390 wide, on `/`, `/resume`, `/calendar`, `/blog/adp`, and `/case-study/driverless-2017` (plus `/games` from phase 4).
  - **`--eval` checks:** `data-hydration-error` is absent; the Calendly iframe exists on `/calendar`.
- **Interaction.**
  - Hit-test rows with `document.elementFromPoint`. Script `.click()` skips hit-testing and once hid a broken prototype.
  - Take mid-trip screenshots with `--settle` for About → ADP, ADP → Driverless NYC, and ADP → OSMS (Volunteering), plus a parked car after scrolling the middle region.
- **Preview for Josh.** `vite preview` behind a Cloudflare quick tunnel. It can't reproduce Pages' file rules; `check-dist.ts` covers those.
- **After each merge to main and deploy:**
  - `curl -sI` returns 200 for each route on `www.joshmleslie.com`, with no redirects.
  - `/mcp/corpus` still returns `x-career-build`.
  - `/games/gravediner/` is still served by its Worker.
  - The PDF link resolves.

## Risks

- **Pages' rule for `foo.html` beside a folder `foo/` without an index** is untested. Moving the case-study assets and the dist check avoid relying on it.
- **Hydration mismatches** from anything that reads `window`, `document`, or the clock during render: DialectSwitcher, HelloScroller. The `data-hydration-error` check catches them.

