# CSRF Security Verification Report (BanhCanhSystem)

Assessment Date: 2026-12-20 (updated with JDK 21 backend run verification)  
Target Scope: Localhost workspace (`BanhCanhSystem-CSRF`), comparing the main JWT Bearer flow with the isolated `csrf-lab` Cookie/Session profile (`vulnerable` and `secured` modes)  
External Targets: Excluded (localhost-only verification on `127.0.0.1` and `localhost`)

---

## 1. Executive Summary

This verification evaluates Cross-Site Request Forgery (CSRF) exposure across **BanhCanhSystem**, comparing the production Stateless JWT architecture against the isolated `csrf-lab` Cookie/Session lab profile.

### Final Verdicts

| Architecture / Mode | Verdict | Summary of Findings |
| :--- | :--- | :--- |
| Main Application (JWT Bearer) | **BLOCKED** | Uses `SessionCreationPolicy.STATELESS` with `Authorization: Bearer <token>` read from `localStorage` (`banhcanh_token`). `frontend/src/services/api.ts` sets `credentials: 'omit'` on all requests, and `SecurityConfig` sets CORS `allowCredentials=false`. |
| Isolated `csrf-lab` (`vulnerable` mode) | **VULNERABLE** | Uses `HttpSession` cookie authentication (`CSRFLAB_SESSION`, `HttpOnly=true`, `SameSite=Lax`, `Secure=false`) with `http.csrf(csrf -> csrf.disable())`. An authenticated `application/x-www-form-urlencoded` `POST /__csrf-lab/orders` request without `X-CSRF-TOKEN` returned **HTTP 200 OK**, persisted order `BCH000002` (`total_amount=85000.0`), and consumed voucher `LAB-VOUCHER-20` (`status='used'`). |
| Isolated `csrf-lab` (`secured` mode) | **PROTECTED (PASSED)** | Enforces `HttpSessionCsrfTokenRepository` + `CsrfTokenRequestAttributeHandler`, rotates session ID and CSRF token on login, sets `CSRFLAB_SESSION` to `SameSite=Strict; HttpOnly`, sets `server.servlet.session.timeout=30m`, and keeps CORS `allowCredentials=false`. Form `POST` requests with missing or invalid `X-CSRF-TOKEN` returned **HTTP 403 Forbidden** with zero database writes, while valid UI checkout with a session-bound token returned **HTTP 200 OK**. |

---

## 2. Application Architecture

### 2.1 Main Production Flow (Stateless JWT Bearer)

Backend entry and security chain live in `backend/src/main/java/com/example/banhcanh/BanhCanhCaLocApplication.java` and `backend/src/main/java/com/example/banhcanh/config/SecurityConfig.java` (`@Order(100)`). `SecurityConfig` sets `SessionCreationPolicy.STATELESS`, sets `config.setAllowCredentials(false)`, and disables Spring Security CSRF because `JwtAuthenticationFilter` accepts only explicit `Authorization: Bearer <token>` headers while checking `userId`, `isActive`, and `tokenVersion` (`tv`) against PostgreSQL.

Frontend requests run through `frontend/server.ts` and `frontend/src/services/api.ts`, where `apiFetch` forces `credentials: 'omit'` even on same-origin calls and reads `banhcanh_token` from `localStorage`.

Order endpoints (`OrderController.java`): `POST /api/orders` is `permitAll` and accepts JSON `@RequestBody` (dine-in orders require admin role inside `OrderController`); `GET /api/orders` (`ADMIN`, `SUPER_ADMIN`, `DRIVER`), `GET /api/orders/{id}` and `GET /api/orders/user/{userId}` (authenticated with controller ownership checks), `GET /api/orders/stats` (`ADMIN`, `SUPER_ADMIN`), `PUT /api/orders/{id}/status` (authenticated), `PUT /api/orders/{id}/progress` and `PUT /api/orders/{id}/assign-driver/{driverId}` (`ADMIN`, `SUPER_ADMIN`).

### 2.2 Isolated `csrf-lab` Flow (`@Profile("csrf-lab")`)

1. `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabEnvironmentGuard.java` (`EnvironmentPostProcessor`) runs before `DataSource` and JPA initialization. It rejects deployment profiles (`prod`, `production`, `railway`, `render`, `staging`), requires `server.address=127.0.0.1`, requires unset `DATABASE_URL`, requires `org.h2.Driver` with local H2 URL `jdbc:h2:(file:./.local/csrf-lab...|mem:csrf-lab-...)`, forbids wildcard `*` in `csrf.lab.allowed-origins`, forbids `SameSite=None` without `secure=true` or in `secured` mode, and disables demo seeding, mock MoMo, mail, and S3.
2. `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabSecurity.java` (`@Order(1)`) matches `/api/csrf-lab/**` and `/api/orders`, uses `SessionCreationPolicy.IF_REQUIRED` with `CSRFLAB_SESSION` (`HttpOnly=true`), disables `CsrfFilter` in `vulnerable` mode, and enables `HttpSessionCsrfTokenRepository` + `CsrfTokenRequestAttributeHandler` in `secured` mode returning HTTP `403` JSON on rejection.
3. `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabController.java` exposes `/info`, `/csrf`, `/login` (with `request.changeSessionId()` and CSRF token rotation in `secured` mode), `/logout`, `/me`, `/orders` (`application/x-www-form-urlencoded` delegated to `OrderController#createOrder`), `/order-evidence`, and `/reset`.
4. `frontend/csrf-lab-server.ts` mounts `/__csrf-lab/*` when `NODE_ENV !== 'production'` and targets local loopback `CSRF_LAB_BACKEND_URL`; `frontend/src/services/csrf-lab.ts` sends `credentials: 'same-origin'` and fetches `X-CSRF-TOKEN` from `GET /__csrf-lab/csrf` before `POST` calls when `mode === 'secured'`.

---

## 3. Test Environment

| Component | Configuration / Details |
| :--- | :--- |
| Runtime Environment | JDK 21 (`eclipse_adoptium-21-amd64`), Maven Wrapper (`backend/mvnw.cmd`), Node.js / npm (`tsx`, `vite`, `express`, `esbuild`, `typescript`, `vitest`) |
| Vulnerable Lab Instance | Frontend `http://127.0.0.1:3000`, Backend `http://127.0.0.1:8080` (`CSRF_LAB_MODE=vulnerable`, `cookieSameSite=Lax`, `cookieHttpOnly=true`, `cookieSecure=false`, `csrfProtection=false`) |
| Secured Lab Instance | Frontend `http://127.0.0.1:3001`, Backend `http://127.0.0.1:8081` (`CSRF_LAB_MODE=secured`, `cookieSameSite=Strict`, `cookieHttpOnly=true`, `cookieSecure=false`, `csrfProtection=true`) |
| Database | Isolated local H2 file per instance (`jdbc:h2:file:./.local/csrf-lab;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE`) |
| Fixture Account & Seed Data | User ID `1` (`username='csrf_lab_customer'`, display name `'Khách Thử Nghiệm CSRF Lab'`), Product ID `1` (`'Bánh Canh Cá Lóc Lab'`, `50,000đ`), Voucher ID `1` (`code='LAB-VOUCHER-20'`, `20%` discount, `max_discount=25000`, `min_order_amount=30000`) |
| Browser Automation | Playwright MCP connected to `127.0.0.1:3000`, `127.0.0.1:3001`, `127.0.0.1:8080`, and `127.0.0.1:8081` |
| Automated Test Suites | Backend (`mvnw.cmd -f backend/pom.xml -Pcsrf-lab clean test package` on JDK 21): **53 / 53 passed** across 10 test classes (0 failures, 0 errors, 0 skipped), including 13 specialized CSRF Lab tests (`CsrfLabGuardAndCookieTest` 5, `CsrfLabSecuredTest` 4, `CsrfLabVulnerableTest` 3, `CsrfLabCookieHeaderTest` 1). Frontend (`npm --prefix frontend run lint` + `npm --prefix frontend test`): `tsc --noEmit` 0 errors, Vitest v4.1.10 **23 test files, 255 / 255 passed**. |

---

## 4. Identified Vulnerability Conditions

In `csrf-lab` with `csrf.lab.mode=vulnerable`, three conditions combine to allow CSRF on form-encoded order creation:

1. Ambient Cookie Authentication (`CSRFLAB_SESSION`): authentication relies on an `HttpSession` cookie (`HttpOnly=true`) automatically sent by the browser on same-site requests without JavaScript header injection.
2. Disabled Server-Side CSRF Validation: `CsrfLabSecurity.java` executes `http.csrf(csrf -> csrf.disable())` in `vulnerable` mode, skipping `X-CSRF-TOKEN` verification.
3. Form-Encoded State-Changing Endpoint: `CsrfLabController#createFormOrder` (`POST /__csrf-lab/orders`) accepts `application/x-www-form-urlencoded` (a simple request content type that skips CORS preflight) and delegates directly to `OrderController#createOrder`.

Constraining factors still active in `vulnerable` mode:
- `POST /api/orders` (`POST /__csrf-lab/json-orders`) binds `@RequestBody Order` and rejects `application/x-www-form-urlencoded` with HTTP `415` (returning HTTP `403` via `/error` outside the lab matcher).
- `labCorsConfigurationSource` sets `allowCredentials=false` by default, causing credentialed cross-origin `fetch` calls to fail.
- `SameSite=Lax` is host-scoped to `127.0.0.1`, so `localhost` requests do not carry `CSRFLAB_SESSION`.

---

## 5. Test Methodology

1. Phase 1 (Static and Architectural Analysis): inspected `SecurityConfig.java`, `JwtAuthenticationFilter.java`, `OrderController.java`, `CsrfLabSecurity.java`, `CsrfLabController.java`, `CsrfLabEnvironmentGuard.java`, `frontend/src/services/api.ts`, `frontend/src/services/csrf-lab.ts`, and `frontend/csrf-lab-server.ts`.
2. Phase 2 (Environment Readiness): verified active `vulnerable` (`127.0.0.1:3000/8080`) and `secured` (`127.0.0.1:3001/8081`) instances, local H2 disk storage, fixture data, and Playwright MCP.
3. Phase 3 (Baseline UI Workflow, `vulnerable` mode): authenticated as `csrf_lab_customer` on `http://127.0.0.1:3000`, verified no `banhcanh_token` in `localStorage` and no cookie exposure in `document.cookie`, placed baseline order `BCH000001`, verified DB state via `GET /__csrf-lab/order-evidence`, and reset lab state to `orderCount=0`.
4. Phase 4 (Cross-Origin, Content-Type, and Un-tokenized Form Tests, `vulnerable` mode): tested credentialed CORS preflight (`http://127.0.0.1:3000` -> `127.0.0.1:8080/api/orders`), cross-origin reads from `http://localhost:3000`, `application/x-www-form-urlencoded` submission against `POST /__csrf-lab/json-orders`, and un-tokenized `POST /__csrf-lab/orders` submission followed by DB inspection.
5. Phase 5 (Automated Test Cross-Check): ran backend Maven `-Pcsrf-lab clean test package` on JDK 21 (`53/53` passed) and frontend `lint` + Vitest (`255/255` passed).
6. Phase 6 (Secured Mode Verification, `secured` mode): tested `http://127.0.0.1:3001` (`csrf.lab.mode=secured`), confirming HTTP `403` for missing and wrong `X-CSRF-TOKEN` headers (`orderCount=0`, voucher `available`) and HTTP `200` for valid UI checkout (`BCH000001`).

---

## 6. Execution Evidence

All 7 screenshots are stored under `security-lab/csrf/evidence/`:

1. [01-phase3-vulnerable-baseline-order.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/01-phase3-vulnerable-baseline-order.png): authenticated `vulnerable` UI displaying baseline order `BCH000001` (`60.000đ` COD, 1x `Bánh Canh Cá Lóc Lab`, address `10 Duong Thu Nghiem, Quan 1`).
2. [02-phase3-baseline-db-evidence.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/02-phase3-baseline-db-evidence.png): `GET /__csrf-lab/order-evidence` showing `mode="vulnerable"`, `orderCount=1`, order `id=1` (`BCH000001`, `total_amount=60000.0`, `membership_voucher_id=null`), and `LAB-VOUCHER-20` still `"available"`.
3. [03-phase4-cross-origin-cors-console.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/03-phase4-cross-origin-cors-console.png): `http://localhost:3000` unauthenticated due to host-scoped `127.0.0.1` session cookie, with cross-origin `fetch` calls blocked by CORS (`MissingAllowOriginHeader` / `PreflightInvalidAllowCredentials`).
4. [04-phase4-vulnerable-db-evidence.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/04-phase4-vulnerable-db-evidence.png): `GET /__csrf-lab/order-evidence` after un-tokenized `POST /__csrf-lab/orders` (`CSRFLAB_SESSION` only), showing `orderCount=1` with order `id=2` (`BCH000002`, `customer_name="Lab Check TC"`, `address="99 Duong Thu Nghiem CSRF"`, `total_amount=85000.0`, `membership_voucher_id=1`) and `LAB-VOUCHER-20` set to `status="used"`.
5. [05-phase6-secured-ui.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/05-phase6-secured-ui.png): authenticated UI on `:3001` showing `CSRF Lab Local · Mode: SECURED · Session Cookie CSRFLAB_SESSION`.
6. [06-phase6-secured-rejected-db.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/06-phase6-secured-rejected-db.png): `GET /__csrf-lab/order-evidence` after rejected missing/wrong token `POST` attempts, showing `mode="secured"`, `orderCount=0`, `orders=[]`, and voucher `"available"`.
7. [07-phase6-secured-valid-order.png](file:///D:/HCMUTE/BMW/Testing/branch%20local/BanhCanhSystem-CSRF/security-lab/csrf/evidence/07-phase6-secured-valid-order.png): `GET /__csrf-lab/order-evidence` after valid UI checkout with `X-CSRF-TOKEN`, showing `orderCount=1`, order `id=1` (`BCH000001`, `total_amount=60000.0`), and voucher `"available"`.

---

## 7. Network Observations

Raw session cookie values and CSRF tokens are omitted from logs and tables. In `secured` mode, the server rejection payload returned by `CsrfLabSecurity` `accessDeniedHandler` on missing or invalid `X-CSRF-TOKEN` is:

```json
{
  "status": 403,
  "error": "CSRF token invalid or access denied"
}
```

| Phase / Mode | Endpoint & Method | Request Headers / Payload Characteristics | Observed Response / Browser Behavior |
| :--- | :--- | :--- | :--- |
| Phase 3 (`vulnerable`) | `POST /__csrf-lab/login` | `Content-Type: application/json`; no `Authorization` or `X-CSRF-TOKEN` | `200 OK`; `Cache-Control: no-store`; `HttpOnly` `CSRFLAB_SESSION` set (`document.cookie` empty; `banhcanh_token` absent). |
| Phase 3 (`vulnerable`) | `POST /__csrf-lab/json-orders` | `Content-Type: application/json`; `CSRFLAB_SESSION` cookie | `200 OK`; `Cache-Control: no-store`; baseline order `BCH000001` persisted. |
| Phase 4 (`vulnerable`) | `POST http://127.0.0.1:8080/api/orders` (from `127.0.0.1:3000`) | `credentials: 'include'`, `Content-Type: application/json` | Blocked (`net::ERR_FAILED`: `PreflightInvalidAllowCredentials`). |
| Phase 4 (`vulnerable`) | `GET` `/me` from `http://localhost:3000` | Cross-origin `credentials: 'include'` reads to `127.0.0.1`, plus same-origin `localhost:3000/__csrf-lab/me` | Cross-origin reads blocked (`MissingAllowOriginHeader`); `localhost:3000/__csrf-lab/me` returned `401`. |
| Phase 4 (`vulnerable`) | `POST /__csrf-lab/json-orders` | `Content-Type: application/x-www-form-urlencoded` | `403 Forbidden` (`415` on `@RequestBody` dispatched to `/error`), 0 orders persisted. |
| Phase 4 (`vulnerable`) | `POST /__csrf-lab/orders` | `Content-Type: application/x-www-form-urlencoded`; `CSRFLAB_SESSION` only; no `X-CSRF-TOKEN` | `200 OK`; order `BCH000002` created (`totalAmount=85000`, `membershipVoucherId=1`). |
| Phase 6 (`secured`) | `POST http://127.0.0.1:3001/__csrf-lab/orders` (missing token) | `Content-Type: application/x-www-form-urlencoded`; `credentials: 'include'`; no `X-CSRF-TOKEN` | `403 Forbidden` with JSON error body above. |
| Phase 6 (`secured`) | `POST http://127.0.0.1:3001/__csrf-lab/orders` (wrong token) | `Content-Type: application/x-www-form-urlencoded`; `credentials: 'include'`; `X-CSRF-TOKEN: wrong-token` | `403 Forbidden` with JSON error body above. |
| Phase 6 (`secured`) | `GET /__csrf-lab/csrf` -> `POST /__csrf-lab/json-orders` | Valid session-bound `x-csrf-token` header after `GET /__csrf-lab/csrf` (`200 OK`, `Cache-Control: no-store`) | `200 OK`; UI confirmed order `BCH000001`. |

---

## 8. Database Verification

All database checks came from H2-backed `GET /__csrf-lab/order-evidence` (`storage: "H2 file on local disk"`, `fixtureUserId: 1`, `fixtureUsername: "csrf_lab_customer"`):

| Checkpoint | Mode | `orderCount` | Orders Recorded | Voucher (`LAB-VOUCHER-20`, ID `1`) |
| :--- | :--- | :---: | :--- | :--- |
| Pre-order / Post-reset | `vulnerable` | `0` | `[]` | `status="available"`, `used_at=null` |
| Phase 3 Baseline UI Order | `vulnerable` | `1` | `id=1`, `order_code="BCH000001"`, `total_amount=60000.0`, `membership_voucher_id=null` | `status="available"`, `used_at=null` |
| Phase 3 Final Reset | `vulnerable` | `0` | `[]` | `status="available"`, `used_at=null` |
| Phase 4 Form POST (No Token) | `vulnerable` | `1` | `id=2`, `order_code="BCH000002"`, `customer_name="Lab Check TC"`, `address="99 Duong Thu Nghiem CSRF"`, `total_amount=85000.0`, `membership_voucher_id=1` | `status="used"`, `used_at="2026-12-20T11:57:39.456+00:00"` |
| Phase 6 Rejected CSRF POSTs | `secured` | `0` | `[]` | `status="available"`, `used_at=null` |
| Phase 6 Valid Token UI Order | `secured` | `1` | `id=1`, `order_code="BCH000001"`, `total_amount=60000.0`, `membership_voucher_id=null` | `status="available"`, `used_at=null` |

---

## 9. Before-and-After Comparison

| Security Dimension | Main Flow (JWT Bearer) | `csrf-lab` (`vulnerable`) | `csrf-lab` (`secured`) |
| :--- | :--- | :--- | :--- |
| Authentication Mechanism | Stateless JWT (`Authorization: Bearer`) | `HttpSession` Cookie (`CSRFLAB_SESSION`) | `HttpSession` Cookie (`CSRFLAB_SESSION`) |
| Session Creation Policy | `STATELESS` | `IF_REQUIRED` | `IF_REQUIRED` (timeout 30m) |
| Fetch Credentials Mode | `credentials: 'omit'` | `credentials: 'same-origin'` | `credentials: 'same-origin'` |
| Spring Security CSRF | Disabled (Bearer-only chain) | Disabled (`csrf.disable()`) | `HttpSessionCsrfTokenRepository` + `CsrfTokenRequestAttributeHandler` |
| Rotation on Login | Issues new JWT | `changeSessionId()` | `changeSessionId()` + CSRF token rotation |
| Session Cookie Attributes | None | `HttpOnly=true`, `SameSite=Lax`, `Secure=false` | `HttpOnly=true`, `SameSite=Strict`, `Secure=false` (local HTTP) |
| CORS `allowCredentials` | `false` | `false` (configurable in vulnerable only) | `false` |
| Form `POST` Without Token | Not applicable | `200 OK`, order created & voucher used | `403 Forbidden`, zero DB writes |
| Form `POST` With Wrong Token | Not applicable | `200 OK` (ignored) | `403 Forbidden`, zero DB writes |
| Legitimate UI Checkout | `200 OK` (Bearer JWT) | `200 OK` (no CSRF token) | `200 OK` (fetches & sends `X-CSRF-TOKEN`) |

---

## 10. Technical Conclusions

1. Main Production Flow: `SecurityConfig` sets `SessionCreationPolicy.STATELESS`, `JwtAuthenticationFilter` accepts only explicit `Authorization: Bearer` headers (validating `isActive` and `tokenVersion`), `frontend/src/services/api.ts` forces `credentials: 'omit'`, and CORS `allowCredentials` is `false`, preventing ambient-cookie CSRF.
2. Cookie Session Without CSRF Validation: switching to `CSRFLAB_SESSION` cookies with `CsrfFilter` disabled permits un-tokenized `application/x-www-form-urlencoded` requests to invoke `OrderController#createOrder`, persisting fraudulent orders and consuming `LAB-VOUCHER-20`.
3. Layered Cookie Protection: enabling `HttpSessionCsrfTokenRepository`, rotating session ID and CSRF token upon login, enforcing `SameSite=Strict` + `HttpOnly` + 30-minute idle timeout, and locking CORS `allowCredentials=false` rejects forged requests with HTTP `403 Forbidden` while keeping normal UI checkout operational.
4. Automated Suite Alignment: full backend `-Pcsrf-lab` suite (`53/53`) and frontend TypeScript/Vitest checks (`255/255`) pass cleanly alongside the Playwright browser observations.

---

## 11. Limitations

- Strict Localhost Scope: external deployment `https://banhcanh.up.railway.app/` was excluded, and `CsrfLabEnvironmentGuard` blocks `csrf-lab` from booting with `railway`, `prod`, `production`, `render`, or `staging` profiles.
- Same-Site Browser Context Under HTTP `SameSite=Lax`: running `POST /__csrf-lab/orders` between `127.0.0.1` ports stays same-site in browser cookie handling, whereas distinct hostnames (`localhost` -> `127.0.0.1`) withhold `SameSite=Lax` cookies. True cross-site cookie delivery in a browser requires HTTPS with `SameSite=None; Secure` (implemented in `application-csrf-lab-https.properties` and validated by `CsrfLabGuardAndCookieTest`).
- Playwright Header Output: Playwright network inspection omits raw `Cookie` and `Set-Cookie` values from text captures; exact header syntax (`HttpOnly`, `SameSite=Strict`, and session ID rotation on `/api/csrf-lab/login`) is verified directly against embedded Tomcat in `CsrfLabCookieHeaderTest`.
