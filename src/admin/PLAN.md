# PLAN — Lộ trình Xây dựng Hệ thống Quản trị Monorepo (`Frontend + Backend`)

> Thứ tự ưu tiên tài liệu theo `.agents/rules/agents-rule.md`:
> `TECH_ARCHITECTURE.md` $\rightarrow$ `PRD.md` $\rightarrow$ `PLAN.md`.
> Sau khi hoàn thành mỗi task, đánh dấu `[x]` và ghi chú thay đổi.

---

## Phase 1: Thiết lập Monorepo & Database Migration
- [x] **1.1. Cấu hình `npm workspaces` tại root `package.json` & Vite Proxy**
  - Khai báo `"workspaces": ["apps/*"]` trong `package.json`.
  - Thêm scripts `dev:web`, `dev:api`, `dev:all`, `build:api`, `test:api` (kèm `scripts/dev-all.mjs` và workspace `apps/admin-api/package.json`).
  - Cấu hình `server.proxy['/api/admin']` trỏ về `http://localhost:4000` trong `vite.config.ts`.
- [x] **1.2. Tạo & chạy SQL Migration (`supabase/migrations/20261221_add_admin_portal.sql`)**
  - Tạo bảng `public.admin_users` và `public.admin_audit_logs` kèm RLS và index.
  - Áp dụng migration `add_admin_portal` thành công lên Supabase project `uyrtqqjujmflenjydgbh`.

## Phase 2: Xây dựng Backend Admin API (`apps/admin-api`)
- [x] **2.1. Khởi tạo package `apps/admin-api`**
  - Thiết lập `package.json`, `tsconfig.json`, `.env.example`, `scripts/build.mjs`, `src/config/env.ts`, `src/lib/supabaseAdmin.ts` (dùng `service_role`).
  - Khởi tạo HTTP router (`src/lib/httpRouter.ts`) với CORS, security headers, JSON body parser và xử lý lỗi tập trung.
- [x] **2.2. Middleware xác thực & Audit Logger**
  - Xây dựng `middleware/requireAdmin.ts` (xác thực Bearer JWT từ Supabase Auth + kiểm tra `admin_users.is_active = true` + phân quyền `super_admin` / `operator`).
  - Xây dựng `services/auditService.ts` ghi vào `admin_audit_logs`.
- [x] **2.3. Triển khai các Route Modules Backend**
  - `routes/overview.ts`: `GET /api/admin/overview`, `GET /api/admin/health` (kèm `services/healthService.ts`).
  - `routes/spaces.ts`: `GET /spaces`, `GET /spaces/:id`, `PATCH /spaces/:id`, `POST /spaces/:id/reset-passcode`.
  - `routes/content.ts`: `GET /content/:resource` (phân trang) và `DELETE /content/:resource/:id` (tích hợp `services/cloudinaryAdmin.ts` xóa file Cloudinary khi xóa `album_media`).
  - `routes/expenses.ts`: `GET /expenses/summary` (dùng lại `computeExpenseMonthlySummary` từ `src/services/expenseService.ts`) và `GET /expenses/export` (CSV/JSON).
  - `routes/notify.ts`: `POST /notify/test` và `POST /cron/run` (gọi `process-reminders` bằng `cron_secret`).
  - `routes/audit.ts`: `GET /audit-logs`.

## Phase 3: Xây dựng Khung Frontend Admin (`src/admin`)
- [x] **3.1. Tách Entry Route `/admin` trong `src/main.tsx`**
  - Khi pathname bắt đầu bằng `/admin`, lazy-load `src/admin/AdminApp.tsx` (tách hoàn toàn khỏi bundle người dùng `/`).
- [x] **3.2. Xác thực & API Client (`AdminAuthContext.tsx`, `AdminLoginView.tsx`, `adminApiClient.ts`)**
  - Đăng nhập Supabase Auth (`ymn_admin_auth_session`), đối chiếu bảng `admin_users` và tự đính kèm `Authorization: Bearer <token>` khi gọi `/api/admin/*`.
- [x] **3.3. Layout quản trị (`AdminLayout.tsx`)**
  - Sidebar + mobile drawer điều hướng 6 module, hiển thị email/role Admin đang đăng nhập, liên kết quay lại `/` và nút Đăng xuất.

## Phase 4: Các Màn hình Nghiệp vụ Frontend Admin
- [x] **4.1. `AdminDashboardPage.tsx`:** KPI tổng hợp & bảng Service Health Monitor.
- [x] **4.2. `SpacesManagerPage.tsx`:** Danh sách/chi tiết không gian, sửa metadata, form Reset PIN, và `JsonDiffEditor.tsx` cho `theme_config` / `music_config`.
- [x] **4.3. `ContentModerationPage.tsx`:** Quản lý & xóa `memories`, `memory_pins`, `album_media` (hiển thị dung lượng & xóa đồng bộ Cloudinary), `love_chat_messages`, `love_reminders`, `love_wheel_options`, `love_jar_slips`.
- [x] **4.4. `ExpensesRecapPage.tsx`:** Thống kê chi tiêu tháng, số dư 2 người và nút tải xuống CSV/JSON từ Backend.
- [x] **4.5. `NotificationsCronPage.tsx`:** Quản lý `love_reminders`, `push_subscriptions`, cấu hình Email/Telegram, nút test từng kênh và **"Chạy Cron ngay"**.
- [x] **4.6. `AuditLogsPage.tsx`:** Bảng nhật ký thao tác Admin có bộ lọc.

## Phase 5: Kiểm thử & Nghiệm thu Monorepo
- [x] **5.1. Backend Tests (`apps/admin-api/src/__tests__/`)**
  - Test middleware `requireAdmin` (401/403), route `spaces`, `expenses/export`, `reset-passcode` và `auditService`.
- [x] **5.2. Frontend Admin Tests (`src/admin/__tests__/`)**
  - Test login flow, Dashboard KPI, Reset PIN, xuất CSV và Audit Logs.
- [x] **5.3. Kiểm tra Build & Bundle Isolation**
  - Chạy `npm test` (toàn bộ unit + integration tests của cả web, admin FE và admin BE đều pass).
  - Chạy `npm run build` (`tsc --noEmit && vite build`) và `npm run build:api`, xác minh chunk trang chủ `/` không tăng dung lượng.
