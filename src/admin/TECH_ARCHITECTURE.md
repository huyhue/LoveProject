# TECH ARCHITECTURE — Hệ thống Quản trị Monorepo (`Frontend + Backend`)

## 1. Tổng quan kiến trúc Monorepo
Hệ thống Quản trị **Yêu Mỗi Ngày Admin** được xây dựng theo mô hình **Single Monorepo** ngay trong `LoveProject`, kết hợp **Frontend (`src/admin/`)** và **Backend Node.js (`apps/admin-api/`)** dùng chung **Shared Types & Domain Logic (`src/types/`, `src/services/`)**:

- **App người dùng cặp đôi (hiện hữu):** giữ nguyên ở `src/` + `supabase/functions/` (không thay đổi luồng hoạt động hiện tại).
- **Admin Frontend:** nằm tại `src/admin/`, tách chunk qua `React.lazy` tại `src/main.tsx` cho đường dẫn `/admin`.
- **Admin Backend (Node.js + TypeScript):** nằm tại `apps/admin-api/` (quản lý qua `npm workspaces` trong `package.json` gốc), chạy REST API tại cổng `4000` (local dev được Vite proxy qua `/api/admin/*`).
- **Database & Hạ tầng dùng chung:** kết nối trực tiếp tới **Supabase Postgres** hiện tại bằng `SUPABASE_SERVICE_ROLE_KEY` (chỉ nằm ở Backend `.env`, tuyệt đối không lộ xuống Frontend), đồng thời tương tác với **Cloudinary**, **Telegram Bot API**, **Email Webhook/Resend**, và **Supabase Edge Functions**.

---

## 2. Sơ đồ kiến trúc tổng thể

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        MONOREPO: LoveProject                               │
│                                                                            │
│  ┌──────────────────────────────┐     ┌─────────────────────────────────┐  │
│  │  Frontend (Vite + React 19)  │     │  Shared Domain (TS)             │  │
│  │  - /       : App Cặp Đôi     │────▶│  - src/types/app.ts             │  │
│  │  - /admin  : src/admin/*     │     │  - expenseService / recapService│  │
│  └──────────────┬───────────────┘     └────────────────┬────────────────┘  │
│                 │ /api/admin/* (Bearer JWT)            │ import trực tiếp  │
│                 ▼                                      ▼                   │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │  Backend Admin API (apps/admin-api — Node.js + Express/Hono + TS)    │  │
│  │  - Verify Supabase Auth JWT + check public.admin_users               │  │
│  │  - Rate limit, Helmet/CORS, Audit Logger                             │  │
│  │  - REST Endpoints: /health, /overview, /spaces, /content,            │  │
│  │                    /expenses, /notifications, /audit-logs            │  │
│  └──────────────┬───────────────────────────────┬───────────────────────┘  │
└─────────────────┼───────────────────────────────┼──────────────────────────┘
                  │ Supabase Service Role         │ HTTPS APIs
                  ▼                               ▼
     ┌─────────────────────────┐     ┌────────────────────────────────────┐
     │  Supabase Postgres      │     │  External Services                 │
     │  - couple_spaces        │     │  - Cloudinary (Usage & Destroy)    │
     │  - space_secrets        │     │  - Telegram / Email / Web Push     │
     │  - memories, album_media│     │  - Supabase Edge Functions         │
     │  - love_chat_messages   │     │    (process-reminders, gemini-chat)│
     │  - admin_users          │     └────────────────────────────────────┘
     │  - admin_audit_logs     │
     └─────────────────────────┘
```

---

## 3. Cấu trúc thư mục Monorepo

```text
LoveProject/
├── package.json                  # Root workspaces: ["apps/*"] + scripts dev:all, build, test
├── vite.config.ts                # Proxy /api/admin -> http://localhost:4000 trong dev
├── src/
│   ├── main.tsx                  # Route /admin -> lazy(src/admin/AdminApp.tsx); còn lại -> App.tsx
│   ├── types/app.ts              # Shared TypeScript interfaces dùng chung cho FE & BE
│   ├── services/                 # Pure domain logic (expenseService, recapService, dateCalculator...)
│   └── admin/                    # Admin Frontend (React + Tailwind)
│       ├── PRD.md
│       ├── TECH_ARCHITECTURE.md
│       ├── PLAN.md
│       ├── AdminApp.tsx
│       ├── context/AdminAuthContext.tsx
│       ├── services/adminApiClient.ts
│       ├── components/
│       │   ├── AdminLayout.tsx
│       │   ├── AdminLoginView.tsx
│       │   └── JsonDiffEditor.tsx
│       └── pages/
│           ├── AdminDashboardPage.tsx
│           ├── SpacesManagerPage.tsx
│           ├── ContentModerationPage.tsx
│           ├── ExpensesRecapPage.tsx
│           ├── NotificationsCronPage.tsx
│           └── AuditLogsPage.tsx
├── apps/
│   └── admin-api/                # Admin Backend (Node.js + TypeScript)
│       ├── package.json
│       ├── tsconfig.json
│       ├── .env.example          # SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLOUDINARY_*, PORT=4000
│       └── src/
│           ├── index.ts          # App bootstrap (Express/Hono, CORS, JSON parser, error handler)
│           ├── config/env.ts     # Validate biến môi trường bắt buộc khi khởi động
│           ├── lib/supabaseAdmin.ts  # Supabase client với service_role key
│           ├── middleware/requireAdmin.ts # Verify JWT + query admin_users + gắn req.adminUser
│           ├── services/
│           │   ├── auditService.ts       # Ghi admin_audit_logs cho mọi mutation
│           │   ├── cloudinaryAdmin.ts    # Lấy usage & xóa asset Cloudinary qua Admin API
│           │   └── healthService.ts      # Kiểm tra trạng thái DB, Edge Functions & env secrets
│           └── routes/
│               ├── overview.ts   # GET /api/admin/overview, GET /api/admin/health
│               ├── spaces.ts     # GET/PATCH /api/admin/spaces, POST /api/admin/spaces/:id/reset-passcode
│               ├── content.ts    # GET/DELETE /api/admin/content/:type (memories, album_media, chat, ...)
│               ├── expenses.ts   # GET /api/admin/expenses/summary, GET /api/admin/expenses/export
│               ├── notify.ts     # POST /api/admin/notify/test, POST /api/admin/cron/run
│               └── audit.ts      # GET /api/admin/audit-logs
└── supabase/
    └── migrations/
        └── 20261221_add_admin_portal.sql
```

---

## 4. Cơ sở dữ liệu bổ sung (`20261221_add_admin_portal.sql`)

### 4.1. `public.admin_users`
```sql
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'operator')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin read own record" ON public.admin_users
  FOR SELECT USING (auth.uid() = user_id);
```

### 4.2. `public.admin_audit_logs`
```sql
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES public.admin_users(user_id),
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_space_id UUID NULL REFERENCES public.couple_spaces(id) ON DELETE SET NULL,
  target_resource TEXT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
```

---

## 5. Thiết kế Backend API (`apps/admin-api`)

### 5.1. Pipeline Middleware
`Request` $\rightarrow$ `CORS & Helmet` $\rightarrow$ `requireAdmin` (trích Bearer JWT $\rightarrow$ `supabaseAdmin.auth.getUser(token)` $\rightarrow$ kiểm tra `admin_users.is_active = true`) $\rightarrow$ `Route Handler` $\rightarrow$ `auditService.log(...)` (với POST/PATCH/DELETE).

### 5.2. Hợp đồng API (REST Endpoints)
- `GET /api/admin/health` — Trả trạng thái kết nối Postgres, Cloudinary và cấu hình biến môi trường (`boolean`, không trả secret).
- `GET /api/admin/overview` — KPI tổng hợp toàn hệ thống (`couple_spaces`, `memories`, `album_media`, `love_chat_messages`, `push_subscriptions`, `love_reminders`).
- `GET /api/admin/spaces` & `GET /api/admin/spaces/:id` — Danh sách & chi tiết cấu hình 1 không gian (ẩn hoàn toàn `space_secrets`).
- `PATCH /api/admin/spaces/:id` — Sửa tên 2 người, `start_date`, `theme_config`, `music_config`.
- `POST /api/admin/spaces/:id/reset-passcode` — Hash SHA-256 PIN mới, cập nhật `space_secrets.passcode_hash` & `couple_spaces.is_default_passcode`.
- `GET /api/admin/content/:resource` — Phân trang & lọc server-side cho `memories`, `memory_pins`, `album_media`, `love_chat_messages`, `love_reminders`, `love_wheel_options`, `love_jar_slips`.
- `DELETE /api/admin/content/:resource/:id` — Xóa bản ghi (nếu `resource === 'album_media'`, xóa file trên Cloudinary trước rồi mới xóa DB).
- `GET /api/admin/expenses/summary?spaceId=&month=` — Tính tổng hợp chi tiêu tháng bằng `computeExpenseMonthlySummary` dùng chung từ `src/services/expenseService.ts`.
- `GET /api/admin/expenses/export?spaceId=&month=&format=csv|json` — Stream file CSV/JSON về trình duyệt.
- `POST /api/admin/notify/test` — Gọi test kênh `push` / `email` / `telegram` cho không gian.
- `POST /api/admin/cron/run` — Lấy `cron_secret` từ `space_secrets` (ở server) và gọi `process-reminders`.
- `GET /api/admin/audit-logs` — Truy vấn `admin_audit_logs` phân trang theo thời gian & action.

---

## 6. Môi trường Dev & Triển khai (Deployment)
- **Dev cục bộ (1 lệnh duy nhất):**
  - `npm run dev:web` (Vite `:5173`, cấu hình `server.proxy['/api/admin'] = 'http://localhost:4000'`).
  - `npm run dev:api` (`tsx watch apps/admin-api/src/index.ts` tại `:4000`).
  - `npm run dev:all` (chạy song song cả FE + BE trong 1 terminal).
- **Production:**
  - Frontend (`dist/`) triển khai lên Vercel / Cloudflare Pages / Netlify (hoặc để `apps/admin-api` serve static nếu chạy 1 VPS).
  - Backend (`apps/admin-api/dist/`) chạy Node 20+ (Render / Railway / Fly.io / VPS), cấu hình biến môi trường `ADMIN_ALLOWED_ORIGINS` khớp domain Frontend.
- **Tách bundle tuyệt đối:** Vite chỉ bundle `src/admin/*` thành chunk riêng cho `/admin`; không kéo code Backend (`apps/admin-api`) hay thư viện Node vào bundle trình duyệt.
