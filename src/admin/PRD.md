# PRD — Hệ thống Quản trị Monorepo "Yêu Mỗi Ngày" (Admin Frontend + Backend)

## 1. Tổng quan & Mục tiêu sản phẩm
**Yêu Mỗi Ngày Admin** là hệ thống quản trị gồm **Frontend (`/admin`)** và **Backend API riêng (`apps/admin-api`)** nằm chung trong **1 monorepo `LoveProject`**. Hệ thống phục vụ việc vận hành, kiểm duyệt dữ liệu, quản lý chi tiêu — thông báo tự động và giám sát sức khỏe hạ tầng cho web **Yêu Mỗi Ngày**.

### Tại sao cần cả Backend & Frontend trong cùng Monorepo?
- **Bảo mật tuyệt đối:** `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDINARY_API_SECRET`, `cron_secret`, và logic reset passcode nằm hoàn toàn trên Node.js Backend (`apps/admin-api`), không bao giờ gửi xuống trình duyệt.
- **Hiệu năng & Xử lý nặng:** Backend xử lý phân trang, tổng hợp dữ liệu lớn, xuất CSV/JSON trực tiếp và dọn tài nguyên Cloudinary mà không làm nặng trình duyệt.
- **Đồng nhất nghiệp vụ 100%:** Backend và Frontend dùng chung TypeScript types (`src/types/app.ts`) và các hàm tính toán thuần (`expenseService.ts`, `recapService.ts`) ngay trong 1 repo.

---

## 2. Đối tượng sử dụng
1. **Super Admin:** Toàn quyền quản lý không gian, reset passcode, chỉnh sửa cấu hình JSON, xóa media Cloudinary, chạy cron, xem audit logs.
2. **Operator (Tùy chọn):** Xem Dashboard, xuất báo cáo chi tiêu, kiểm tra lỗi thông báo, không được phép reset passcode hoặc sửa `theme_config` thô.

---

## 3. Yêu cầu chức năng (Functional Requirements)

### 3.1. Xác thực & Phân quyền Admin
- **FR-01:** Đăng nhập qua Supabase Auth (Email/Password) tại `/admin`.
- **FR-02:** Mọi request từ Admin Frontend tới `/api/admin/*` đều gửi `Authorization: Bearer <jwt>`. Backend xác thực JWT và kiểm tra quyền trong `public.admin_users` (`is_active = true`).
- **FR-03:** Mọi thao tác ghi từ Backend đều lưu vết vào `public.admin_audit_logs` (ai làm, lúc nào, tác động không gian/tài nguyên nào).

### 3.2. Dashboard Tổng quan & Health Check
- **FR-04:** Hiển thị KPI toàn hệ thống từ `GET /api/admin/overview`: số lượng `couple_spaces`, `memories`, `album_media`, `love_chat_messages`, `push_subscriptions`, `love_reminders`.
- **FR-05:** Bảng kiểm tra sức khỏe (`GET /api/admin/health`): kết nối Postgres, trạng thái Cloudinary storage/quota, kiểm tra đủ biến môi trường cho Gemini, Web Push, Email, Telegram.

### 3.3. Quản lý Không gian Cặp đôi (`couple_spaces`)
- **FR-06:** Xem danh sách và chi tiết từng không gian (`slug`, `partner_a_name`, `partner_b_name`, `start_date`, `is_default_passcode`).
- **FR-07:** Cập nhật thông tin không gian & chỉnh sửa `theme_config` / `music_config` với trình kiểm tra JSON hợp lệ.
- **FR-08:** **Reset Passcode:** Cho phép Super Admin đặt lại PIN 4–6 số cho không gian thông qua Backend (`POST /api/admin/spaces/:id/reset-passcode`).

### 3.4. Quản lý Nội dung & Dọn dẹp Media
- **FR-09 (Kỷ niệm & Bản đồ):** Xem/lọc theo tag/tác giả và xóa `memories` / `memory_pins`.
- **FR-10 (Album & Cloudinary):** Lọc `album_media` theo loại (`image` / `video`) và dung lượng; xóa đồng bộ cả file gốc trên Cloudinary lẫn bản ghi DB thông qua Backend.
- **FR-11 (Chat, Love Jar, Vòng quay, Giải trí):** Xem thống kê `love_chat_messages`, dọn tin nhắn lỗi, quản lý `love_wheel_options` & `love_jar_slips`, reset trạng thái `watchParty` hoặc `shortClips` bị kẹt.

### 3.5. Quản lý Chi tiêu & Recap Cuối tháng
- **FR-12:** Xem báo cáo chi tiêu 2 người theo tháng & danh mục (`food`, `date`, `travel`, `shopping`, `bills`, `other`), số tiền đã chốt / chưa chốt và cân đối cần bù.
- **FR-13:** Tải về báo cáo chi tiêu định dạng **CSV** hoặc **JSON** trực tiếp từ Backend (`GET /api/admin/expenses/export`).
- **FR-14:** Xem trạng thái `lastAutoRecapMonth` và kích hoạt tổng kết/nhắc Recap thủ công.

### 3.6. Kênh Thông báo & Cron (`Push`, `Email`, `Telegram`, `Reminders`)
- **FR-15:** Quản lý danh sách `love_reminders` và cấu hình `deepTalkReminder`.
- **FR-16:** Kiểm tra danh sách `push_subscriptions`, cấu hình `emailNotifications` & `telegramNotifications`, bấm gửi test trực tiếp qua Backend.
- **FR-17:** Nút **"Chạy Cron ngay"** từ Backend (`POST /api/admin/cron/run`) để kích hoạt `process-reminders` (dùng `cron_secret` an toàn ở phía server).

### 3.7. Nhật ký thao tác (Audit Logs)
- **FR-18:** Xem, lọc theo loại hành động (`RESET_PASSCODE`, `DELETE_MEDIA`, `UPDATE_SPACE`, `TRIGGER_CRON`...) và thời gian trong `admin_audit_logs`.

---

## 4. Yêu cầu phi chức năng (Non-Functional Requirements)
- **NFR-01 (1 Monorepo - Tách biệt Runtime):** Dùng `npm workspaces` để quản lý Frontend và Backend `apps/admin-api` trong cùng 1 repo `LoveProject`, không lẫn code server vào bundle trình duyệt.
- **NFR-02 (Hiệu năng):** Chunk Admin Frontend tách riêng qua `React.lazy`; API Backend hỗ trợ phân trang server-side (`page`, `limit`).
- **NFR-03 (Kiểm thử):** Có cả test API Backend (Vitest + Supertest / HTTP handler tests) và test giao diện Admin Frontend.
