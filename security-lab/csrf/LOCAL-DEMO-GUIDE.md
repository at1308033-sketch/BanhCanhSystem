# Hướng dẫn Demo CSRF Chức Năng Đặt Hàng (Local Only trên Nhánh `csrf-lab`)

Kịch bản này dùng để trình bày trực tiếp trên máy local (`127.0.0.1`) trong 7 đến 10 phút với hai phiên bản chạy song song (`VULNERABLE` và `SECURED`), tách biệt khỏi hệ thống `main` (JWT Bearer).

Nhánh `main` dùng Stateless JWT Bearer (`Authorization: Bearer` đọc từ `localStorage`, `fetch` ép `credentials: 'omit'`, CORS `allowCredentials=false`), nên không tồn tại điều kiện CSRF cổ điển dùng cookie. Nhánh `csrf-lab` bật profile cô lập `@Profile("csrf-lab")` chuyển sang xác thực bằng `HttpSession` cookie (`CSRFLAB_SESSION`) trên H2 cục bộ để chứng minh điều kiện phát sinh CSRF (`vulnerable`) và các lớp phòng chống (`secured`).

---

## Phần 1. Chuẩn bị 5 terminal trước giờ trình bày

Khởi động sẵn hai cặp frontend/backend (`VULNERABLE` và `SECURED`) cùng máy chủ tĩnh tại cổng `4000` để lúc demo chỉ cần chuyển tab trình duyệt.

Kiểm tra tệp `backend\target\banhcanh-0.0.1-SNAPSHOT.jar` đã tồn tại (khởi động Tomcat trong vài giây mà không cần build lại). Khi chạy trực tiếp bằng `java`, dùng JDK 17 hoặc JDK 21 (như `D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2\bin\java.exe` hoặc đường dẫn JDK trên máy bạn).

1. Terminal 1 khởi chạy Backend `VULNERABLE` tại `127.0.0.1:8080`:
   ```powershell
   Set-Location backend
   & "D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2\bin\java.exe" -jar target\banhcanh-0.0.1-SNAPSHOT.jar `
     --spring.profiles.active=csrf-lab `
     --server.address=127.0.0.1 `
     --server.port=8080 `
     --csrf.lab.mode=vulnerable `
     --csrf.lab.cookie-same-site=Lax `
     --csrf.lab.allowed-origins=http://127.0.0.1:3000,http://127.0.0.1:4000
   ```
   Chờ dòng `Started BanhCanhCaLocApplication` trên cổng `8080`.

2. Terminal 2 khởi chạy Backend `SECURED` tại `127.0.0.1:8081` với file H2 riêng:
   ```powershell
   Set-Location backend
   & "D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2\bin\java.exe" -jar target\banhcanh-0.0.1-SNAPSHOT.jar `
     --spring.profiles.active=csrf-lab `
     --server.address=127.0.0.1 `
     --server.port=8081 `
     --csrf.lab.mode=secured `
     --csrf.lab.cookie-same-site=Strict `
     --csrf.lab.allowed-origins=http://127.0.0.1:3001,http://127.0.0.1:4000 `
     "--spring.datasource.url=jdbc:h2:file:./.local/csrf-lab-secured;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"
   ```
   Chờ dòng `Tomcat started on port 8081`.

3. Terminal 3 khởi chạy Frontend `VULNERABLE` tại `http://127.0.0.1:3000`:
   ```powershell
   Set-Location frontend
   $env:CSRF_LAB_MODE='vulnerable'
   $env:PORT='3000'
   $env:NODE_ENV='development'
   $env:CSRF_LAB_BACKEND_URL='http://127.0.0.1:8080'
   npm run dev
   ```

4. Terminal 4 khởi chạy Frontend `SECURED` tại `http://127.0.0.1:3001`:
   ```powershell
   Set-Location frontend
   $env:CSRF_LAB_MODE='secured'
   $env:PORT='3001'
   $env:NODE_ENV='development'
   $env:CSRF_LAB_BACKEND_URL='http://127.0.0.1:8081'
   npm run dev
   ```
   Trong `frontend/server.ts`, Vite tự tắt HMR (`hmr: false`) khi có `CSRF_LAB_MODE` để hai server chạy đồng thời không xung đột.

5. Terminal 5 khởi chạy trang Origin thứ hai tại `http://127.0.0.1:4000`:
   ```powershell
   python -m http.server 4000 --bind 127.0.0.1 --directory "security-lab\csrf"
   ```
   Trang kiểm chứng nằm tại `http://127.0.0.1:4000/local-origin-verifier.html`.

Lưu ý về Cookie Jar: hai địa chỉ `http://127.0.0.1:3000` và `http://127.0.0.1:3001` dùng chung host `127.0.0.1` và chung tên cookie `CSRFLAB_SESSION`. Nếu đăng nhập `:3001` trong cùng cửa sổ trình duyệt với `:3000`, cookie mới sẽ ghi đè phiên cũ. Hãy dùng Cửa sổ Thường cho `VULNERABLE` (`:3000` và `:4000`) và Cửa sổ Ẩn danh cho `SECURED` (`:3001` và `:4000`).

---

## Phần 2. Trình tự thao tác demo trước giảng viên

### Bước 1. Giải thích bối cảnh và kiến trúc (1 phút)
1. Mở Cửa sổ Thường truy cập `http://127.0.0.1:3000`, chỉ vào thanh banner: `CSRF Lab Local · Mode: VULNERABLE · Session Cookie CSRFLAB_SESSION`.
2. Tóm tắt hai điểm cốt lõi: bản chính (`main`) dùng Bearer JWT trong `localStorage` kèm `credentials: 'omit'` nên không dính CSRF cookie; nhánh `csrf-lab` bật cơ chế Session Cookie trên H2 cục bộ để đối chiếu lúc tắt bảo vệ và lúc vá lỗi.

### Bước 2. Đăng nhập nạn nhân và kiểm tra trạng thái sạch (1.5 phút)
1. Trên `http://127.0.0.1:3000`, nhấn `Đăng nhập tài khoản lab →`.
2. Chọn điền nhanh `CSRF Lab: csrf_lab_customer / lab-only` rồi bấm `ĐĂNG NHẬP HỆ THỐNG`.
3. Nhấn `Reset dữ liệu lab` trên thanh banner để đảm bảo `orderCount = 0`.
4. Mở F12 (DevTools) kiểm tra hai nơi:
   - Tab Application -> Cookies -> `http://127.0.0.1:3000`: có cookie `CSRFLAB_SESSION` với cờ `HttpOnly = ✓`, `SameSite = Lax`.
   - Tab Application -> Local Storage -> `http://127.0.0.1:3000`: không có `banhcanh_token`.
5. Nhấn `Xem bằng chứng DB ↗` (mở `/__csrf-lab/order-evidence`; trên Chrome nên tích chọn `Pretty-print` để xem JSON phân cấp rõ): `orderCount` bằng `0`, `orders` rỗng và voucher `LAB-VOUCHER-20` đang ở `"status": "available"`, `"used_at": null`.

### Bước 3. Tấn công CSRF chức năng Đặt hàng ở `VULNERABLE` (2.5 phút)
1. Mở tab mới trong cùng Cửa sổ Thường, truy cập `http://127.0.0.1:4000/local-origin-verifier.html`.
2. Mở F12 -> Network và tích chọn `Preserve log` trước khi bấm gửi để giữ nguyên request khi trình duyệt chuyển trang.
3. Giải thích nhanh: trang cổng `4000` khác Origin với cổng `3000` nên JavaScript không đọc được cookie `HttpOnly` hay `localStorage`. Tuy nhiên khi gửi HTML `<form method="POST" action="http://127.0.0.1:3000/__csrf-lab/orders">` kiểu `application/x-www-form-urlencoded` (Simple Request), trình duyệt tự gửi kèm cookie phiên cùng site `127.0.0.1` và backend đã tắt `CsrfFilter`.
4. Nhấn nút đỏ `1. Gửi Form POST tới VULNERABLE (:3000)`.
5. Kết quả quan sát:
   - Trình duyệt chuyển tới `http://127.0.0.1:3000/__csrf-lab/orders` và trả HTTP `200 OK` kèm JSON đơn hàng mới (mã `BCH000001` nếu H2 đang sạch từ đầu, hoặc `BCH000002` nếu trước đó đã đặt đơn baseline rồi Reset vì auto-increment của H2 tăng tiếp). Các trường ghi nhận đúng thông tin kẻ tấn công điền (`customerName: "Khach Mo Phong CSRF"`, `address: "99 Duong Thu Nghiem CSRF"`, `userId: 1`, `totalAmount: 85000.0`, `membershipVoucherId: 1`).
   - Trong Network (bật Preserve log), chọn `POST orders` để chỉ ra Request Headers có `Cookie: CSRFLAB_SESSION=...` và `Origin: http://127.0.0.1:4000`, nhưng không có `X-CSRF-TOKEN` hay `Authorization`.
6. Quay lại tab `Xem bằng chứng DB ↗` và F5: `orderCount` tăng lên `1`, bảng `orders` chứa đơn giả mạo gắn `user_id = 1`, voucher `LAB-VOUCHER-20` chuyển sang `"status": "used"`. Trong UI mục Theo Dõi Đơn Hàng, nạn nhân cũng nhìn thấy đơn hàng lạ đó.

Để đối chứng thêm ràng buộc Content-Type (30 giây): bấm Back về `:4000`, nhấn nút vàng `3. Thử gửi Form tới JSON API (:3000)` sẽ nhận HTTP `403` (vì `POST /api/orders` dùng `@RequestBody` từ chối `application/x-www-form-urlencoded` bằng `415` và dispatch về `/error` -> `403`, không tạo đơn).

### Bước 4. Chạy lại trên bản vá `SECURED` (2.5 phút)
1. Mở Cửa sổ Ẩn danh (Incognito) truy cập `http://127.0.0.1:3001`, xác nhận banner hiển thị `Mode: SECURED`.
2. Đăng nhập `csrf_lab_customer / lab-only`, nhấn `Reset dữ liệu lab`.
3. Mở F12 -> Application -> Cookies thấy `CSRFLAB_SESSION` mang `SameSite = Strict`, `HttpOnly = ✓`. Mở tab `Xem bằng chứng DB ↗` xác nhận `orderCount = 0`.
4. Trong cùng Cửa sổ Ẩn danh, mở tab `http://127.0.0.1:4000/local-origin-verifier.html`, bật Preserve log trong Network, nhấn nút xanh `2. Gửi Form POST tới SECURED (:3001)`.
5. Kết quả quan sát: server từ chối bằng HTTP `403 Forbidden` và trả JSON:
   ```json
   {
     "status": 403,
     "error": "CSRF token invalid or access denied"
   }
   ```
   Tải lại tab `Xem bằng chứng DB ↗`: `orderCount` giữ nguyên `0` và voucher `LAB-VOUCHER-20` giữ `"status": "available"`.
6. Đặt đơn hợp lệ trực tiếp trên UI `http://127.0.0.1:3001` (vào Thực Đơn, thêm món `Bánh Canh Cá Lóc Lab`, Tiến Hành Đặt Hàng, tích xác nhận khu vực giao và Xác Nhận Đặt Hàng). Trong Network thấy hai request nối tiếp trả `200 OK`: `GET /__csrf-lab/csrf` lấy token gắn phiên, rồi `POST /__csrf-lab/json-orders` đính kèm header `X-CSRF-TOKEN`.

---

## Phần 3. Giải đáp các câu hỏi phản biện thường gặp

| Câu hỏi thường gặp | Trả lời theo cấu hình thực tế trong mã nguồn |
| --- | --- |
| Tại sao từ `:4000` gửi sang `:3000` lại thành công dù đều ở `127.0.0.1`? | Hai cổng là khác Origin (SOP chặn JS đọc DOM, `localStorage` và cookie `HttpOnly` của nhau), nhưng dùng chung host `127.0.0.1` nên trình duyệt xếp là cùng Site và tự gửi cookie `SameSite=Lax` hay `SameSite=Strict`. Điều này chứng minh `SameSite` không thay thế được Synchronizer CSRF Token. |
| Nếu là hai domain khác nhau (Cross-Site thật) thì `SameSite=Lax` có chặn được POST không? | Có. Trình duyệt hiện đại bỏ cookie `SameSite=Lax` trong `POST` form cross-site (có thể kiểm chứng ngay bằng cách mở trang verifier bằng hostname `http://localhost:4000`). Nếu muốn chạy bài test cross-site khi cookie vẫn gửi, repo có sẵn profile `application-csrf-lab-https.properties` dùng `SameSite=None; Secure`. |
| Vì sao endpoint đặt hàng gốc `POST /api/orders` không dính lỗi này? | Do hai rào cản phối hợp: luồng chính dùng `Authorization: Bearer` đọc từ `localStorage` kèm `credentials: 'omit'` thay vì cookie, và `OrderController#createOrder` dùng `@RequestBody` chỉ nhận `application/json`. |
| Liệu profile `csrf-lab` có vô tình chạy trên server production không? | Không. `CsrfLabEnvironmentGuard` chặn khởi chạy ngay từ bước nạp Environment nếu có profile `prod`, `production`, `railway`, `render`, `staging`, nếu có `DATABASE_URL`, nếu `server.address` khác `127.0.0.1` hoặc dùng database ngoài H2 cục bộ; phía frontend `csrf-lab-server.ts` cũng ném lỗi khi `NODE_ENV=production`. |

---

## Phần 4. Tổng hợp bằng chứng phục vụ báo cáo

Trong thư mục `security-lab/csrf/evidence/` đã có sẵn 7 ảnh kiểm chứng từ Playwright MCP và báo cáo đối chiếu tại `security-lab/csrf/reports/CSRF-SECURITY-REPORT.md`. Hồ sơ báo cáo hoàn chỉnh [BaoCao_CSRF_BMW.docx](../../BaoCao_CSRF_BMW.docx) được trình bày theo 7 chương kèm Tài liệu tham khảo và Phụ lục:

1. Chương 1: Tổng quan đề tài và đối chiếu `main` với `csrf-lab`.
2. Chương 2: Cơ sở lý thuyết về CSRF, quản lý `HttpSession`, đánh đổi JWT và `SameSite` Cookie.
3. Chương 3: Phân tích kiến trúc BanhCanhSystem, `POST /api/orders` và chốt chặn `CsrfLabEnvironmentGuard`.
4. Chương 4: Cài đặt thực nghiệm tấn công (`VULNERABLE`), phòng vệ nhiều lớp (`SECURED`) và công cụ cổng `4000`.
5. Chương 5: Kết quả kiểm chứng trên trình duyệt, đối chiếu bảng `orders`/`membership_vouchers` trong H2 và tổng hợp test tự động (53/53 backend JDK 21 qua `-Pcsrf-lab`, 255/255 frontend Vitest và `tsc --noEmit` 0 lỗi).
6. Chương 6: Đánh giá bảo mật các cấu hình và các lưu ý vận hành thực tế (`CORS_ALLOWED_ORIGINS`, CSP cho `localStorage`).
7. Chương 7 và Phụ lục: Kết luận, hướng phát triển (BFF, TLS cục bộ, Security Headers), kịch bản demo và mã nguồn xoay vòng phiên.

Lưu ý khi chụp ảnh cho báo cáo: không đưa nguyên văn chuỗi cookie `CSRFLAB_SESSION` hay token `X-CSRF-TOKEN` thật vào phần nội dung văn bản; trên Chrome khi mở `/__csrf-lab/order-evidence` hãy bật `Pretty-print` để JSON dễ đọc.

---

## Phần 5. Xử lý nhanh các lỗi hay gặp lúc demo

- Gặp `403 Invalid CORS request` ngay ở mode `vulnerable`: do thiếu `,http://127.0.0.1:4000` trong `--csrf.lab.allowed-origins` khi khởi động backend `:8080`.
- Gặp `401 Authentication required` ở Bước 3 hoặc Bước 4: do đăng nhập cả `:3000` và `:3001` trong cùng một cửa sổ trình duyệt làm cookie `CSRFLAB_SESSION` đè nhau. Phải mở hai cửa sổ riêng (Thường và Ẩn danh).
- Trình duyệt còn giữ JWT cũ từ lúc chạy nhánh `main`: mở F12 -> Console chạy `localStorage.clear()`, F5 lại trang rồi đăng nhập lại.
- Cổng `3000`, `3001`, `4000`, `8080` hoặc `8081` bị chiếm bởi tiến trình cũ: kiểm tra bằng `Get-NetTCPConnection -LocalPort 3000,3001,4000,8080,8081 -ErrorAction SilentlyContinue` và tắt PID cũ trước khi chạy lại.
- Mất dòng log `POST orders` trong Network khi form chuyển trang: nhớ tích sẵn `Preserve log` trước khi bấm nút gửi ở cổng `4000`.
