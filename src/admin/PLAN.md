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

---

## Phase 6: CRM Shell, Design System & Command Palette (`Ctrl+K`)
- [x] **6.1. Nâng cấp `AdminLayout.tsx` theo chuẩn CRM**
  - Hỗ trợ thu gọn/mở rộng Sidebar (Collapsible Rail), Breadcrumb động theo module/bản ghi đang xem, và thanh Topbar chứa Global Search + Quick Actions.
  - Thêm **Command Palette (`Ctrl+K` / `Cmd+K`)** cho phép tìm nhanh không gian cặp đôi, chuyển trang hoặc kích hoạt nhanh các tác vụ (Xuất CSV, Chạy Cron, Mở Audit Logs).
- [x] **6.2. Hệ thống Feedback & Shared UI Components (`src/admin/components/`)**
  - Tạo `AdminToastProvider.tsx` (thông báo nổi góc màn hình thay thế banner tĩnh), `AdminConfirmDialog.tsx` (modal xác nhận thao tác nguy hiểm chuẩn CRM), và `AdminSkeleton.tsx` (loading skeleton cho KPI cards & bảng dữ liệu).
  - Tạo `AdminDataTable.tsx` dùng chung: sticky header, sắp xếp cột (sorting), chọn nhiều dòng (bulk checkbox), thanh công cụ nổi khi chọn dòng, và phân trang chuẩn CRM.

## Phase 7: CRM Analytics Dashboard & Trực quan hóa dữ liệu
- [x] **7.1. Backend Analytics Endpoint (`apps/admin-api/src/routes/overview.ts`)**
  - Bổ sung `GET /api/admin/analytics` trả về chuỗi thời gian 30 ngày / 6 tháng (tin nhắn chat, kỷ niệm mới, dung lượng media, tổng chi tiêu theo tháng & phân bổ danh mục).
- [x] **7.2. Biểu đồ & Activity Feed trên `AdminDashboardPage.tsx`**
  - Tích hợp Sparkline xu hướng trên từng KPI card, biểu đồ cột/đường hoạt động theo thời gian và biểu đồ phân bổ chi tiêu (SVG thuần gọn nhẹ, không tăng bundle).
  - Bổ sung **Recent Activity Feed** (5–10 thao tác Admin mới nhất từ `admin_audit_logs`) và khối **Quick Actions** ngay trên Dashboard.

## Phase 8: Workspace CRM 360°, Bulk Moderation & Slide-over Inspector
- [x] **8.1. Nâng cấp `SpacesManagerPage.tsx` thành Customer 360° View**
  - Bảng/danh sách cặp đôi có ô tìm kiếm, bộ lọc (trạng thái PIN mặc định, đã bật Email/Telegram/Push) và **Slide-over Detail Drawer** hiển thị đầy đủ hồ sơ cặp đôi, thống kê sử dụng, Reset PIN và `JsonDiffEditor.tsx`.
- [x] **8.2. Nâng cấp `ContentModerationPage.tsx` (Preview, Filter & Bulk Delete)**
  - Bổ sung lọc theo `spaceId`, tìm kiếm nội dung, xem trước ảnh/video Cloudinary ngay trong Slide-over Drawer và chọn nhiều mục để xóa hàng loạt (`POST /api/admin/content/:resource/bulk-delete` kèm audit log).
- [x] **8.3. Nâng cấp `ExpensesRecapPage.tsx` & `AuditLogsPage.tsx`**
  - Bộ lọc nâng cao theo khoảng ngày, danh mục, người chi / admin thực hiện và action; bấm vào từng dòng Audit Log để mở **Slide-over JSON Inspector** xem chi tiết `details` trực quan.

## Phase 9: Hoàn thiện Trải nghiệm CRM & Kiểm thử hồi quy
- [x] **9.1. Theme, Responsive & Keyboard Shortcuts**
  - Thêm nút chuyển Dark/Light CRM mode (lưu preference), tối ưu hiển thị bảng/drawer trên tablet & mobile, hỗ trợ phím tắt `Esc` đóng Drawer/Palette.
- [x] **9.2. Kiểm thử & Nghiệm thu**
  - Bổ sung unit/integration test cho endpoint `/api/admin/analytics`, `bulk-delete`, `CommandPalette`, `AdminDataTable` và các luồng Drawer mới.
  - Chạy `npm test`, `npm run build` và `npm run build:api` đảm bảo 100% pass và tách chunk `/admin` độc lập.

---

## Phase 10: Gemini AI Backend Gateway & Trợ lý CRM Copilot
- [x] **10.1. Cấu hình Gemini Backend (`apps/admin-api/src/config/env.ts`, `services/geminiAdmin.ts`)**
  - Thêm `GEMINI_API_KEY` và `GEMINI_MODEL` vào `apps/admin-api/.env.example` & `env.ts`; xây dựng `services/geminiAdmin.ts` gọi Google Gemini REST API (`generateContent` + JSON Schema) an toàn phía server.
  - Bổ sung trạng thái `geminiConfigured` vào `GET /api/admin/health` và hiển thị trên Service Health Monitor.
- [x] **10.2. Backend AI Copilot Route (`apps/admin-api/src/routes/ai.ts`)**
  - Triển khai `POST /api/admin/ai/copilot` nhận câu hỏi của Admin kèm ngữ cảnh số liệu hiện tại, trả về câu trả lời + gợi ý thao tác nhanh, và ghi Audit Log `AI_COPILOT_QUERY`.
- [x] **10.3. Giao diện `AdminAiCopilotDrawer.tsx` trên `AdminLayout.tsx`**
  - Thêm nút **"AI Copilot"** trên Topbar (kèm phím tắt `Ctrl+J` & mục trong Command Palette) để mở khung chat Gemini AI mọi lúc trong trang Admin.

## Phase 11: Gemini AI Phân tích Dữ liệu, Chi tiêu & Tạo Recap
- [x] **11.1. AI Executive Insights trên `AdminDashboardPage.tsx`**
  - Thêm endpoint `POST /api/admin/ai/insights` và nút **"Phân tích AI"** trên Dashboard để Gemini tóm tắt xu hướng 6 tháng / 30 ngày, chỉ ra điểm bất thường và đề xuất hành động.
- [x] **11.2. AI Tư vấn Chi tiêu & Soạn Monthly Recap trên `ExpensesRecapPage.tsx`**
  - Thêm endpoint `POST /api/admin/ai/expense-advice` giúp Gemini phân tích cơ cấu chi tiêu tháng của cặp đôi, gợi ý cân đối ngân sách và tự động soạn bản nháp Monthly Recap ấm áp.

## Phase 12: Gemini AI Kiểm duyệt, Audit Bảo mật & Soạn Thông báo
- [x] **12.1. AI Content Moderation trên `ContentModerationPage.tsx`**
  - Thêm endpoint `POST /api/admin/ai/moderate` để Gemini rà soát nhanh danh sách `memories`, `love_chat_messages`, `love_jar_slips`, gắn nhãn an toàn/nhạy cảm hoặc gợi ý tóm tắt.
- [x] **12.2. AI Security Audit Reviewer trên `AuditLogsPage.tsx`**
  - Thêm endpoint `POST /api/admin/ai/audit-summary` để Gemini phân tích nhật ký `admin_audit_logs`, cảnh báo thao tác rủi ro cao (Reset PIN, Bulk Delete) và tóm tắt báo cáo phiên làm việc.
- [x] **12.3. AI Notification Composer trên `NotificationsCronPage.tsx`**
  - Thêm endpoint `POST /api/admin/ai/compose-notification` giúp Gemini viết nhanh nội dung lời nhắc Deep Talk, thông báo kỷ niệm hoặc tin nhắn test cho Email, Telegram và Web Push.

## Phase 13: Kiểm thử & Nghiệm thu Tích hợp Gemini AI
- [ ] **13.1. Backend & Frontend AI Tests**
  - Mock Gemini API trong `apps/admin-api/src/__tests__/adminApi.test.ts` (test `/api/admin/ai/copilot`, `/insights`, `/moderate` và trạng thái 503 khi thiếu `GEMINI_API_KEY`).
  - Bổ sung integration test cho `AdminAiCopilotDrawer` và các nút AI trên Dashboard/Audit trong `src/admin/__tests__/AdminApp.test.tsx`.
  - Chạy `npm test`, `npm run build` và `npm run build:api` pass 100%, giữ bundle `/` tách biệt hoàn toàn.
