import express, { type Express } from 'express';

export type CsrfLabMode = 'vulnerable' | 'secured';

/**
 * Controlled local-only transport for the CSRF Lab UI.
 * Never mounts routes in production or outside explicit allowlisted paths.
 */
export function installCsrfLab(app: Express): CsrfLabMode | undefined {
  const mode = process.env.CSRF_LAB_MODE;
  if (!mode) return undefined;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CSRF lab cannot run when NODE_ENV=production');
  }
  if (mode !== 'vulnerable' && mode !== 'secured') {
    throw new Error(`Invalid CSRF_LAB_MODE: ${mode}`);
  }

  const target = process.env.CSRF_LAB_BACKEND_URL || 'http://127.0.0.1:8080';
  const parsedTarget = new URL(target);
  if (parsedTarget.hostname !== '127.0.0.1' && parsedTarget.hostname !== 'localhost') {
    throw new Error('CSRF_LAB_BACKEND_URL must target local loopback only');
  }

  const labRoutes = new Set([
    '/info',
    '/csrf',
    '/login',
    '/logout',
    '/me',
    '/orders',
    '/json-orders',
    '/order-evidence',
    '/reset',
  ]);
  const publicCatalog = new Set([
    '/products',
    '/categories',
    '/product-options',
    '/reviews',
    '/promotions',
    '/membership-tiers',
    '/delivery-areas',
  ]);

  app.use('/__csrf-lab', express.raw({ type: () => true, limit: '16kb' }), async (req, res) => {
    const route = req.path;
    const catalogPath = route.startsWith('/catalog/') ? route.slice('/catalog'.length) : '';
    const isAllowedCatalog = req.method === 'GET' && publicCatalog.has(catalogPath);
    if ((!labRoutes.has(route) && !isAllowedCatalog) || !['GET', 'POST'].includes(req.method)) {
      res.status(404).json({ error: 'Unknown csrf-lab endpoint' });
      return;
    }

    try {
      const headers: Record<string, string> = {};
      for (const name of ['cookie', 'content-type', 'x-csrf-token', 'origin', 'referer']) {
        const value = req.header(name);
        if (value) headers[name] = value;
      }

      const upstreamPath = catalogPath
        ? `/api${catalogPath}`
        : route === '/json-orders'
          ? '/api/orders'
          : `/api/csrf-lab${route}`;

      const response = await fetch(`${target.replace(/\/+$/, '')}${upstreamPath}`, {
        method: req.method,
        headers,
        redirect: 'manual',
        body: req.method === 'POST' ? (req.body as Buffer)?.toString('utf8') : undefined,
        signal: AbortSignal.timeout(5000),
      });

      if (route === '/info' && response.ok) {
        const info = (await response.clone().json()) as { mode?: string };
        if (info.mode !== mode) {
          res.status(502).json({
            error: `Backend mode (${info.mode}) does not match frontend CSRF_LAB_MODE (${mode})`,
          });
          return;
        }
      }

      res.status(response.status);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
      const setCookies = response.headers.getSetCookie();
      if (setCookies.length) {
        res.setHeader('Set-Cookie', setCookies);
      }
      res.send(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.status(502).json({ error: 'Unable to reach local csrf-lab backend' });
    }
  });

  return mode;
}
