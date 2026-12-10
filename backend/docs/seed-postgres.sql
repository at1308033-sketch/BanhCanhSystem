-- =====================================================================
-- Optional PostgreSQL Reference Seed (Bánh Canh Cá Lóc + Giao Hàng + Bán Tại Chỗ)
-- Lưu ý:
-- 1. Hibernate (spring.jpa.hibernate.ddl-auto=update) tự tạo toàn bộ bảng khi Backend khởi động.
-- 2. Cách dễ nhất là bật env APP_SEED_INITIAL_DATA=true trên Railway ở lần boot đầu tiên
--    (InitialCatalogSeedRunner + DiningTableSeedRunner tự nạp dữ liệu idempotent).
-- 3. File SQL này dùng khi bạn muốn nạp thủ công trực tiếp qua Railway PostgreSQL Query tab.
-- =====================================================================

INSERT INTO roles (name, display_name, description, is_active, created_at)
VALUES
  ('SUPER_ADMIN', 'Quản trị tối cao', 'Toàn quyền quản lý hệ thống và phân quyền', true, NOW()),
  ('ADMIN', 'Quản lý quán', 'Quản lý thực đơn, đơn hàng, bàn ăn và tài xế', true, NOW()),
  ('DRIVER', 'Tài xế giao hàng', 'Nhận chuyến giao, cập nhật vị trí và trạng thái giao hàng', true, NOW()),
  ('CUSTOMER', 'Khách hàng', 'Đặt món online, ăn tại quán và tích điểm thành viên', true, NOW())
ON CONFLICT (name) DO NOTHING;

INSERT INTO dining_tables (table_number, capacity, position, status, is_active, created_at, updated_at)
VALUES
  ('A01', 4, 'Khu A - Trong nhà', 'available', true, NOW(), NOW()),
  ('A02', 4, 'Khu A - Trong nhà', 'available', true, NOW(), NOW()),
  ('A03', 4, 'Khu A - Trong nhà', 'available', true, NOW(), NOW()),
  ('A04', 4, 'Khu A - Trong nhà', 'available', true, NOW(), NOW()),
  ('B01', 6, 'Khu B - Sân vườn', 'available', true, NOW(), NOW()),
  ('B02', 6, 'Khu B - Sân vườn', 'available', true, NOW(), NOW()),
  ('B03', 6, 'Khu B - Sân vườn', 'available', true, NOW(), NOW()),
  ('B04', 6, 'Khu B - Sân vườn', 'available', true, NOW(), NOW()),
  ('VIP01', 8, 'Phòng VIP - Máy lạnh', 'available', true, NOW(), NOW())
ON CONFLICT (table_number) DO NOTHING;

INSERT INTO categories (name, slug, description, display_order, is_active, created_at, updated_at)
VALUES
  ('Bánh Canh Cá Lóc', 'banh-canh-ca-loc', 'Món chính nấu nước dùng xương cá và củ nén thơm lừng', 1, true, NOW(), NOW()),
  ('Đồ Ăn Kèm', 'do-an-kem', 'Topping thêm & quẩy giòn ăn kèm bánh canh', 2, true, NOW(), NOW()),
  ('Đồ Uống', 'do-uong', 'Thức uống giải nhiệt nhà nấu', 3, true, NOW(), NOW()),
  ('Combo', 'combo', 'Combo tiết kiệm cho 1-2 người', 4, true, NOW(), NOW())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO promotions (code, name, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, used_count, start_date, end_date, is_active, created_at)
VALUES
  ('HUEMON', 'Ưu đãi chuẩn vị miền Trung 10%', 'Giảm 10% tối đa 30.000đ cho đơn từ 50.000đ', 'percentage', 10, 50000, 30000, 500, 0, NOW(), NOW() + INTERVAL '1 year', true, NOW()),
  ('FREESHIP', 'Miễn phí giao hàng nội thành', 'Miễn phí giao hàng cho đơn từ 80.000đ', 'fixed_amount', 15000, 80000, 20000, 500, 0, NOW(), NOW() + INTERVAL '1 year', true, NOW()),
  ('BANHCANH20', 'Giảm 20.000đ cho đơn từ 120.000đ', 'Giảm trực tiếp 20.000đ', 'fixed_amount', 20000, 120000, 20000, 300, 0, NOW(), NOW() + INTERVAL '1 year', true, NOW())
ON CONFLICT (code) DO NOTHING;
