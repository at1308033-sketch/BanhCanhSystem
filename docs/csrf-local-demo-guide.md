# Trình bày bảo vệ CSRF trên database local

Bản demo trên nhánh này chạy ở chế độ bảo vệ, với frontend ở `http://127.0.0.1:3000`, backend ở `127.0.0.1:8080` và file H2 `backend/.local/csrf-system.mv.db`. Dùng tài khoản mẫu `csrf_demo` và nút điền tài khoản thử nghiệm trong hộp đăng nhập.

## 1. Chiếu kết quả trước bảo vệ đã ghi lại

Mở các bản ghi [trước khi khởi động lại](csrf-evidence/database-row-before-restart.txt) và [sau khi khởi động lại](csrf-evidence/database-row-after-restart.txt) từ lần trình bày trước. Chỉ vào cùng `username` và `id`, giá trị `99 Duong Tan Cong` ở cột `address`, và `updated_at` giống nhau qua lần khởi động lại. ID trong lần ghi là `5`, còn kết quả trên máy khác có thể dùng ID khác. Đây là bằng chứng địa chỉ đã được ghi xuống H2 và còn tồn tại sau khi phiên đăng nhập kết thúc.

## 2. Chuyển sang chế độ bảo vệ

Nếu máy chưa có dependency, cài chúng và đóng gói backend từ PowerShell ở thư mục gốc. Dùng JDK 17 và Node.js 22 trở lên.

```powershell
npm --prefix frontend ci
.\demos\csrf\maven.ps1 -MavenArguments @('-f', 'backend/pom.xml', '-Pcsrf-local', '-DskipTests', 'package')
```

Nếu backend đã chạy, kiểm tra trạng thái.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/csrf-demo/info
```

Khi kết quả hiện `mode = protected`, `storage = database` và `table = users`, chuyển sang bước 3. Nếu cần chuyển chế độ, dừng frontend và backend bằng `Ctrl+C` trong terminal đã mở chúng. Giữ lại file H2 để dùng cùng bản ghi. Mở hai terminal PowerShell ở thư mục gốc.

```powershell
# Terminal 1
.\demos\csrf\start-main-backend.ps1 -Mode protected
```

```powershell
# Terminal 2
.\demos\csrf\start-main-web.ps1 -Mode protected
```

Maven profile đưa driver H2 vào JAR, còn script bật Spring profile `csrf-local` khi chạy. Tải lại web và đăng nhập lại sau khi khởi động lại backend.

## 3. Đọc bảng `users` và kiểm tra lưu hợp lệ

1. Vào **Tài khoản → Địa chỉ giao hàng → Xem bản ghi database ↗**. Ghi lại `id`, `address` và `updated_at`. Nếu backend vừa được chuyển chế độ, đọc bản ghi trước khi bấm khôi phục để cho thấy nó vẫn còn trên đĩa.
2. Bấm **Khôi phục địa chỉ mẫu**, sau đó tải lại tab bản ghi. `address` dự kiến là `12 Duong Ban Dau (du lieu gia)`. Lấy mốc `updated_at` sau khi khôi phục.
3. Chiếu báo cáo kiểm thử `backend/target/surefire-reports/com.example.banhcanh.CsrfDatabaseProtectedTest.txt` sau khi chạy lệnh kiểm thử ở cuối tài liệu. Kiểm thử xác nhận yêu cầu thiếu token, token sai hoặc token thuộc phiên khác nhận HTTP `403` và địa chỉ đọc từ bảng vẫn giữ nguyên.
4. Ngay trên web, bấm **Chỉnh Sửa**, nhập `34 Duong Hop Le` vào trường **Địa chỉ giao hàng** rồi bấm **Lưu**. Tải lại tab bản ghi và đối chiếu cùng `id`, địa chỉ mới và `updated_at` mới. Dùng **Tải lại thông tin** để đối chiếu giao diện với dữ liệu vừa đọc.
5. Nếu cần chiếu SQL trực tiếp, dừng backend rồi chạy `.\demos\csrf\inspect-main-db.ps1`. Script mở file hiện có ở chế độ chỉ đọc. Khi H2 báo file đang bị khóa, dùng tab **Xem bản ghi database ↗** trong lúc backend chạy.

```sql
SELECT id, username, address, updated_at
FROM users
WHERE username = 'csrf_demo';
```

## 4. Giải thích code với giảng viên

| Mở file trong workspace | Nói ngắn gọn |
| --- | --- |
| `CsrfLocalSecurity.java` | Filter chain của Spring Security bảo vệ các endpoint của profile local. `HttpSessionCsrfTokenRepository` gắn token với phiên. Ở chế độ bảo vệ, `CsrfFilter` kiểm tra token trước khi gọi controller. |
| `ProfileSection.tsx` và `csrf-demo.ts` | Nút **Lưu** đi qua `ApiService.updateUser`. Adapter local gọi `demoPost`, lấy token từ backend và gửi token trong header cùng phiên đăng nhập. |
| `CsrfLocalController.java` và `UserController.java` | Controller local lấy ID từ tài khoản mẫu đã xác thực. `UserController.updateUser` kiểm tra quyền, gán `address` và `updatedAt`, rồi gọi `UserRepository.save` để ghi vào `users`. |
| `CsrfLocalController.java`, phương thức `proof` | `JdbcTemplate` chạy `SELECT` theo ID tài khoản đã xác thực. Tab bản ghi hiển thị dữ liệu đọc trực tiếp từ H2. |
| `SecurityConfig.java` | API thông thường xác thực bằng Bearer JWT. Phần demo sử dụng cookie phiên trên profile `csrf-local` để minh họa CSRF token. |

Câu chốt có thể dùng khi trình bày. “Nhóm đối chiếu cùng một bản ghi trong bảng `users`. Khi thiếu token hợp lệ, Spring chặn request trước bước ghi. Khi lưu từ form của website, token đúng phiên đi cùng request, nên địa chỉ mới được ghi xuống H2.”

## Chạy kiểm thử bảo vệ

```powershell
.\demos\csrf\maven.ps1 -MavenArguments @('-f', 'backend/pom.xml', '-Pcsrf-local', '-Dtest=CsrfDatabaseProtectedTest,CsrfLocalGuardTest', 'test')
npm --prefix frontend test
```

Backend kiểm thử dùng một file H2 riêng cho test. File H2 tạo trên máy khi chạy demo nằm ở `backend/.local/` và được Git bỏ qua.
