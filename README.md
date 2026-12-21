# BanhCanhSystem CSRF Lab (Bảo mật Web - WESE331479)

Đây là nhánh thực nghiệm **`csrf-lab`** phục vụ đồ án môn học Bảo mật Web, xây dựng trên hệ thống đặt món BanhCanhSystem. Nhánh này tạo một môi trường cô lập chạy cục bộ trên `127.0.0.1` với cơ sở dữ liệu H2 riêng để minh họa lỗ hổng giả mạo yêu cầu liên trang (CSRF) trên chức năng đặt hàng khi dùng Session Cookie, đồng thời đối chiếu với cấu hình đã áp dụng các lớp bảo vệ phiên.

> Nhánh `csrf-lab` chỉ phục vụ học tập và kiểm thử trên máy cá nhân (`127.0.0.1`). Lớp `CsrfLabEnvironmentGuard` chặn khởi động nếu phát hiện profile triển khai (`prod`, `production`, `railway`, `render`, `staging`), biến `DATABASE_URL` hoặc địa chỉ mạng ngoài loopback.

---

## 1. Thông tin môn học và đề tài

| Thông tin | Nội dung |
| --- | --- |
| Trường / Khoa | Trường Đại học Công nghệ Kỹ thuật TP.HCM (HCMUTE), Khoa Công nghệ Thông tin |
| Học phần | Bảo mật Web |
| Mã môn học | `WESE331479` |
| Mã lớp học | `25LC10COT2` |
| Giảng viên hướng dẫn | ThS. Hoàng Công Trình |
| Tên đề tài | Phân tích lỗ hổng CSRF và bảo vệ phiên làm việc (Session Management / JWT / SameSite Cookie) |
| Nhánh thực nghiệm | `csrf-lab` (tách riêng, chạy hoàn toàn cục bộ trên `127.0.0.1` với H2) |
| Thời gian thực hiện | Tháng 12/2026 |

Thành viên nhóm thực hiện gồm:
- Nguyễn Anh Long (`25810080`)
- Lê Văn Tấn Lực (`25810081`)
- Phan Anh Tuấn (`25810086`)

---

## 2. Mục tiêu thực nghiệm trên nhánh `csrf-lab`

Trên nhánh này, hệ thống cung cấp hai chế độ chạy song song dùng chung nghiệp vụ đặt hàng thật (`OrderController.createOrder`) và cookie phiên `CSRFLAB_SESSION`:

| Tiêu chí | Chế độ `vulnerable` | Chế độ `secured` |
| --- | --- | --- |
| Cổng Frontend / Backend | `http://127.0.0.1:3000` / `:8080` | `http://127.0.0.1:3001` / `:8081` |
| File CSDL H2 | `./.local/csrf-lab` | `./.local/csrf-lab-secured` |
| Cookie phiên | `CSRFLAB_SESSION` (`HttpOnly`, `SameSite=Lax`) | `CSRFLAB_SESSION` (`HttpOnly`, `SameSite=Strict`) |
| Thời gian hết hạn phiên | 30 phút (`server.servlet.session.timeout=30m`) | 30 phút (`server.servlet.session.timeout=30m`) |
| Kiểm tra CSRF Token | Tắt (`csrf.disable()`) để tái hiện lỗi | Bật (`HttpSessionCsrfTokenRepository`, yêu cầu `X-CSRF-TOKEN`) |
| Xoay vòng khi đăng nhập | Đổi Session ID (`changeSessionId()`) | Đổi Session ID và cấp lại CSRF token mới |
| CORS `allowCredentials` | `false` (mặc định) | `false` (bắt buộc) |
| Form `POST` thiếu token | Trả `HTTP 200 OK`, tạo đơn và đổi voucher sang `used` | Trả `HTTP 403 Forbidden`, DB giữ nguyên |

---

## 3. Cấu trúc mã nguồn và tài liệu liên quan

### Backend (Spring Boot 3.2.5, Java 17)
- `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabSecurity.java` cấu hình chuỗi lọc `@Order(1)` cho `/api/csrf-lab/**` và `/api/orders`, quản lý cookie `CSRFLAB_SESSION`, thuộc tính `SameSite`, CORS và bật/tắt kiểm tra CSRF.
- `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabController.java` cung cấp các API lab và chuyển tiếp `POST /api/csrf-lab/orders` (`application/x-www-form-urlencoded`) sang `OrderController.createOrder` để giữ nguyên tính giá, chiết khấu thành viên, gán `userId` từ phiên và giao dịch `@Transactional`.
- `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabEnvironmentGuard.java` kiểm tra điều kiện môi trường trước khi tạo `DataSource` để chặn chạy nhầm ngoài `127.0.0.1` hoặc nối vào CSDL thật.
- `backend/src/main/java/com/example/banhcanh/csrflab/CsrfLabFixtureSeeder.java` tạo dữ liệu mẫu cô lập trong H2.
- `backend/src/main/resources/application-csrf-lab.properties` cấu hình HTTP local (`127.0.0.1`, H2, timeout 30 phút).
- `backend/src/main/resources/application-csrf-lab-https.properties` cấu hình phủ HTTPS local cho bài test `SameSite=None; Secure` giữa hai domain khác nhau.
- Bộ kiểm thử JUnit/MockMvc nằm ở `backend/src/test/java/com/example/banhcanh/`: `CsrfLabGuardAndCookieTest.java`, `CsrfLabCookieHeaderTest.java`, `CsrfLabVulnerableTest.java` và `CsrfLabSecuredTest.java`.

### Frontend (React 19, Vite, Express, TypeScript)
- `frontend/server.ts` tích hợp proxy lab khi có biến `CSRF_LAB_MODE`, tắt HMR để chạy đồng thời hai cổng `:3000` và `:3001`, và bind đúng `127.0.0.1` ở chế độ lab.
- `frontend/csrf-lab-server.ts` mở proxy cục bộ `/__csrf-lab/*` (từ chối chạy khi `NODE_ENV=production`, chỉ trỏ về loopback và gắn `Cache-Control: no-store`).
- `frontend/src/services/csrf-lab.ts` chuyển các lời gọi API của giao diện sang `/__csrf-lab/*` với `credentials: 'same-origin'`, tự gọi `GET /__csrf-lab/csrf` lấy `X-CSRF-TOKEN` trước khi gửi `POST` ở chế độ `secured`.
- Bộ kiểm thử Vitest cho lab nằm ở `frontend/src/test/csrf-lab.test.ts` và `frontend/src/test/csrf-lab-server.test.ts`.

### Tài liệu, bằng chứng và sản phẩm báo cáo
- [docs/csrf-lab-guide.md](docs/csrf-lab-guide.md) mô tả kiến trúc, kiểm thử tự động và thiết lập HTTPS local.
- [security-lab/csrf/LOCAL-DEMO-GUIDE.md](security-lab/csrf/LOCAL-DEMO-GUIDE.md) hướng dẫn kịch bản demo trực tiếp tại lớp.
- [security-lab/csrf/local-origin-verifier.html](security-lab/csrf/local-origin-verifier.html) là trang kiểm chứng chạy trên cổng `4000` gồm 3 nút gửi form (`VULNERABLE`, `SECURED` và đối chứng `JSON API`).
- [security-lab/csrf/reports/CSRF-SECURITY-REPORT.md](security-lab/csrf/reports/CSRF-SECURITY-REPORT.md) ghi nhận báo cáo kiểm chứng chi tiết.
- `security-lab/csrf/evidence/` lưu 7 ảnh chụp màn hình kiểm chứng từ Playwright MCP.
- [BaoCao_CSRF_BMW.docx](BaoCao_CSRF_BMW.docx) là báo cáo môn học (30 trang, `Times New Roman` 13-14pt, 5 sơ đồ và 4 thẻ JSON Pretty-print).
- [ThuyetTrinh_CSRF_BMW.pptx](ThuyetTrinh_CSRF_BMW.pptx) là bộ slide thuyết trình (16 slide).

---

## 4. Dữ liệu mẫu và các endpoint của lab

Dữ liệu thử nghiệm do `CsrfLabFixtureSeeder` khởi tạo tự động trong H2:
- Tài khoản mẫu có `username` là `csrf_lab_customer`, mật khẩu `lab-only`, `user_id = 1`, tên hiển thị `Khách Thử Nghiệm CSRF Lab`, hạng `silver_lab` (giảm tự động 10%).
- Món ăn mẫu là `Bánh Canh Cá Lóc Lab` (`id = 1`, giá `50.000đ`).
- Voucher mẫu là `LAB-VOUCHER-20` (`id = 1`, giảm `20%`, tối đa `25.000đ`, đơn tối thiểu `30.000đ`, trạng thái ban đầu `available`).

Các đường dẫn được frontend proxy chuyển tiếp tới backend:

| Đường dẫn qua Frontend | Đường dẫn Backend | Phương thức | Công dụng |
| --- | --- | --- | --- |
| `/__csrf-lab/info` | `/api/csrf-lab/info` | `GET` | Trả chế độ chạy, tên cookie, `SameSite`, `HttpOnly`, `Secure` |
| `/__csrf-lab/csrf` | `/api/csrf-lab/csrf` | `GET` | Trả CSRF token gắn với phiên hiện tại |
| `/__csrf-lab/login` | `/api/csrf-lab/login` | `POST` | Đăng nhập tài khoản mẫu, đổi Session ID (và xoay token ở `secured`) |
| `/__csrf-lab/logout` | `/api/csrf-lab/logout` | `POST` | Hủy phiên hiện tại (`session.invalidate()`) |
| `/__csrf-lab/me` | `/api/csrf-lab/me` | `GET` | Thông tin tài khoản, món và voucher mẫu đang đăng nhập |
| `/__csrf-lab/orders` | `/api/csrf-lab/orders` | `POST` | Nhận HTML form `application/x-www-form-urlencoded`, gọi lại `OrderController` |
| `/__csrf-lab/json-orders` | `/api/orders` | `POST` | Đặt đơn dạng `application/json` (từ chối form thường bằng `415`/`403`) |
| `/__csrf-lab/order-evidence` | `/api/csrf-lab/order-evidence` | `GET` | Đọc trực tiếp bảng `orders` và `membership_vouchers` của H2 |
| `/__csrf-lab/reset` | `/api/csrf-lab/reset` | `POST` | Xóa các đơn thử nghiệm và đưa `LAB-VOUCHER-20` về `available` |

---

## 5. Yêu cầu môi trường và cách khởi động 5 kênh local

Yêu cầu cài đặt gồm JDK 17 hoặc JDK 21 (tránh JDK 25 khi chạy `mvnw test` vì Mockito/ByteBuddy có thể lỗi), Node.js 22+ và Python 3 (hoặc dùng `npx serve` thay thế cho cổng `4000`).

> Trên Windows, có thể dùng ngay thư mục [start](start/) gồm `start/start_all.bat` để mở cả 5 kênh và `start/stop_all.bat` để dừng nhanh (các file `.bat` tự tìm đường dẫn project, JDK 17/21, build JAR và cài `node_modules` nếu thiếu).

### Build JAR backend (chạy một lần hoặc khi sửa code Java)

```powershell
# Thay JAVA_HOME theo đường dẫn JDK 17/21 trên máy bạn nếu java chưa đúng phiên bản
$env:JAVA_HOME='D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2'
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab package -DskipTests
```

### Mở 5 cửa sổ PowerShell riêng

1. Terminal 1 khởi động Backend `VULNERABLE` (`http://127.0.0.1:8080`):
   ```powershell
   Set-Location backend
   java -jar target\banhcanh-0.0.1-SNAPSHOT.jar `
     --spring.profiles.active=csrf-lab `
     --server.address=127.0.0.1 `
     --server.port=8080 `
     --csrf.lab.mode=vulnerable `
     --csrf.lab.cookie-same-site=Lax `
     --csrf.lab.allowed-origins=http://127.0.0.1:3000,http://127.0.0.1:4000
   ```

2. Terminal 2 khởi động Backend `SECURED` (`http://127.0.0.1:8081`, file H2 riêng):
   ```powershell
   Set-Location backend
   java -jar target\banhcanh-0.0.1-SNAPSHOT.jar `
     --spring.profiles.active=csrf-lab `
     --server.address=127.0.0.1 `
     --server.port=8081 `
     --csrf.lab.mode=secured `
     --csrf.lab.cookie-same-site=Strict `
     --csrf.lab.allowed-origins=http://127.0.0.1:3001,http://127.0.0.1:4000 `
     "--spring.datasource.url=jdbc:h2:file:./.local/csrf-lab-secured;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"
   ```

3. Terminal 3 khởi động Frontend `VULNERABLE` (`http://127.0.0.1:3000`):
   ```powershell
   Set-Location frontend
   $env:CSRF_LAB_MODE='vulnerable'
   $env:PORT='3000'
   $env:NODE_ENV='development'
   $env:CSRF_LAB_BACKEND_URL='http://127.0.0.1:8080'
   npm run dev
   ```

4. Terminal 4 khởi động Frontend `SECURED` (`http://127.0.0.1:3001`):
   ```powershell
   Set-Location frontend
   $env:CSRF_LAB_MODE='secured'
   $env:PORT='3001'
   $env:NODE_ENV='development'
   $env:CSRF_LAB_BACKEND_URL='http://127.0.0.1:8081'
   npm run dev
   ```

5. Terminal 5 mở trang kiểm chứng Origin thứ hai (`http://127.0.0.1:4000`):
   ```powershell
   python -m http.server 4000 --bind 127.0.0.1 --directory "security-lab\csrf"
   # Hoặc dùng Node.js nếu không có Python:
   # npx serve -l tcp://127.0.0.1:4000 "security-lab\csrf"
   ```

Lưu ý khi mở trình duyệt trên Windows: luôn truy cập bằng `127.0.0.1` (`http://127.0.0.1:3000`, `http://127.0.0.1:3001`, `http://127.0.0.1:4000/local-origin-verifier.html`), không mở `0.0.0.0`. Hai cổng `3000` và `3001` dùng chung host `127.0.0.1` và chung tên cookie `CSRFLAB_SESSION`, nên hãy mở `3000` ở Cửa sổ Thường và `3001` ở Cửa sổ Ẩn danh để không ghi đè phiên đăng nhập của nhau.

---

## 6. Kịch bản demo nhanh và kết quả quan sát

1. Trên Cửa sổ Thường, mở `http://127.0.0.1:3000`, đăng nhập `csrf_lab_customer / lab-only`, bấm `Reset dữ liệu lab` để `orderCount = 0`.
2. Mở tab mới vào `http://127.0.0.1:4000/local-origin-verifier.html`, mở `F12 -> Network`, tích chọn `Preserve log` rồi bấm nút `1. Gửi Form POST tới VULNERABLE (:3000)`. Request gửi kèm `Cookie: CSRFLAB_SESSION=...` dù không có `X-CSRF-TOKEN`; backend trả `200 OK`, tạo đơn hàng mới (giao tới `99 Duong Thu Nghiem CSRF`, `total_amount = 85000.0`) và đổi `LAB-VOUCHER-20` sang `used`.
3. Kiểm chứng đối chứng ngay trên trang `:4000`: bấm nút `3. Thử gửi Form tới JSON API (:3000)` bị từ chối vì sai `Content-Type` (`415` -> `403`, không tạo đơn). Nếu mở cùng trang bằng hostname `http://localhost:4000` rồi bấm nút `1`, trình duyệt xem `localhost` và `127.0.0.1` là hai site khác nhau nên tự bỏ cookie `SameSite=Lax` (server trả `401`).
4. Trên Cửa sổ Ẩn danh, mở `http://127.0.0.1:3001`, đăng nhập tài khoản mẫu và bấm `Reset dữ liệu lab`. Sau đó mở `http://127.0.0.1:4000/local-origin-verifier.html` trong cùng Cửa sổ Ẩn danh, bấm nút `2. Gửi Form POST tới SECURED (:3001)`. Server trả `HTTP 403 Forbidden`:
   ```json
   {
     "status": 403,
     "error": "CSRF token invalid or access denied"
   }
   ```
   Kiểm tra `/__csrf-lab/order-evidence` giữ nguyên `orderCount = 0` và `LAB-VOUCHER-20` vẫn ở `available`.
5. Quay lại UI `http://127.0.0.1:3001` đặt một đơn hàng bình thường: frontend gọi `GET /__csrf-lab/csrf` lấy token gắn phiên rồi gửi `POST /__csrf-lab/json-orders` kèm header `X-CSRF-TOKEN`, tạo đơn thành công với `HTTP 200 OK`.

---

## 7. Kiểm thử tự động

Chạy lại bộ kiểm thử sau khi chỉnh sửa mã nguồn:

```powershell
# Backend (JDK 17 hoặc JDK 21)
$env:JAVA_HOME='D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2'
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab clean test package

# Chỉ chạy 4 bộ test chuyên biệt CSRF Lab
.\backend\mvnw.cmd -f backend/pom.xml -Pcsrf-lab "-Dtest=CsrfLabGuardAndCookieTest,CsrfLabCookieHeaderTest,CsrfLabVulnerableTest,CsrfLabSecuredTest" test

# Frontend
npm --prefix frontend run lint
npm --prefix frontend test
```

Kết quả ghi nhận gần nhất trên nhánh `csrf-lab`:
- Backend (`-Pcsrf-lab clean test package` trên JDK 21): `53 / 53` ca kiểm thử đạt (`0` lỗi, `0` bỏ qua), trong đó có `13` ca chuyên biệt cho CSRF Lab (`CsrfLabGuardAndCookieTest` 5, `CsrfLabSecuredTest` 4, `CsrfLabVulnerableTest` 3, `CsrfLabCookieHeaderTest` 1).
- Frontend: `tsc --noEmit` đạt `0` lỗi, Vitest v4.1.10 đạt `23 / 23` tệp (`255 / 255` ca kiểm thử).

---

## 8. Những lưu ý khi hiểu về kết quả

- Hai cổng `127.0.0.1:4000` và `127.0.0.1:3000` khác Origin (JavaScript không đọc chéo `localStorage` hay cookie `HttpOnly` của nhau) nhưng vẫn cùng Site, nên `SameSite=Lax` hay `Strict` không tự chặn được yêu cầu `POST` giữa hai cổng này. Đây là lý do vẫn cần Synchronizer Token (`X-CSRF-TOKEN`).
- Các lượt thử trong báo cáo chạy qua HTTP local (`Secure=false`) để tiện trình diễn tại lớp. Để kiểm chứng hành vi gửi cookie `SameSite=None; Secure` giữa hai domain khác hẳn nhau trên HTTPS, xem hướng dẫn trong [docs/csrf-lab-guide.md](docs/csrf-lab-guide.md).
- Khi chụp ảnh báo cáo hoặc chia sẻ log, không dán nguyên văn giá trị cookie `CSRFLAB_SESSION` hay chuỗi `X-CSRF-TOKEN` thật.
