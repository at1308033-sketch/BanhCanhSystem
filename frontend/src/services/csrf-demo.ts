export function getCsrfDemoMode(): 'protected' | undefined {
  const config = (window as unknown as { __APP_CONFIG__?: { csrfDemoMode?: string } }).__APP_CONFIG__;
  return config?.csrfDemoMode === 'protected' ? config.csrfDemoMode : undefined;
}

export function demoUsername(): string { return 'csrf_demo'; }

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
});

export async function demoPost(path: '/login' | '/logout' | '/api/address' | '/api/reset', values: Record<string, string> = {}): Promise<Response> {
  // Session-bound token comes from the server; never derive it from client input.
  const response = await fetch('/__csrf-demo/csrf', { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Không lấy được token. Kiểm tra máy chủ trình diễn.');
  const csrf = await response.json() as { headerName: string; token: string };
  return fetch(`/__csrf-demo${path}`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', [csrf.headerName]: csrf.token },
    body: new URLSearchParams(values),
  });
}

async function profile(): Promise<Response> {
  const response = await fetch('/__csrf-demo/api/address', { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) return response;
  const data = await response.json() as { address: string; id?: number | string };
  if (!data.id) return reply({ error: 'Máy chủ chưa trả hồ sơ từ database' }, 502);
  return reply({ ...data, id: String(data.id) });
}

/** Explicit demo adapter: every unhandled request fails closed, never reaches real APIs. */
export async function csrfDemoFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const path = new URL(input, window.location.origin).pathname.replace(/^.*?\/api(?=\/|$)/, '');
  const method = (init.method || 'GET').toUpperCase();
  if (path === '/health' && method === 'GET') return fetch('/__csrf-demo/info', { cache: 'no-store' });
  if (path === '/auth/login' && method === 'POST') {
    const values = JSON.parse(String(init.body || '{}')) as Record<string, string>;
    const response = await demoPost('/login', { username: values.username || '', password: values.password || '' });
    return response.ok ? profile() : reply({ error: `Tài khoản thử nghiệm: ${demoUsername()} / demo-only` }, response.status);
  }
  const userPath = /^\/users\/(\d+)$/.exec(path);
  if ((path === '/auth/me' || userPath) && ['GET', 'PUT'].includes(method)) {
    const current = await profile();
    if (!current.ok) return current;
    const account = await current.clone().json() as { id: string };
    if (userPath && userPath[1] !== account.id) return reply({ error: 'Chỉ được sửa tài khoản thử nghiệm đã đăng nhập' }, 403);
    if (method === 'GET') return current;
    const values = JSON.parse(String(init.body || '{}')) as { address?: string };
    const saved = await demoPost('/api/address', { address: values.address || '' });
    return saved.ok ? profile() : reply({ error: 'Database từ chối cập nhật địa chỉ' }, saved.status);
  }
  if (method === 'GET' && ['/products', '/categories', '/product-options', '/reviews', '/promotions', '/membership-tiers', '/delivery-areas'].includes(path)) {
    return fetch(`/__csrf-demo/catalog${path}`, { credentials: 'omit', cache: 'no-store' });
  }
  return reply({ error: 'Bản trình diễn chỉ hỗ trợ đăng nhập, đọc và đổi địa chỉ; không tạo đơn hoặc thanh toán thật.' }, 403);
}
