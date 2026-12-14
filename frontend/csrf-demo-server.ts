import express, { type Express } from 'express';

/** Local presentation transport only. Never installs routes on the normal website. */
export function installCsrfDemo(app: Express): 'protected' | undefined {
  const mode = process.env.CSRF_DEMO_MODE;
  if (!mode) return undefined;
  if (process.env.NODE_ENV === 'production') throw new Error('CSRF demo cannot run in production');
  if (mode !== 'protected') throw new Error('Invalid CSRF_DEMO_MODE');
  const target = 'http://127.0.0.1:8080';
  const routes = new Set(['/info', '/csrf', '/login', '/logout', '/api/address', '/api/reset', '/database-proof']);
  const catalog = new Set(['/products', '/categories', '/product-options', '/reviews', '/promotions', '/membership-tiers', '/delivery-areas']);
  app.use('/__csrf-demo', express.raw({ type: () => true, limit: '8kb' }), async (req, res) => {
    // Fixed destination and explicit path allowlist: this is not a general proxy.
    const route = req.path;
    const publicPath = route.startsWith('/catalog/') ? route.slice('/catalog'.length) : '';
    if ((!routes.has(route) && !(req.method === 'GET' && catalog.has(publicPath))) || !['GET', 'POST'].includes(req.method)) {
      res.status(404).json({ error: 'Unknown presentation endpoint' }); return;
    }
    try {
      const headers: Record<string, string> = {};
      for (const name of ['cookie', 'content-type', 'x-csrf-token', 'origin', 'referer']) {
        const value = req.header(name);
        if (value) headers[name] = value;
      }
      const systemRoute: Record<string, string> = {
        '/info': '/info', '/csrf': '/csrf', '/login': '/login', '/logout': '/logout',
        '/api/address': req.method === 'GET' ? '/profile' : '/address', '/api/reset': '/reset', '/database-proof': '/database-proof',
      };
      const upstreamPath = publicPath ? `/api${publicPath}` : `/api/csrf-demo${systemRoute[route]}`;
      const response = await fetch(`${target}${upstreamPath}`, {
        method: req.method, headers, redirect: 'manual',
        body: req.method === 'POST' ? (req.body as Buffer)?.toString('utf8') : undefined,
        signal: AbortSignal.timeout(5000),
      });
      if (route === '/info' && response.ok) {
        const info = await response.clone().json() as { mode?: string; storage?: string };
        if (info.mode !== mode || info.storage !== 'database') {
          res.status(502).json({ error: 'Expected the protected local database backend' }); return;
        }
      }
      res.status(response.status);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
      res.send(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.status(502).json({ error: 'Start the protected local backend first' });
    }
  });
  return mode;
}
