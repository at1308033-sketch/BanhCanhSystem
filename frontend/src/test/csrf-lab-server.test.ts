// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express, { type Express } from 'express';
import http from 'http';
import { installCsrfLab } from '../../csrf-lab-server';

async function listenLocal(app: Express): Promise<{ server: http.Server; port: number }> {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', () => resolve());
    server.once('error', reject);
  });
  const addr = server.address() as { port: number };
  return { server, port: addr.port };
}

describe('csrf-lab express transport', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.CSRF_LAB_MODE;
    delete process.env.CSRF_LAB_BACKEND_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('does not mount routes when CSRF_LAB_MODE is unset and rejects production mode', () => {
    const app = express();
    expect(installCsrfLab(app)).toBeUndefined();

    process.env.CSRF_LAB_MODE = 'secured';
    process.env.NODE_ENV = 'production';
    expect(() => installCsrfLab(app)).toThrow(/production/);
  });

  it('rejects non-loopback backend URLs and mismatched backend mode', async () => {
    process.env.CSRF_LAB_MODE = 'secured';
    process.env.NODE_ENV = 'test';
    process.env.CSRF_LAB_BACKEND_URL = 'https://evil.example';
    expect(() => installCsrfLab(express())).toThrow(/loopback/);

    process.env.CSRF_LAB_BACKEND_URL = 'http://127.0.0.1:8080';
    const app = express();
    expect(installCsrfLab(app)).toBe('secured');

    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ mode: 'vulnerable' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    ) as unknown as typeof fetch;

    const { server, port } = await listenLocal(app);
    try {
      const res = await originalFetch(`http://127.0.0.1:${port}/__csrf-lab/info`);
      expect(res.status).toBe(502);
      expect(await res.text()).toContain('does not match');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('forwards Set-Cookie and X-CSRF-TOKEN while rejecting unknown paths', async () => {
    process.env.CSRF_LAB_MODE = 'secured';
    process.env.NODE_ENV = 'test';
    const app = express();
    installCsrfLab(app);

    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': 'CSRFLAB_SESSION=abc; Path=/; HttpOnly; SameSite=Strict',
        },
      })
    );
    global.fetch = upstream as unknown as typeof fetch;

    const { server, port } = await listenLocal(app);
    try {
      const postRes = await originalFetch(`http://127.0.0.1:${port}/__csrf-lab/json-orders`, {
        method: 'POST',
        headers: {
          Cookie: 'CSRFLAB_SESSION=abc',
          'X-CSRF-TOKEN': 'tok-1',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ customerName: 'Test' }),
      });

      expect(postRes.status).toBe(200);
      expect(postRes.headers.get('set-cookie')).toContain('SameSite=Strict');
      expect(upstream.mock.calls[0][0]).toBe('http://127.0.0.1:8080/api/orders');
      expect((upstream.mock.calls[0][1] as { headers: Record<string, string> }).headers['x-csrf-token']).toBe('tok-1');

      const blocked = await originalFetch(`http://127.0.0.1:${port}/__csrf-lab/admin-secret`, {
        method: 'GET',
      });
      expect(blocked.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
