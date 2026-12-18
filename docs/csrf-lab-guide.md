# Hướng dẫn thực nghiệm Controlled CSRF Lab (`csrf-lab`)

Tài liệu này mô tả môi trường thực nghiệm cô lập trên nhánh `csrf-lab` (tách từ commit `f22f553`) dùng để so sánh và kiểm chứng điều kiện phát sinh cũng như cơ chế phòng chống CSRF trên luồng đặt hàng (`POST /api/orders` và `POST /api/csrf-lab/orders`).

> **Nguyên tắc kết luận cho đồ án:**
> - Nhánh `main` (`f22f553`) dùng **Bearer JWT qua header `Authorization`** (`localStorage`), không dùng Cookie xác thực, nên **không tồn tại điều kiện gây CSRF cổ điển** trên `POST /api/orders`.
> - Nhánh `csrf-lab` chỉ dựng mô hình Cookie/Session (`CSRFLAB_SESSION`) dưới Spring profile `@Profile("csrf-lab")` để kiểm chứng hai trạng thái: `vulnerable` (Cookie/Session thiếu CSRF Token) và `secured` (Cookie/Session + Synchronizer Token Pattern + `SameSite`/`HttpOnly`).

---

## 1. Kiến trúc & Cơ chế bảo vệ môi trường Lab

- **Chuỗi bảo mật chính (`SecurityConfig`, `@Order(100)`):** giữ nguyên luồng JWT Bearer `STATELESS`, tắt `allowCredentials` trong CORS (`false`).
- **Chuỗi bảo mật Lab (`CsrfLabSecurity`, `@Order(1)`, `@Profile("csrf-lab")`):** áp dụng cho `/api/csrf-lab/**` và `/api/orders` khi chạy với `--spring.profiles.active=csrf-lab`:
  - `csrf.lab.mode=vulnerable`: tắt `CsrfFilter`, giữ `CSRFLAB_SESSION` cookie.
  - `csrf.lab.mode=secured`: bật `HttpSessionCsrfTokenRepository` + `CsrfTokenRequestAttributeHandler`, bắt buộc `X-CSRF-TOKEN` (hoặc `_csrf`) khớp `HttpSession` trên mọi `POST`, ép `SameSite=Lax` hoặc `Strict`, `HttpOnly=true`, `cors-allow-credentials=false`.
- **Tái sử dụng nghiệp vụ đặt hàng (`CsrfLabController`):**
  - `POST /api/csrf-lab/orders` nhận `application/x-www-form-urlencoded`, dựng đối tượng `Order` thử nghiệm và gọi qua Spring bean proxy `orderController.createOrder(order, principal)`.
  - Giữ nguyên `@Transactional`, tính giá server-side từ bảng `products`, gán `user_id` từ `AuthenticatedUser`, tính `membershipDiscount`, kiểm tra quyền sở hữu và cập nhật `membership_vouchers.status = "used"`.
- **Khóa an toàn chống chạy nhầm lên Production (`CsrfLabEnvironmentGuard`):**
  - Cấm kết hợp với `prod`, `production`, `railway`, `render`, `staging`.
  - Bắt buộc `server.address=127.0.0.1`, cấm tồn tại `DATABASE_URL`, bắt buộc URL là H2 cục bộ (`jdbc:h2:file:./.local/csrf-lab...` hoặc `jdbc:h2:mem:csrf-lab-...`).
  - Cấm wildcard `*` trong `csrf.lab.allowed-origins`.
  - Cấm `SameSite=None` nếu không bật `server.servlet.session.cookie.secure=true` (HTTPS local), và cấm `SameSite=None` ở mode `secured`.

---

## 2. Lớp A – Chạy kiểm thử tự động (`MockMvc` & Tomcat Cookie Header)

Yêu cầu: JDK 17+ (hoặc JDK 21), Node.js 22+. Đặt `JAVA_HOME` trỏ đúng JDK đang cài trên máy nếu chưa có trong `PATH`.

```powershell
# Chạy riêng bộ kiểm thử CSRF Lab (Guard, Cookie header, Vulnerable, Secured)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab "-Dtest=CsrfLabGuardAndCookieTest,CsrfLabVulnerableTest,CsrfLabSecuredTest,CsrfLabCookieHeaderTest" test

# Chạy toàn bộ test backend (bao gồm cả bộ test JWT Bearer gốc)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab test

# Chạy kiểm tra TypeScript và toàn bộ test frontend
npm --prefix frontend run lint
npm --prefix frontend test
```

### Kết quả kiểm chứng Lớp A cần đối chiếu

| Bộ kiểm thử | Nội dung chứng minh |
| --- | --- |
| `CsrfLabGuardAndCookieTest` | Guard chặn `prod`, non-loopback, Postgres, wildcard CORS `*`, `SameSite=None` thiếu `Secure`; `SecurityConfig` tắt `allowCredentials`. |
| `CsrfLabCookieHeaderTest` | Embedded Tomcat phát đúng `Set-Cookie: CSRFLAB_SESSION=...; HttpOnly; SameSite=Strict`. |
| `CsrfLabVulnerableTest` | Ở `vulnerable`: `POST /api/csrf-lab/orders` (`form-urlencoded`) có cookie nhưng thiếu CSRF token vẫn trả `200`, ghi `orders` với `user_id` của `csrf_lab_customer` và chuyển voucher `LAB-VOUCHER-20` sang `used`. Đồng thời xác nhận `POST /api/orders` từ chối `form-urlencoded` bằng `415 Unsupported Media Type`. |
| `CsrfLabSecuredTest` | Ở `secured`: thiếu token, token sai, token của phiên trước khi login, hoặc token lấy từ `HttpSession` khác đều trả `403`, bảng `orders` giữ nguyên `0` dòng và voucher giữ `available`. Request đúng `X-CSRF-TOKEN` theo phiên trả `200` và ghi DB thành công; lỗi validation vẫn rollback transaction nguyên vẹn. |

---

## 3. Lớp B – Kiểm chứng trên trình duyệt & DevTools (Localhost & HTTPS Local)

### 3.1. Phân biệt 2 mô hình nguồn gốc khi kiểm tra bằng trình duyệt
1. **Khác Origin nhưng Cùng Site (Same-Site, Cross-Origin):** ví dụ `http://127.0.0.1:3000` và `http://127.0.0.1:4000` (hoặc `http://a.localhost:3000` và `http://b.localhost:8080`). Do dùng chung `127.0.0.1` hoặc `localhost`, trình duyệt xem đây là **cùng site**, nên **vẫn gửi cookie `SameSite=Lax`** trong `POST`.
2. **Cross-Site thực sự (Cross-Site, Cross-Origin):** hai registrable domain khác nhau, ví dụ:
   - App chính: `https://shop.banhcanh.local:8443`
   - Origin kiểm chứng thứ hai: `https://other.verify.local:9443`

### 3.2. Thiết lập HTTPS Local cho bài test Cross-Site thực sự
1. Thêm 2 dòng trỏ loopback vào `C:\Windows\System32\drivers\etc\hosts` (mở Notepad bằng quyền Administrator):
   ```text
   127.0.0.1 shop.banhcanh.local
   127.0.0.1 other.verify.local
   ```
2. Tạo chứng chỉ tự ký cục bộ trong `backend/.local/` (thư mục này đã được `.gitignore` loại trừ):
   ```powershell
   New-Item -ItemType Directory -Force -Path backend\.local | Out-Null
   keytool -genkeypair -alias csrflab -keyalg RSA -keysize 2048 -storetype PKCS12 `
     -keystore backend\.local\csrf-lab-keystore.p12 -storepass csrf-lab-local-only `
     -validity 365 -dname "CN=shop.banhcanh.local, OU=Lab, O=HCMUTE, C=VN" `
     -ext "SAN=DNS:shop.banhcanh.local,IP:127.0.0.1"
   ```

### 3.3. Chạy Lab trên máy local và quan sát bằng DevTools

**Chế độ `vulnerable` (HTTP local):**
```powershell
# Terminal 1 - Backend (127.0.0.1:8080)
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab --csrf.lab.mode=vulnerable"

# Terminal 2 - Frontend (127.0.0.1:3000)
$env:CSRF_LAB_MODE='vulnerable'; $env:PORT='3000'; $env:NODE_ENV='development'; npm --prefix frontend run dev
```

**Chế độ `vulnerable` với HTTPS Local + `SameSite=None; Secure` (để quan sát cross-site cookie):**
```powershell
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab,csrf-lab-https --csrf.lab.mode=vulnerable --csrf.lab.cookie-same-site=None"
```

**Chế độ `secured` (`Synchronizer Token` + `SameSite=Strict` hoặc `Lax`):**
```powershell
# Terminal 1 - Backend
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab spring-boot:run "-Dspring-boot.run.arguments=--spring.profiles.active=csrf-lab --csrf.lab.mode=secured --csrf.lab.cookie-same-site=Strict"

# Terminal 2 - Frontend
$env:CSRF_LAB_MODE='secured'; $env:PORT='3000'; $env:NODE_ENV='development'; npm --prefix frontend run dev
```

### 3.4. Danh mục cần ghi nhận trong DevTools & Database
1. Đăng nhập tài khoản mẫu `csrf_lab_customer` / `lab-only` (xóa `banhcanh_token` trong `localStorage` nếu trước đó vừa test nhánh `main`).
2. Mở **DevTools → Application → Cookies**: ghi nhận cookie `CSRFLAB_SESSION`, giá trị cờ `HttpOnly`, `Secure`, `SameSite` ở cả hai mode.
3. Mở **DevTools → Network**:
   - Quan sát phản hồi `POST /__csrf-lab/login` trả `Set-Cookie`.
   - Khi đặt hàng trên giao diện chính ở mode `secured`: ghi nhận chuỗi `GET /__csrf-lab/csrf` (lấy token gắn phiên) → `POST /__csrf-lab/json-orders` kèm header `X-CSRF-TOKEN` và `Cookie: CSRFLAB_SESSION=...`.
   - Khi kiểm tra cross-origin `application/json`: ghi nhận trình duyệt tự phát `OPTIONS` preflight; khi `allowCredentials=false`, request cross-origin không mang credential.
4. Bấm **Xem bằng chứng DB ↗** trên thanh trạng thái lab (hoặc gọi `GET /__csrf-lab/order-evidence`) để đối chiếu số dòng trong bảng `orders` và trạng thái `LAB-VOUCHER-20` trong `membership_vouchers` trước và sau mỗi kịch bản.
5. Bấm **Reset dữ liệu lab** sau khi hoàn tất mỗi vòng đối chiếu để đưa DB H2 về trạng thái sạch ban đầu.
