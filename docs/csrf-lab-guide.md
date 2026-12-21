# Hướng dẫn thực nghiệm Controlled CSRF Lab (`csrf-lab`)

Tài liệu này mô tả môi trường thực nghiệm cô lập trên nhánh `csrf-lab` (tách từ commit `f22f553`) để kiểm chứng điều kiện phát sinh và cơ chế phòng chống CSRF trên luồng đặt hàng (`POST /api/orders` và `POST /api/csrf-lab/orders`).

Nhánh `main` (`f22f553`) xác thực bằng Bearer JWT qua header `Authorization` (đọc từ `localStorage`), nên không tồn tại điều kiện gây CSRF cổ điển dùng cookie trên `POST /api/orders`. Nhánh `csrf-lab` chỉ dựng mô hình Cookie/Session (`CSRFLAB_SESSION`) dưới `@Profile("csrf-lab")` để đối chiếu chế độ `vulnerable` (thiếu CSRF Token) với chế độ `secured` (`Synchronizer Token Pattern`, xoay vòng phiên, `SameSite` và `HttpOnly`).

---

## 1. Kiến trúc và cơ chế bảo vệ môi trường Lab

- Chuỗi bảo mật chính (`SecurityConfig`, `@Order(100)`) giữ nguyên luồng JWT Bearer `STATELESS` và đặt `allowCredentials=false` trong cấu hình CORS.
- Chuỗi bảo mật Lab (`CsrfLabSecurity`, `@Order(1)`, `@Profile("csrf-lab")`) áp dụng cho `/api/csrf-lab/**` và `/api/orders` khi chạy `--spring.profiles.active=csrf-lab`:
  - Chế độ `csrf.lab.mode=vulnerable` tắt `CsrfFilter` nhưng vẫn dùng cookie `CSRFLAB_SESSION`.
  - Chế độ `csrf.lab.mode=secured` bật `HttpSessionCsrfTokenRepository` cùng `CsrfTokenRequestAttributeHandler`, bắt buộc `X-CSRF-TOKEN` (hoặc `_csrf`) khớp `HttpSession` ở mọi request `POST`, giới hạn `SameSite=Lax` hoặc `Strict`, `HttpOnly=true`, timeout 30 phút và `cors-allow-credentials=false`.
- `CsrfLabController` nhận `POST /api/csrf-lab/orders` kiểu `application/x-www-form-urlencoded`, dựng đối tượng `Order` thử nghiệm rồi gọi lại bean `orderController.createOrder(order, principal)` để giữ nguyên `@Transactional`, giá sản phẩm từ CSDL, gán `userId` từ phiên, tính chiết khấu thành viên và chuyển `membership_vouchers.status` sang `"used"`.
- `CsrfLabEnvironmentGuard` chặn khởi động ngay trước khi tạo `DataSource` nếu `csrf-lab` đi cùng profile `prod`, `production`, `railway`, `render` hoặc `staging`, nếu `server.address` khác `127.0.0.1`, nếu biến `DATABASE_URL` tồn tại, nếu JDBC URL không trỏ vào H2 cục bộ (`jdbc:h2:file:./.local/csrf-lab...` hoặc `jdbc:h2:mem:csrf-lab-...`), nếu `csrf.lab.allowed-origins` chứa dấu `*`, hoặc nếu đặt `SameSite=None` khi không bật HTTPS / đang chạy chế độ `secured`.

---

## 2. Lớp A: Chạy kiểm thử tự động (MockMvc và Tomcat Cookie Header)

Yêu cầu dùng JDK 17 hoặc JDK 21 (tránh JDK 25 vì Mockito/ByteBuddy có thể kẹt khi tạo mock) và Node.js 22+. Thiết lập `JAVA_HOME` trỏ đúng JDK đang cài nếu `java` mặc định trỏ phiên bản khác.

```powershell
# Chạy riêng bộ kiểm thử CSRF Lab (Guard, Cookie header, Vulnerable, Secured)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab "-Dtest=CsrfLabGuardAndCookieTest,CsrfLabVulnerableTest,CsrfLabSecuredTest,CsrfLabCookieHeaderTest" test

# Chạy toàn bộ 53 ca kiểm thử backend (bao gồm cả bộ JWT Bearer gốc)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab test

# Chạy kiểm tra TypeScript và toàn bộ 255 ca kiểm thử frontend
npm --prefix frontend run lint
npm --prefix frontend test
```

| Bộ kiểm thử | Nội dung xác minh |
| --- | --- |
| `CsrfLabGuardAndCookieTest` (5 ca) | Guard chặn `prod`, non-loopback, Postgres, wildcard CORS `*`, `SameSite=None` thiếu `Secure` hoặc dùng ở `secured`; `SecurityConfig` tắt `allowCredentials`. |
| `CsrfLabCookieHeaderTest` (1 ca) | Embedded Tomcat phát `Set-Cookie: CSRFLAB_SESSION=...; HttpOnly; SameSite=Strict` và đổi Session ID mới ngay sau khi đăng nhập (`changeSessionId()`). |
| `CsrfLabVulnerableTest` (3 ca) | Ở `vulnerable`: `POST /api/csrf-lab/orders` (`form-urlencoded`) có cookie nhưng thiếu CSRF token vẫn trả `200`, lưu đơn cho `csrf_lab_customer` và chuyển voucher `LAB-VOUCHER-20` sang `used`; đồng thời xác nhận `POST /api/orders` từ chối `form-urlencoded` bằng mã `415 Unsupported Media Type`. |
| `CsrfLabSecuredTest` (4 ca) | Ở `secured`: thiếu token, token sai, token pre-login cũ hoặc token từ một `HttpSession` khác đều trả `403`, bảng `orders` giữ `0` dòng và voucher giữ `available`; request mang `X-CSRF-TOKEN` đúng phiên trả `200` và ghi DB; lỗi validation rollback giao dịch. |

---

## 3. Lớp B: Kiểm chứng trên trình duyệt và DevTools (Localhost và HTTPS Local)

### 3.1. Phân biệt hai mô hình nguồn gốc trên trình duyệt
1. Khác Origin nhưng cùng Site (`Same-Site`, `Cross-Origin`), ví dụ `http://127.0.0.1:3000` và `http://127.0.0.1:4000` (hoặc `http://a.localhost:3000` và `http://b.localhost:8080`). Do chung host/site, trình duyệt vẫn gửi cookie `SameSite=Lax` và `SameSite=Strict` theo yêu cầu `POST`.
2. Cross-Site thật sự (`Cross-Site`, `Cross-Origin`), dùng hai registrable domain tách biệt như `https://shop.banhcanh.local:8443` và `https://other.verify.local:9443`.

### 3.2. Thiết lập HTTPS Local cho bài test Cross-Site
1. Thêm 2 dòng trỏ loopback vào `C:\Windows\System32\drivers\etc\hosts` (mở Notepad quyền Administrator):
   ```text
   127.0.0.1 shop.banhcanh.local
   127.0.0.1 other.verify.local
   ```
2. Tạo chứng chỉ tự ký cục bộ trong `backend/.local/` (đã nằm trong `.gitignore`):
   ```powershell
   New-Item -ItemType Directory -Force -Path backend\.local | Out-Null
   keytool -genkeypair -alias csrflab -keyalg RSA -keysize 2048 -storetype PKCS12 `
     -keystore backend\.local\csrf-lab-keystore.p12 -storepass csrf-lab-local-only `
     -validity 365 -dname "CN=shop.banhcanh.local, OU=Lab, O=HCMUTE, C=VN" `
     -ext "SAN=DNS:shop.banhcanh.local,IP:127.0.0.1"
   ```

### 3.3. Chạy Lab trên máy local và quan sát bằng DevTools

Chế độ `vulnerable` (HTTP local):
```powershell
# Terminal 1 (Backend 127.0.0.1:8080)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab --csrf.lab.mode=vulnerable"

# Terminal 2 (Frontend 127.0.0.1:3000)
$env:CSRF_LAB_MODE='vulnerable'; $env:PORT='3000'; $env:NODE_ENV='development'; npm --prefix frontend run dev
```

Chế độ `vulnerable` với HTTPS Local và `SameSite=None; Secure` để thử cross-site cookie:
```powershell
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab,csrf-lab-https --csrf.lab.mode=vulnerable --csrf.lab.cookie-same-site=None"
```

Chế độ `secured` (`Synchronizer Token` và `SameSite=Strict` hoặc `Lax`):
```powershell
# Terminal 1 (Backend)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab --csrf.lab.mode=secured --csrf.lab.cookie-same-site=Strict"

# Terminal 2 (Frontend)
$env:CSRF_LAB_MODE='secured'; $env:PORT='3000'; $env:NODE_ENV='development'; npm --prefix frontend run dev
```

### 3.4. Danh mục ghi nhận trong DevTools và Database
1. Đăng nhập tài khoản mẫu `csrf_lab_customer` / `lab-only` (chạy `localStorage.clear()` nếu trước đó vừa mở nhánh `main` còn lưu `banhcanh_token`).
2. Mở DevTools sang Application rồi Cookies để ghi nhận thuộc tính `HttpOnly`, `Secure` và `SameSite` của `CSRFLAB_SESSION`.
3. Mở DevTools sang Network để theo dõi `POST /__csrf-lab/login` trả `Set-Cookie`; khi đặt đơn trên giao diện chế độ `secured`, quan sát chuỗi `GET /__csrf-lab/csrf` -> `POST /__csrf-lab/json-orders` kèm header `X-CSRF-TOKEN` và cookie phiên; khi gọi cross-origin `application/json`, quan sát preflight `OPTIONS` khi `allowCredentials=false`.
4. Mở **Xem bằng chứng DB ↗** (hoặc `GET /__csrf-lab/order-evidence`) để đối chiếu số dòng trong bảng `orders` và trạng thái voucher `LAB-VOUCHER-20` trước và sau mỗi kịch bản.
5. Bấm **Reset dữ liệu lab** sau mỗi lượt thử để đưa CSDL H2 về trạng thái ban đầu.
