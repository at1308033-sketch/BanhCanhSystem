# Hướng dẫn Push Monorepo Mới & Deploy lên Railway (PostgreSQL + Backend + Frontend)

Kiến trúc đề xuất gồm **1 Monorepo GitHub** (`backend/` + `frontend/`) nối vào **1 Railway Project** với 3 service:
1. **PostgreSQL** (Railway Plugin — tạo DB mới hoàn toàn)
2. **Backend** (Root Directory: `backend`, Dockerfile Java 17 / Spring Boot)
3. **Frontend** (Root Directory: `frontend`, Dockerfile Node 24 / React + Express)

---

## Bước 1: Tạo Git repo sạch & push lên GitHub mới

File `.gitignore` ở thư mục gốc đã loại trừ `target/`, `node_modules/`, `dist/`, `.env*`, `uploads/`, `.agent-memory/`, `.agents/`.

Mở PowerShell tại `D:\HCMUTE\BMW\DAMH` và chạy:

```powershell
git init -b main
git status   # Kiểm tra chỉ có backend/, frontend/, .gitignore, DEPLOY_RAILWAY.md (KHÔNG có .env, target/, node_modules/)
git add .
git commit -m "chore: initial clean monorepo for Railway deployment"
git remote add origin https://github.com/at1308033-sketch/BanhCanhSystem.git
git push -u origin main
```

---

## Bước 2: Tạo Project & Database PostgreSQL trên Railway

1. Đăng nhập [railway.app](https://railway.app) → **New Project**.
2. Chọn **Add Database → PostgreSQL** (tên service mặc định là `Postgres`).
3. Railway tự động sinh biến `DATABASE_URL` (mạng nội bộ `postgres.railway.internal`). Backend đã tích hợp sẵn `DatabaseUrlEnvironmentPostProcessor` tự động đọc `DATABASE_URL` và tự chọn `sslmode=prefer` cho mạng nội bộ Railway (không cần tự tách host/port/user/password).

---

## Bước 3: Deploy Service Backend (`backend/`)

1. Trong cùng Railway Project → **+ New → GitHub Repo** → chọn repo mới vừa push.
2. Vào **Settings** của service Backend:
   - **Root Directory**: `backend`
   - **Builder**: Dockerfile (tự nhận từ `backend/railway.json` & `backend/Dockerfile`)
   - **Healthcheck Path**: `/api/health` (đã khai báo sẵn trong `backend/railway.json`)
   - **Networking → Public Networking → Generate Domain** (VD nhận được `https://banhcanh-be-production.up.railway.app`).
3. Vào tab **Variables** của Backend và thêm các biến sau:

| Biến môi trường | Giá trị | Ghi chú |
|---|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | Tham chiếu trực tiếp tới Railway Postgres |
| `JWT_SECRET` | *(chuỗi ngẫu nhiên >= 32 ký tự)* | Tạo bằng PowerShell: `[Convert]::ToBase64String((1..32 \| % { Get-Random -Max 256 }))` |
| `CORS_ALLOWED_ORIGINS` | `https://<domain-frontend>.up.railway.app` | Điền sau khi tạo domain Frontend ở Bước 4 |
| `FRONTEND_URL` | `https://<domain-frontend>.up.railway.app` | URL redirect sau thanh toán MoMo |
| `APP_SEED_INITIAL_DATA` | `true` *(chỉ lần đầu)* | Tự nạp Menu Bánh Canh, Topping, Khu vực giao, Hạng thành viên, Roles, KM khi DB trống |
| `APP_SEED_DEMO_ADMINS` | `true` *(chỉ lần đầu)* | Tạo tài khoản `superadmin`/`superadmin` và `admin`/`admin` ở lần đầu → **đổi mật khẩu rồi tắt về `false`** |
| `MOMO_ALLOW_MOCK` | `false` | Giữ `false` trên production |

*(Tùy chọn khi tích hợp thêm)*:
- **Lưu ảnh S3 / Railway Bucket / Supabase S3**: `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_BUCKET_NAME`, `SUPABASE_S3_ACCESS_KEY`, `SUPABASE_S3_SECRET_KEY`.
- **Gửi OTP quên mật khẩu (SMTP)**: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USERNAME`, `SMTP_PASSWORD` *(dùng Gmail App Password mới sau khi đã rotate)*.
- **Cổng thanh toán MoMo thật**: `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY`, `MOMO_SECRET_KEY`, `MOMO_REDIRECT_URL`, `MOMO_IPN_URL`.

4. Khi Backend deploy xong, mở trình duyệt kiểm tra:
   - `https://<domain-backend>.up.railway.app/api/health` → trả về `{"status":"UP"}`
   - `https://<domain-backend>.up.railway.app/api/products` → trả về danh sách món Bánh Canh Cá Lóc
   - `https://<domain-backend>.up.railway.app/api/tables` → trả về 9 bàn ăn (`A01`–`A04`, `B01`–`B04`, `VIP01`)

---

## Bước 4: Deploy Service Frontend (`frontend/`)

1. Trong cùng Railway Project → **+ New → GitHub Repo** → chọn **cùng repo monorepo đó**.
2. Vào **Settings** của service Frontend:
   - **Root Directory**: `frontend`
   - **Builder**: Dockerfile (`frontend/railway.json` & `frontend/Dockerfile`)
   - **Healthcheck Path**: `/health` (đã khai báo sẵn trong `frontend/railway.json`)
   - **Networking → Public Networking → Generate Domain** (VD nhận được `https://banhcanh-fe-production.up.railway.app`).
3. Vào tab **Variables** của Frontend và thêm:

| Biến môi trường | Giá trị |
|---|---|
| `VITE_API_URL` | `https://<domain-backend>.up.railway.app/api` |

*(Frontend hỗ trợ đọc `VITE_API_URL` cả lúc build lẫn lúc runtime qua `/runtime-config.js`, nên đổi domain Backend chỉ cần cập nhật biến và Restart service mà không cần rebuild Docker image).*

4. Quay lại service **Backend → Variables**, cập nhật:
   - `CORS_ALLOWED_ORIGINS=https://<domain-frontend>.up.railway.app`
   - `FRONTEND_URL=https://<domain-frontend>.up.railway.app`
   và **Redeploy / Restart** Backend.

---

## Bước 5: Kiểm tra nhanh sau khi lên sóng (Post-Deploy Smoke Test)

1. Mở `https://<domain-frontend>.up.railway.app/health` → `{"status":"ok"}`.
2. Mở `https://<domain-frontend>.up.railway.app/runtime-config.js` → kiểm tra `apiUrl` trỏ đúng domain Backend Railway.
3. Mở trang chủ → kiểm tra thực đơn Bánh Canh Cá Lóc tải đầy đủ, đặt thử 1 đơn **Giao tận nơi**, 1 đơn **Tự đến quán lấy**, và 1 đơn **Ăn tại quán (Bàn A01)**.
4. Đăng nhập `admin` / `superadmin` → kiểm tra tab **Bán Tại Chỗ** (mở bàn, gọi thêm món, chuyển bàn `A01 → B02`, thanh toán trả bàn) và tab **Đơn hàng / Tài xế**.
5. **Đổi mật khẩu** tài khoản `admin` & `superadmin` ngay lập tức, sau đó đổi `APP_SEED_DEMO_ADMINS=false` và `APP_SEED_INITIAL_DATA=false` trên Railway Variables.
