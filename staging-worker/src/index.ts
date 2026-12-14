/*
 * Serves staging.joshmleslie.com. The deploy workflow publishes the staging branch's build to
 * gh-pages under /staging/, next to prod at the root; this maps every staging path onto that
 * folder. It rewrites rather than redirects, so the build's root-absolute asset paths resolve.
 *
 * Staging is kept out of search: robots.txt disallows everything and every response is noindex.
 * Its canonicals already point at www, so nothing here competes with prod.
 */

const PROD = 'https://www.joshmleslie.com';
const STAGING_HOST = 'staging.joshmleslie.com';
const FOLDER = '/staging';

// Marks this Worker's own fetches, so the prod-host redirect below can never catch them.
const PROXY_HEADER = 'x-joshmleslie-staging';

const ROBOTS = 'User-agent: *\nDisallow: /\n';

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.hostname !== STAGING_HOST) return fromProdHost(req, url);
    if (url.pathname === '/robots.txt') return staged(new Response(ROBOTS, { headers: { 'content-type': 'text/plain' } }));

    const res = await upstream(req, `${url.pathname}${url.search}`);
    // Pages answers a missing path with prod's 404 page; show staging's own.
    if (res.status === 404 && req.method === 'GET') {
      const page = await upstream(req, '/404.html');
      if (page.ok) return staged(new Response(page.body, { status: 404, headers: page.headers }));
    }
    const out = staged(new Response(res.body, res));
    // A redirect from Pages points into the /staging/ folder on the prod host; map it back.
    const loc = res.headers.get('location');
    const prefix = `${PROD}${FOLDER}`;
    if (loc?.startsWith(prefix)) out.headers.set('location', `${url.origin}${loc.slice(prefix.length)}`);
    return out;
  },
};

function upstream(req: Request, path: string): Promise<Response> {
  const headers = new Headers(req.headers);
  headers.set(PROXY_HEADER, '1');
  return fetch(new Request(`${PROD}${FOLDER}${path}`, { method: req.method, headers, redirect: 'manual' }), { cache: 'no-store' });
}

// Staging changes on every push, so browsers check back each time.
function staged(res: Response): Response {
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  res.headers.set('cache-control', 'no-cache');
  return res;
}

/** The prod host's /staging/ folder: this Worker's own fetches pass; people go to the staging host. */
function fromProdHost(req: Request, url: URL): Promise<Response> | Response {
  const inFolder = url.pathname === FOLDER || url.pathname.startsWith(`${FOLDER}/`);
  if (!inFolder || req.headers.has(PROXY_HEADER)) return fetch(req);
  const rest = url.pathname.slice(FOLDER.length) || '/';
  return Response.redirect(`https://${STAGING_HOST}${rest}${url.search}`, 302);
}
