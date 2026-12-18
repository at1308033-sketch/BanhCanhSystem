export type CsrfLabMode = 'vulnerable' | 'secured';

export function getCsrfLabMode(): CsrfLabMode | undefined {
  if (typeof window === 'undefined') return undefined;
  const cfg = (window as unknown as { __APP_CONFIG__?: { csrfLabMode?: string } }).__APP_CONFIG__;
  if (cfg?.csrfLabMode === 'vulnerable' || cfg?.csrfLabMode === 'secured') {
    return cfg.csrfLabMode;
  }
  return undefined;
}

export function labFixtureUsername(): string {
  return 'csrf_lab_customer';
}

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

async function fetchCsrfHeader(): Promise<Record<string, string>> {
  const res = await fetch('/__csrf-lab/csrf', {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Không lấy được CSRF token từ backend lab');
  }
  const data = (await res.json()) as { headerName: string; token: string };
  return { [data.headerName || 'X-CSRF-TOKEN']: data.token };
}

export async function labPost(
  route: '/login' | '/logout' | '/json-orders' | '/reset',
  body?: string,
  contentType = 'application/json'
): Promise<Response> {
  const mode = getCsrfLabMode();
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = contentType;
  }
  if (mode === 'secured') {
    Object.assign(headers, await fetchCsrfHeader());
  }
  return fetch(`/__csrf-lab${route}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body,
  });
}

export async function csrfLabFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const path = new URL(input, window.location.origin).pathname.replace(/^.*?\/api(?=\/|$)/, '');
  const method = (init.method || 'GET').toUpperCase();

  if (path === '/health' && method === 'GET') {
    return fetch('/__csrf-lab/info', { credentials: 'same-origin', cache: 'no-store' });
  }

  if (path === '/auth/login' && method === 'POST') {
    return labPost('/login', String(init.body || '{}'), 'application/json');
  }

  if (path === '/auth/me' || (/^\/users\/\d+$/.test(path) && method === 'GET')) {
    return fetch('/__csrf-lab/me', { credentials: 'same-origin', cache: 'no-store' });
  }

  if (path === '/orders' && method === 'POST') {
    return labPost('/json-orders', String(init.body || '{}'), 'application/json');
  }

  if (/^\/orders\/user\/\d+$/.test(path) && method === 'GET') {
    const res = await fetch('/__csrf-lab/order-evidence', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return res;
    const evidence = (await res.json()) as { orders?: Array<Record<string, unknown>> };
    return jsonResponse(evidence.orders || []);
  }

  if (/^\/memberships\/\d+\/vouchers$/.test(path) && method === 'GET') {
    const res = await fetch('/__csrf-lab/order-evidence', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return res;
    const evidence = (await res.json()) as { vouchers?: Array<Record<string, unknown>> };
    const mapped = (evidence.vouchers || []).map((v) => ({
      id: v.id,
      userId: v.user_id ?? v.userId,
      tierId: v.tier_id ?? v.tierId,
      code: v.code,
      discountPercent: Number(v.discount_percent ?? v.discountPercent ?? 0),
      maxDiscount: Number(v.max_discount ?? v.maxDiscount ?? 0),
      minOrderAmount: Number(v.min_order_amount ?? v.minOrderAmount ?? 0),
      status: v.status,
      usedAt: v.used_at ?? v.usedAt,
    }));
    return jsonResponse(mapped);
  }

  const publicCatalog = new Set([
    '/products',
    '/categories',
    '/product-options',
    '/reviews',
    '/promotions',
    '/membership-tiers',
    '/delivery-areas',
  ]);
  if (method === 'GET' && publicCatalog.has(path)) {
    return fetch(`/__csrf-lab/catalog${path}`, { credentials: 'omit', cache: 'no-store' });
  }

  return jsonResponse(
    { error: 'Chế độ csrf-lab chỉ mở đăng nhập, danh mục, đặt hàng thử nghiệm và xem bằng chứng DB.' },
    403
  );
}
