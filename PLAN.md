# PLAN — Lộ trình triển khai Yêu Mỗi Ngày (Gia Huy & Thanh Yên)

**Quy trình làm việc chuẩn của dự án:**  
`1. Planning` ➔ `2. Design (Google Stitch)` ➔ `3. Download Design Stitch` ➔ `4. Code (Convert Design to React Component)`

---

## Giai đoạn 1: Planning (Đã hoàn thành)
- [x] Phỏng vấn & chốt toàn bộ yêu cầu sản phẩm, lưu trữ cục bộ, cơ chế Read-only/Passcode, Hybrid Daily Reset, Dual Audio và Love Jar.
- [x] Hoàn thiện [PRD.md](./PRD.md) — Tài liệu yêu cầu sản phẩm.
- [x] Hoàn thiện [TECH_ARCHITECTURE.md](./TECH_ARCHITECTURE.md) — Kiến trúc kỹ thuật, schema dữ liệu và giải pháp nén ảnh/âm thanh.
- [x] Hoàn thiện [PLAN.md](./PLAN.md) — Kế hoạch thực thi chi tiết theo từng giai đoạn.

---

## Giai đoạn 2: Design trên Google Stitch (`design`) — (Đã hoàn thành)

- **Stitch Project:** `Yêu Mỗi Ngày — Gia Huy & Thanh Yên` (`projects/5498110590204740628`)
- **Stitch Design System:** `Nocturne Rose / Yêu Mỗi Ngày — Warm Glassmorphism` (`assets/2612538691532284664`)
- **Tài liệu & Asset lưu trữ cục bộ:** [DESIGN.md](./DESIGN.md), [.stitch/DESIGN.md](./.stitch/DESIGN.md), [.stitch/metadata.json](./.stitch/metadata.json), thư mục [.stitch/designs/](./.stitch/designs/)

### 2.1. Định hướng Visual Design System (cho `DESIGN.md` / Prompt Stitch)
- [x] **Phong cách chủ đạo:** Warm Glassmorphism & Cozy Editorial.
- [x] **Bảng màu cốt lõi:**
  - Nền kính mờ sáng ấm: `rgba(255, 248, 243, 0.16)` – `rgba(30, 20, 24, 0.45)` tùy độ sáng nền, viền kính `rgba(255, 255, 255, 0.25)`, `backdrop-blur: 16px`, nền tối ấm `#1E1418` / `#150B0F`.
  - Điểm nhấn (Accent): Hồng đào ấm (`#F4A29E`), Vàng hổ phách dịu (`#F6C28B`), Kem sữa (`#FFF8F2`).
- [x] **Typography (Hỗ trợ đầy đủ dấu tiếng Việt):**
  - Display / Tiêu đề & Số ngày yêu: `Noto Serif` trên Stitch (tương thích `Playfair Display` / `Fraunces` khi convert sang React).
  - Body / UI Controls: `Be Vietnam Pro` (rõ dấu tiếng Việt trên mọi kích thước nhỏ).
- [x] Hoàn thiện [DESIGN.md](./DESIGN.md) & đồng bộ lên Stitch Design System (`assets/2612538691532284664`).

### 2.2. Danh sách màn hình & trạng thái đã thiết kế trên Google Stitch (Screen Inventory)
Đã tạo đủ 5 nhóm màn hình (gồm bản **Desktop 1440×900** và **Mobile 390×844** cho Canvas chính) và tải sẵn HTML + PNG preview về `.stitch/designs/`:

1. [x] **Màn hình 1 — Main Ambient Canvas (Trang chủ chính):**
   - Desktop (`1b90e38c45cc4091b4de8a370ef48218`): [01-main-ambient-canvas-desktop.png](./.stitch/designs/01-main-ambient-canvas-desktop.png) · [HTML](./.stitch/designs/01-main-ambient-canvas-desktop.html) *(đã gửi patch `edit_screens` bỏ header/footer ngoài để full-bleed 100vh và mở rộng text 3 mốc kỷ niệm; lưu ý áp dụng trực tiếp khi convert sang React ở Giai đoạn 4)*.
   - Mobile 390×844 (`c8c17a6ec5f94b2d9baf70d5a18f626f`): [01-main-ambient-canvas-mobile.png](./.stitch/designs/01-main-ambient-canvas-mobile.png) · [HTML](./.stitch/designs/01-main-ambient-canvas-mobile.html).
2. [x] **Màn hình 2 — Panel Daily Love Note & Care Checklist (Hôm nay & Lịch sử):**
   - Desktop (`ef0bd13bed264934b3702fa741eb6ddb`): [02-daily-love-note-checklist-desktop.png](./.stitch/designs/02-daily-love-note-checklist-desktop.png) · [HTML](./.stitch/designs/02-daily-love-note-checklist-desktop.html).
3. [x] **Màn hình 3 — Panel Nhạc nền & Không gian cảm xúc (Music & Theme):**
   - Desktop (`65c2805a5cec48bd8426e139e5121e5d`): [03-music-theme-customizer-desktop.png](./.stitch/designs/03-music-theme-customizer-desktop.png) · [HTML](./.stitch/designs/03-music-theme-customizer-desktop.html).
4. [x] **Màn hình 4 — Panel Nhật ký Khoảnh khắc & Love Jar:**
   - Desktop (`7949517841574449957484495f52219d`): [04-memory-timeline-love-jar-desktop.png](./.stitch/designs/04-memory-timeline-love-jar-desktop.png) · [HTML](./.stitch/designs/04-memory-timeline-love-jar-desktop.html).
5. [x] **Màn hình 5 — Passcode Gate & Settings Modal:**
   - Desktop (`1c0c21866c144664bf1a0b884da4723e`): [05-passcode-gate-settings-desktop.png](./.stitch/designs/05-passcode-gate-settings-desktop.png) · [HTML](./.stitch/designs/05-passcode-gate-settings-desktop.html).

*(Ghi chú chuyển tiếp sang Giai đoạn 3 & 4: Khi convert HTML từ Stitch sang React, bỏ các thanh outer website navbar/footer dư thừa và bỏ các dòng chữ mô phỏng "đồng bộ giữa 2 thiết bị" để khớp 100% kiến trúc `localStorage` thuần client của V1 trong `PRD.md`.)*

---

## Giai đoạn 3: Download & Chuẩn bị Design từ Stitch (`download design stitch`) — (Đã hoàn thành)
- [x] Xuất/Tải toàn bộ 6 file HTML/CSS và ảnh PNG preview từ dự án Google Stitch về thư mục [.stitch/designs/](./.stitch/designs/), kèm danh mục tại [.stitch/metadata.json](./.stitch/metadata.json).
- [x] Trích xuất design tokens từ Stitch (`#150b0f`, `#f4a29e`, `#f6c28b`, `#fff8f2`, `Noto Serif` / `Playfair Display`, `Be Vietnam Pro`) vào [tailwind.config.js](./tailwind.config.js) và biến CSS (`--glass-bg`, `--color-accent`, `--color-amber`, `--radius-card`) trong [src/index.css](./src/index.css).
- [x] Tải và lưu cục bộ 4 ảnh chủ đề không gian (`sunset.jpg`, `evening-sea.jpg`, `pine-forest.jpg`, `warm-room.jpg`, ~31–45 KB/ảnh) và 2 ảnh kỷ niệm mẫu về [public/images/](./public/images/) để tải tức thì và chạy 100% offline.

---

## Giai đoạn 4: Code — Convert Design sang React Components (`code`) — (Đã hoàn thành mã nguồn & kiểm thử tự động)

Chia thành 6 bước tăng dần (incremental slices), đã triển khai đầy đủ theo [TECH_ARCHITECTURE.md](./TECH_ARCHITECTURE.md) và [PRD.md](./PRD.md):

### Bước 4.1: Khởi tạo dự án & Hạ tầng dữ liệu (Foundation)
- [x] Khởi tạo project **Vite 6 + React 19 + TypeScript + Tailwind CSS + Lucide React** ([package.json](./package.json), [vite.config.ts](./vite.config.ts)).
- [x] Cài đặt Google Fonts (`Playfair Display`, `Be Vietnam Pro`) trong [index.html](./index.html).
- [x] Xây dựng [src/types/app.ts](./src/types/app.ts) và tầng `src/services/`:
  - [storageService.ts](./src/services/storageService.ts) (đọc/ghi an toàn, đo byte `localStorage`, xử lý `QuotaExceededError`, Export/Import `.json`).
  - [cryptoService.ts](./src/services/cryptoService.ts) (SHA-256 passcode hashing qua `SubtleCrypto` kèm fallback đồng bộ).
  - [imageCompressor.ts](./src/services/imageCompressor.ts) (Canvas resize + nén WebP/JPEG sang Base64 ≤ 180KB).
  - [dateCalculator.ts](./src/services/dateCalculator.ts) (tính ngày yêu, năm/tháng/ngày chính xác theo tháng dương lịch, mốc sắp tới, 4 khung giờ).
  - [rolloverService.ts](./src/services/rolloverService.ts) (tự động reset Care Checklist lúc 00:00 và đóng băng lịch sử ngày cũ).
  - [youtubeParser.ts](./src/services/youtubeParser.ts) (trích xuất YouTube ID từ `watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`).
  - [seedData.ts](./src/services/seedData.ts) (dữ liệu mẫu mặc định cho Gia Huy & Thanh Yên).

### Bước 4.2: Convert Layout Chính & Cơ chế Mở khóa (Core Shell & Auth Gate)
- [x] Xây dựng core layout & auth gate:
  - [AmbientBackground.tsx](./src/components/layout/AmbientBackground.tsx) (4 chủ đề mặc định + custom Base64 + dimmer + blur + particles nhẹ).
  - [TopBar.tsx](./src/components/layout/TopBar.tsx) (trạng thái `Chế độ xem` / Unlocked + Persona Switcher `Gia Huy` / `Thanh Yên` + nút `Cài đặt`).
  - [FloatingDock.tsx](./src/components/layout/FloatingDock.tsx) (Desktop floating pill dock & Mobile bottom navigation + mini-player).
  - [CenterpieceCounter.tsx](./src/features/centerpiece/CenterpieceCounter.tsx) (đếm ngày yêu, note ghim / câu chúc theo khung giờ, 3 mốc kỷ niệm sắp tới).
  - [PasscodeModal.tsx](./src/features/settings/PasscodeModal.tsx) & [AuthGateContext.tsx](./src/context/AuthGateContext.tsx) (bảo vệ mọi thao tác ghi/sửa/xóa, lưu phiên trong `sessionStorage`).

### Bước 4.3: Tính năng Daily Love Note, Care Checklist & Lịch sử
- [x] [DailyCarePanel.tsx](./src/features/daily-care/DailyCarePanel.tsx):
  - Form viết Daily Love Note + 5 Mood + Ghim ra màn hình chính.
  - Danh sách Care Checklist hằng ngày (tick hai chiều Gia Huy / Thanh Yên + thêm việc riêng trong ngày + chỉnh sửa mẫu hằng ngày).
  - Tab **Lịch sử theo ngày** cho phép chọn ngày cũ để đọc lại note và mức độ hoàn thành checklist.

### Bước 4.4: Tính năng Trình phát nhạc kép & Tùy chỉnh không gian
- [x] [MusicThemePanel.tsx](./src/features/music-player/MusicThemePanel.tsx), [useYouTubePlayer.ts](./src/hooks/useYouTubePlayer.ts), [useAmbientAudio.ts](./src/hooks/useAmbientAudio.ts):
  - Tích hợp YouTube IFrame API, parser đa định dạng link, xử lý lỗi embed 101/150 và trạng thái offline.
  - Web Audio API tổng hợp 3 kênh âm thanh môi trường (**Mưa rơi**, **Sóng biển**, **Lửa trại ấm áp**) chạy 100% offline.
  - Mini-player trên `FloatingDock` đồng bộ trạng thái phát & bật nhanh tiếng mưa.
  - Theme Customizer: 4 chủ đề mặc định + tải ảnh nền cá nhân (nén Base64) + thanh chỉnh độ tối/độ mờ & bật/tắt hạt sáng.

### Bước 4.5: Tính năng Nhật ký Khoảnh khắc, Love Jar & Cài đặt
- [x] [MemoryJarPanel.tsx](./src/features/memory-jar/MemoryJarPanel.tsx) & [SettingsModal.tsx](./src/features/settings/SettingsModal.tsx):
  - **Memory Timeline:** thêm/lọc/xóa kỷ niệm kèm ảnh nén Base64 + Lightbox phóng to ảnh.
  - **Love Jar:** minh họa chiếc lọ thủy tinh, thêm/lọc theo 3 loại (`Lý do yêu`, `Dỗ dành & Xin lỗi`, `Lời hứa nhỏ`) + nút **"Rút ngẫu nhiên 1 mảnh giấy"**.
  - **Settings Modal:** sửa thông tin cặp đôi & ngày bắt đầu yêu, quản lý mốc tùy chỉnh, đổi mã bí mật, thanh đo dung lượng `localStorage`, nút **Xuất / Nhập JSON sao lưu**.

### Bước 4.6: Kiểm thử, Tối ưu & Triển khai (QA & Deploy)
- [x] Viết và chạy **13/13 tests pass** bằng Vitest (`npm test`): [coreServices.test.ts](./src/services/__tests__/coreServices.test.ts) (11 unit tests cho `dateCalculator`, `rolloverService`, `extractYouTubeId`, `storageService`, `cryptoService`) và [appFlow.test.tsx](./src/__tests__/appFlow.test.tsx) (2 integration tests luồng mở khóa `1402`, ghim note, Love Jar, Settings).
- [x] Kiểm tra biên dịch TypeScript & build production thành công (`npm run build` -> `dist/`).
- [ ] Kiểm thử tương tác trực tiếp trên Chrome thật (`chrome://inspect/#remote-debugging` chưa bật trên máy hiện tại — chạy `npm run dev` để xem trực tiếp trên Desktop `1440×900` và Mobile `390×844`).
- [ ] Deploy static thư mục `dist/` lên **Vercel / Netlify / Cloudflare Pages**.

---

## Giai đoạn 5: Nâng cấp Supabase Cloud Database & Realtime Sync (Đã hoàn thành)
- **Supabase Project:** `loveproject` (`https://uyrtqqjujmflenjydgbh.supabase.co`, project ref `uyrtqqjujmflenjydgbh`).
- [x] **Database Migrations & Security (RLS + RPC):**
  - Tạo 9 bảng chuẩn hóa: `couple_spaces`, `space_secrets` (tách riêng `passcode_hash`, khóa hoàn toàn truy cập trực tiếp), `custom_milestones`, `care_templates`, `daily_rollover_days`, `daily_checklist_items`, `daily_love_notes`, `memories`, `love_jar_slips`.
  - Bật RLS cho phép đọc không cần đăng nhập (`Chế độ xem`) và kiểm tra header `x-passcode-hash` qua `is_space_unlocked(space_id)` cho mọi thao tác ghi/sửa/xóa.
  - Tạo các RPC `SECURITY DEFINER`: `verify_space_passcode`, `change_space_passcode`, `ensure_daily_rollover`.
  - Bật **Supabase Realtime** và nạp sẵn dữ liệu mẫu (`gia-huy-thanh-yen`, mã mặc định `1402`).
- [x] **Tích hợp Frontend & Offline Cache:**
  - Tạo [supabaseClient.ts](./src/services/supabaseClient.ts), [supabaseRepository.ts](./src/services/supabaseRepository.ts), [.env.example](./.env.example).
  - Cập nhật [AuthGateContext.tsx](./src/context/AuthGateContext.tsx), [LoveAppContext.tsx](./src/context/LoveAppContext.tsx), [TopBar.tsx](./src/components/layout/TopBar.tsx), [PasscodeModal.tsx](./src/features/settings/PasscodeModal.tsx), [SettingsModal.tsx](./src/features/settings/SettingsModal.tsx) hỗ trợ đồng bộ Realtime 2 chiều, giữ `localStorage` làm bộ nhớ đệm mở nhanh/ngoại tuyến.
- [x] **Cập nhật tài liệu & kiểm thử:**
  - Cập nhật [TECH_ARCHITECTURE.md](./TECH_ARCHITECTURE.md) (v2.0) và [PRD.md](./PRD.md).
  - `npm test` (13/13 tests pass), `npm run build` (`tsc --noEmit && vite build` pass), và kiểm tra trực tiếp Supabase DB/RPC/RLS thành công (`42501` chặn ghi khi chưa mở khóa, ghi/xóa thành công khi có `x-passcode-hash`).

---

## Giai đoạn 6: PWA & Thông báo đẩy Web Push (VAPID + Supabase Edge Function) (Đã hoàn thành)
- [x] **PWA Mobile App (Android & iPhone):**
  - Bổ sung `manifest.webmanifest`, icon bộ (`192`, `512`, `apple-touch-icon.png`), `sw.js`, [usePwaInstall.ts](./src/hooks/usePwaInstall.ts) và thẻ hướng dẫn cài App trong [SettingsModal.tsx](./src/features/settings/SettingsModal.tsx).
- [x] **Web Push Database & Server (`send-push` Edge Function):**
  - Migration `add_web_push_notifications`: thêm `vapid_public_key` / `vapid_private_key` (private key giữ hoàn toàn phía server) trong `space_secrets`, tạo bảng `push_subscriptions` (RLS đóng kín với client, truy cập qua 3 RPC `SECURITY DEFINER`: `get_vapid_public_key`, `upsert_push_subscription`, `remove_push_subscription`).
  - Deploy Edge Function [supabase/functions/send-push/index.ts](./supabase/functions/send-push/index.ts) xác thực header `x-passcode-hash`, gửi thông báo mã hóa bằng `npm:web-push@3.6.7`, tự dọn subscription hết hạn (`404` / `410`).
- [x] **Service Worker & Frontend Integration:**
  - Xử lý sự kiện `push` & `notificationclick` trong [public/sw.js](./public/sw.js).
  - Tạo [pushNotificationService.ts](./src/services/pushNotificationService.ts) & [usePushNotifications.ts](./src/hooks/usePushNotifications.ts), gắn nút Bật thông báo trong [SettingsModal.tsx](./src/features/settings/SettingsModal.tsx) (kèm hướng dẫn riêng cho iPhone iOS 16.4+ cần mở từ Màn hình chính) và tự động đẩy thông báo tới thiết bị người thương trong [LoveAppContext.tsx](./src/context/LoveAppContext.tsx) khi gửi lời nhắn, hoàn thành Care Checklist, đăng khoảnh khắc/đổi ảnh nền, thả Love Jar hoặc bắt đầu nghe một bài nhạc.
- [x] **Tính năng Nhắc nhở công việc & Hẹn giờ (`LoveReminder`):**
  - Tạo [reminderService.ts](./src/services/reminderService.ts) và giao diện [RemindersPanel.tsx](./src/features/reminders/RemindersPanel.tsx) (gắn vào [FloatingDock.tsx](./src/components/layout/FloatingDock.tsx)): nhập công việc, chọn giờ thông báo (`HH:mm`), bật/tắt lặp lại hằng ngày (`repeatDaily`) và bật/tắt từng lịch nhắc.
  - Tích hợp bộ đếm đúng phút tại [LoveAppContext.tsx](./src/context/LoveAppContext.tsx) phát thông báo trong app, Service Worker notification và Web Push đồng bộ qua `love_reminders`; chuẩn bị sẵn migration [20261130_add_scheduled_reminders.sql](./supabase/migrations/20261130_add_scheduled_reminders.sql) và Edge Function [process-reminders](./supabase/functions/process-reminders/index.ts) (`pg_cron` + `pg_net`) để đẩy thông báo nền ngay cả khi tắt trình duyệt.
- [x] **Tối ưu giao diện & Trải nghiệm 4 nhóm (`UI/UX Polish`):**
  - Mobile & Dock: thu gọn [FloatingDock.tsx](./src/components/layout/FloatingDock.tsx) trên mobile thành mini-player 1 dòng + 4 tab (`grid-cols-4`), bổ sung nút Next bài trên Desktop, thêm chấm trạng thái đồng bộ trên [TopBar.tsx](./src/components/layout/TopBar.tsx).
  - Màn hình chính & Ảnh nền: thêm chế độ **Ngắm ảnh** (`zenMode`), pill nhắc nhở sắp tới ở [CenterpieceCounter.tsx](./src/features/centerpiece/CenterpieceCounter.tsx) và nút **Canh góc ảnh nền** (`top`/`center`/`bottom`) trong [MusicThemePanel.tsx](./src/features/music-player/MusicThemePanel.tsx).
  - Modal & Khoảnh khắc: khóa cuộn nền + thanh kéo sheet mobile trong [GlassModal.tsx](./src/components/ui/GlassModal.tsx), bổ sung **Sửa khoảnh khắc** và **Đặt làm nền** trong [MemoryJarPanel.tsx](./src/features/memory-jar/MemoryJarPanel.tsx).
  - Hiệu năng & Độ tương phản: tối ưu GPU (`will-change`, bỏ `blur` trên từng hạt tuyết, giảm nửa số hạt trên mobile, hỗ trợ `prefers-reduced-motion`) trong [index.css](./src/index.css) và [AmbientBackground.tsx](./src/components/layout/AmbientBackground.tsx).
- [x] **Vòng quay "Hôm nay ăn gì / Đi đâu?" & Bản đồ hành trình (`Memory Map`):**
  - Tạo [wheelService.ts](./src/services/wheelService.ts) & [DecisionWheelModal.tsx](./src/features/wheel/DecisionWheelModal.tsx) (SVG wheel 4s cubic-bezier, âm thanh Web Audio, lọc theo `Ăn gì?`/`Đi đâu?`/`Ở nhà`, chốt đơn & đẩy Web Push); gắn pill **"Hôm nay ăn gì?"** ngay trên [CenterpieceCounter.tsx](./src/features/centerpiece/CenterpieceCounter.tsx).
  - Cài `leaflet`, gộp **Khoảnh khắc & Bản đồ** vào cùng 1 tab trong [MemoryJarPanel.tsx](./src/features/memory-jar/MemoryJarPanel.tsx) (`Khoảnh khắc | Chiếc Lọ Love Jar` với chế độ xem `Danh sách` / `Bản đồ`), cho phép bật/tắt tùy chọn **Ghim vị trí lên bản đồ** ([LocationPickerField.tsx](./src/features/memory-jar/LocationPickerField.tsx)) khi tạo/sửa khoảnh khắc (OpenStreetMap tiles, Nominatim search, chạm ghim, GPS, 1–2 ảnh nén, Google Maps link) qua [MemoryMapTab.tsx](./src/features/memory-jar/MemoryMapTab.tsx) & [mapService.ts](./src/services/mapService.ts).
  - Chuẩn bị migration [20261201_add_wheel_and_memory_map.sql](./supabase/migrations/20261201_add_wheel_and_memory_map.sql) & [20261204_merge_memories_and_map.sql](./supabase/migrations/20261204_merge_memories_and_map.sql) (`love_wheel_options` + các cột vị trí tùy chọn trên `memories`).
- [x] **Album Ảnh & Video ngắn trong Không gian (`Cloudinary 25 GB Free`):**
  - Tạo [albumMediaService.ts](./src/services/albumMediaService.ts) & [SpaceAlbumTab.tsx](./src/features/music-player/SpaceAlbumTab.tsx), tách thành 2 cửa sổ gọn nhẹ: [MusicThemePanel.tsx](./src/features/music-player/MusicThemePanel.tsx) (`Nghe nhạc | Xem phim`) và [SpaceAlbumModal.tsx](./src/features/music-player/SpaceAlbumModal.tsx) (`Giao diện nền | Album`) giúp mỗi modal chỉ còn 2 tab rõ ràng.
  - Deploy Edge Function [album-media](./supabase/functions/album-media/index.ts) (xác thực `x-passcode-hash`, cấp chữ ký Signed Upload SHA-1 lên **Cloudinary** & gọi `destroy` API xóa asset thật khi xóa trong Album) và chuẩn bị migration [20261204_add_space_album_media.sql](./supabase/migrations/20261204_add_space_album_media.sql) (`public.album_media` + RLS + Realtime).
- [x] **Rạp phim chung YouTube đồng bộ 2 máy & Tối ưu bố cục tổng thể (`UI Redesign`):**
  - Tạo [watchPartyService.ts](./src/services/watchPartyService.ts), [youtubeIframeApi.ts](./src/hooks/youtubeIframeApi.ts), [useWatchPartyPlayer.ts](./src/hooks/useWatchPartyPlayer.ts) và [WatchPartyTab.tsx](./src/features/music-player/WatchPartyTab.tsx) kết hợp Supabase Realtime Broadcast (`watch-party-{spaceId}`) và `couple_spaces.music_config.watchParty`.
  - Tối ưu [FloatingDock.tsx](./src/components/layout/FloatingDock.tsx) (1 thanh 5 nút trên Mobile, chỉ hiện mini-player khi đang phát nhạc), [CenterpieceCounter.tsx](./src/features/centerpiece/CenterpieceCounter.tsx) (thu gọn mốc kỷ niệm thành 1 pill mở rộng được + Live Banner rủ xem phim 1 chạm) và [TopBar.tsx](./src/components/layout/TopBar.tsx) (badge đồng bộ tinh giản).
- [x] **Chat Realtime riêng tư 2 người (`Phương án A`):**
  - Tạo [chatService.ts](./src/services/chatService.ts), [ChatThreadView.tsx](./src/features/chat/ChatThreadView.tsx), [ChatDrawer.tsx](./src/features/chat/ChatDrawer.tsx), gắn nút Chat kèm badge chưa đọc & chấm Online tại [TopBar.tsx](./src/components/layout/TopBar.tsx) và mở sẵn khung **Chat trực tiếp** + dải reaction nhanh (`🍿`, `😂`, `😭`, `😍`, `❤️`) + bong bóng tin nhắn nổi ngay trên khung video trong phòng Xem phim [WatchPartyTab.tsx](./src/features/music-player/WatchPartyTab.tsx).
  - Hỗ trợ bảo mật khóa xem khi chưa nhập mã bí mật, trạng thái Online/Đang nhập (`Presence & Broadcast`), Đã xem, Thả cảm xúc (`❤️ 🥰 😂 🤗 😘`), Reply trích dẫn, gửi ảnh qua Cloudinary, nút Ping tim bay + Web Push khi đối phương không online, và chuẩn bị migration [20261206_add_love_chat.sql](./supabase/migrations/20261206_add_love_chat.sql).
- [x] **Thả tim Kỷ niệm (`likedBy`):**
  - Bổ sung nút thả tim trên từng thẻ kỷ niệm trong [MemoryJarPanel.tsx](./src/features/memory-jar/MemoryJarPanel.tsx) (hiển thị số lượng + tên người đã tim, bộ lọc **`Đã tim`**) nối qua `toggleMemoryHeart` trong [LoveAppContext.tsx](./src/context/LoveAppContext.tsx) & `toggleMemoryHeartDb` trong [supabaseRepository.ts](./src/services/supabaseRepository.ts) (kèm đẩy Web Push và migration [20261206_add_memory_hearts.sql](./supabase/migrations/20261206_add_memory_hearts.sql)).
- [x] **Cùng lướt TikTok & YouTube Shorts (`Phương án 3` trong Giải trí):**
  - Deploy Edge Function [resolve-tiktok](./supabase/functions/resolve-tiktok/index.ts) giải mã link rút gọn `vt.tiktok.com/...` qua redirect + TikTok oEmbed sang `videoId` nhúng.
  - Tạo [shortFeedService.ts](./src/services/shortFeedService.ts) & [ShortFeedTab.tsx](./src/features/music-player/ShortFeedTab.tsx) tích hợp thành tab `TikTok & Shorts` trong [MusicThemePanel.tsx](./src/features/music-player/MusicThemePanel.tsx): feed dọc 9:16 hỗ trợ cả TikTok Embed & YouTube Shorts, đồng bộ chuyển clip tức thì 2 máy qua Supabase Realtime Broadcast (`short-feed-{spaceId}`) + `music_config`, thả tim clip và gắn sẵn Chat Realtime bên cạnh.