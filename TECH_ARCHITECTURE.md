# TECH_ARCHITECTURE — Yêu Mỗi Ngày (Gia Huy & Thanh Yên)

**Phiên bản:** 2.1 (Supabase Cloud Sync + Realtime + PWA Web Push)  
**Ngày cập nhật:** 30/11/2026  
**Tech Stack:** React 19 · Vite · TypeScript · Tailwind CSS · Lucide React · Supabase (PostgreSQL + Realtime + RLS + Edge Functions) · Web Push (VAPID) + Service Worker · Web Audio API · YouTube IFrame API

---

## 1. Kiến trúc tổng thể (System Architecture)

Ứng dụng sử dụng mô hình **SPA kết hợp Supabase Cloud Database & Realtime (`https://uyrtqqjujmflenjydgbh.supabase.co`)**, giúp **Gia Huy** và **Thanh Yên** đồng bộ dữ liệu trực tiếp giữa nhiều thiết bị/trình duyệt, vẫn giữ nguyên cơ chế **mở xem tức thì (Read-only)** và **mở khóa viết bằng Mã bí mật chung**. `localStorage` đóng vai trò bộ nhớ đệm (cache) và dự phòng khi mất mạng.

```text
+-------------------------------------------------------------------+
|                     Browser (Client SPA)                          |
|                                                                   |
|  +---------------------------+    +----------------------------+  |
|  | UI Layer (Stitch -> React)|    | Audio & Media Engine       |  |
|  | - AmbientCanvas           |    | - YouTube IFrame Player    |  |
|  | - CenterpieceCounter      |    | - WebAudio Ambient Synth   |  |
|  | - FloatingDock & Modals   |    | - Canvas Image Compressor  |  |
|  +-------------+-------------+    +-------------+--------------+  |
|                |                                |                 |
|  +-------------v--------------------------------v--------------+  |
|  | State & Domain Layer (React Context + Custom Hooks)         |  |
|  | - AuthGateContext (Passcode SHA-256 + x-passcode-hash)      |  |
|  | - LoveAppContext (Supabase Fetch, Mutations, Realtime Sync) |  |
|  | - DailyRolloverService (RPC ensure_daily_rollover at 00:00) |  |
|  +-----------------------------+-------------------------------+  |
|                                |                                  |
|  +-----------------------------v-------------------------------+  |
|  | Persistence Layer                                           |  |
|  | - Supabase PostgreSQL + Realtime (Primary Source of Truth)  |  |
|  | - localStorage (Offline cache / Export-Import JSON backup)       |  |
|  | - localStorage (7-day unlocked session & passcode hash TTL)    |  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```

---

## 2. Cấu trúc thư mục dự án (Project Directory Structure)

Cấu trúc được tổ chức theo tính năng (feature-modular) để khớp với quy trình chuyển đổi HTML/Tailwind từ **Google Stitch** thành các React Component độc lập:

```text
src/
├── assets/
│   ├── backgrounds/          # Ảnh/gradient chủ đề mặc định (optimized WebP)
│   └── fonts/                # Font dự phòng nếu cần offline
├── components/
│   ├── ui/                   # Primitive glassmorphism components (GlassCard, Modal, Drawer, Button, Badge, Toast)
│   └── layout/
│       ├── AmbientBackground.tsx   # Lớp nền toàn màn hình + hiệu ứng hạt + dimmer
│       ├── TopBar.tsx              # Tên app, trạng thái Read-only/Unlocked, Persona switcher, Settings trigger
│       └── FloatingDock.tsx        # Thanh điều hướng nổi (Desktop bottom/side, Mobile bottom bar)
├── features/
│   ├── centerpiece/          # Đồng hồ đếm ngày, lời nhắc theo giờ/note ghim, mốc kỷ niệm
│   ├── daily-care/           # Daily Love Note, Care Checklist, Lịch sử theo ngày
│   ├── music-player/         # YouTube IFrame Player + Offline Ambient Sound Mixer
│   ├── theme-customizer/     # Đổi 4 chủ đề, upload ảnh nền nén Base64, hiệu ứng mờ/hạt
│   ├── memory-jar/           # Tab Khoảnh khắc (Timeline + Lightbox) & Tab Love Jar (Rút giấy ngẫu nhiên)
│   └── settings/             # Passcode Gate Modal, Cài đặt ngày yêu/mốc, Quota Meter, Export/Import JSON
├── hooks/
│   ├── useLocalStorageState.ts
│   ├── useTimeOfDay.ts       # Theo dõi khung giờ & phát hiện chuyển ngày lúc 00:00
│   ├── useYouTubePlayer.ts
│   └── useAmbientAudio.ts
├── services/
│   ├── storageService.ts     # Đọc/ghi an toàn, migration schemaVersion, đo dung lượng byte
│   ├── imageCompressor.ts    # Nén & resize ảnh qua HTML5 Canvas -> Base64
│   ├── dateCalculator.ts     # Tính số ngày yêu, năm/tháng/ngày, mốc sắp tới
│   ├── rolloverService.ts    # Logic reset Care Checklist theo ngày mới & lưu archive
│   ├── cryptoService.ts      # Hash passcode bằng SubtleCrypto SHA-256 (có fallback)
│   └── seedData.ts           # Dữ liệu mẫu khởi tạo lần đầu
├── types/
│   └── app.ts                # Toàn bộ TypeScript interfaces & schema types
├── App.tsx
└── main.tsx
```

---

## 3. Thiết kế dữ liệu & Lưu trữ (Data Schema & Persistence)

### 3.1. Khóa lưu trữ & Bảng dữ liệu Supabase (Database & Storage Keys)
- **Supabase Tables (`public` schema):**
  - `couple_spaces`: Thông tin cặp đôi (`slug`, `partner_a_name`, `partner_b_name`, `start_date`, `is_default_passcode`, `music_config`, `theme_config`).
  - `space_secrets`: Lưu `passcode_hash` (SHA-256) tách riêng, khóa hoàn toàn `SELECT` trực tiếp từ client (chỉ kiểm tra/cập nhật qua RPC `SECURITY DEFINER`: `verify_space_passcode`, `change_space_passcode`).
  - `custom_milestones`, `care_templates`, `daily_rollover_days`, `daily_checklist_items`, `daily_love_notes`, `memories`, `love_jar_slips`: Bật **Row Level Security (RLS)** cho phép đọc công khai (`SELECT`) ở chế độ xem và yêu cầu header `x-passcode-hash` hợp lệ (`is_space_unlocked(space_id)`) cho mọi thao tác ghi/sửa/xóa, đồng thời bật **Supabase Realtime**.
- **Client Cache & Session Keys:**
  - `localStorage['ymn_app_state_v1']`: Bộ nhớ đệm cục bộ giúp hiển thị tức thì và dự phòng khi mất mạng.
  - `sessionStorage['ymn_write_unlocked']`: Lưu trạng thái đã mở khóa mã bí mật trong phiên làm việc hiện tại (`'true' | 'false'`).
  - `sessionStorage['ymn_passcode_hash']`: Lưu mã băm SHA-256 của phiên đã mở khóa để gửi kèm header `x-passcode-hash` khi gọi Supabase RLS.
  - `sessionStorage['ymn_active_persona']`: Lưu danh tính đang chọn (`'gia_huy' | 'thanh_yen'`).

### 3.2. TypeScript Schema (`src/types/app.ts`)

```ts
export type PersonaId = 'gia_huy' | 'thanh_yen';

export type ThemeId = 'sunset' | 'evening_sea' | 'pine_forest' | 'warm_room' | 'custom';

export type MoodTag = 'miss_you' | 'happy' | 'hug' | 'grateful' | 'apology';

export type LoveJarCategory = 'reason' | 'soothe' | 'promise';

export interface CoupleProfile {
  partnerAName: string; // mặc định: "Gia Huy"
  partnerBName: string; // mặc định: "Thanh Yên"
  startDate: string;    // định dạng YYYY-MM-DD
  passcodeHash: string; // SHA-256 hex của mã bí mật
  isDefaultPasscode: boolean;
}

export interface CustomMilestone {
  id: string;
  title: string;
  date: string;       // YYYY-MM-DD
  yearlyRepeat: boolean;
}

export interface CareTemplateItem {
  id: string;
  label: string;
  icon?: string;
  enabled: boolean;
}

export interface DailyChecklistItem {
  id: string;
  templateId?: string;
  label: string;
  completedBy: PersonaId[]; // Hỗ trợ cả 2 cùng tick hoặc 1 người tick
  isAdHoc: boolean;         // true nếu là việc thêm riêng trong ngày
  createdBy?: PersonaId;
}

export interface DailyLoveNote {
  id: string;
  author: PersonaId;
  content: string;
  mood: MoodTag;
  pinnedToCenter: boolean;
  createdAt: string; // ISO timestamp
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD (Khóa chính theo ngày)
  checklist: DailyChecklistItem[];
  notes: DailyLoveNote[];
}

export interface MemoryItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  story: string;
  tag: 'date' | 'milestone' | 'daily' | 'surprise';
  author: PersonaId;
  imageBase64?: string; // Đã nén qua Canvas (WebP/JPEG <= ~150KB)
  createdAt: string;
}

export interface LoveJarSlip {
  id: string;
  category: LoveJarCategory;
  content: string;
  author: PersonaId;
  createdAt: string;
}

export interface MusicConfig {
  activeTrackId: string;
  customTracks: {
    id: string;
    title: string;
    youtubeId: string;
    url: string;
  }[];
  youtubeVolume: number; // 0..100
  isLooping: boolean;
  ambientVolumes: {
    rain: number;      // 0..100
    ocean: number;     // 0..100
    fireplace: number; // 0..100
  };
}

export interface ThemeConfig {
  activeTheme: ThemeId;
  customBackgroundBase64?: string;
  dimmerOpacity: number;    // 0.1 .. 0.75 (giữ tương phản chữ)
  blurAmount: number;       // 0 .. 20 (px)
  enableParticles: boolean;
}

export interface LoveAppState {
  schemaVersion: 1;
  profile: CoupleProfile;
  customMilestones: CustomMilestone[];
  careTemplates: CareTemplateItem[];
  dailyLogs: Record<string, DailyRecord>; // key = YYYY-MM-DD
  memories: MemoryItem[];
  loveJar: LoveJarSlip[];
  music: MusicConfig;
  theme: ThemeConfig;
}
```

---

## 4. Kiến trúc các phân hệ kỹ thuật trọng yếu

### 4.1. Bộ nén ảnh Canvas & Bảo vệ hạn mức `localStorage` (`imageCompressor.ts` & `storageService.ts`)
Vì trình duyệt giới hạn `localStorage` trong khoảng **~5MB** (tùy trình duyệt 5MB–10MB), việc lưu ảnh Base64 thô từ điện thoại (3–8MB/ảnh) sẽ gây lỗi `QuotaExceededError` ngay lập tức. Giải pháp bắt buộc:
1. **Pipeline nén ảnh phía Client:**
   - Đọc `File` bằng `createImageBitmap` hoặc `FileReader` + `HTMLImageElement`.
   - Vẽ lên `<canvas>` ẩn, resize giữ nguyên tỷ lệ sao cho cạnh dài nhất:
     - Ảnh kỷ niệm (Memory): tối đa `800px`.
     - Ảnh nền tùy chỉnh (Custom Background): tối đa `1280px`.
   - Xuất `canvas.toDataURL('image/webp', 0.75)` (tự fallback sang `'image/jpeg', 0.75` nếu trình duyệt cũ không hỗ trợ WebP export).
   - Nếu chuỗi Base64 kết quả vẫn > `220KB`, tự động hạ quality xuống `0.6` để đảm bảo mỗi ảnh nằm trong khoảng `60KB–180KB`.
2. **Đo lường & Cảnh báo dung lượng:**
   - Tính kích thước byte thực tế của chuỗi JSON lưu trong `localStorage` (bằng `new Blob([raw]).size`).
   - Hiển thị thanh tiến trình trong Settings (ngưỡng tham chiếu an toàn `4.5 MB`).
   - Khi đạt `>= 80%` (`~3.6 MB`): hiện cảnh báo nhẹ gợi ý Export JSON hoặc xóa bớt ảnh cũ.
   - Bọc mọi `localStorage.setItem` trong `try/catch`: nếu bắt được `QuotaExceededError`, không ghi đè mất dữ liệu cũ mà bật Toast thông báo rõ cho người dùng.

### 4.2. Cơ chế làm mới hằng ngày (Daily Rollover Engine — `rolloverService.ts`)
- Sử dụng `getLocalDateKey(new Date())` để lấy chuỗi `YYYY-MM-DD` theo **múi giờ cục bộ của thiết bị** (tránh lệch ngày do UTC).
- Khi app khởi chạy và định kỳ mỗi 30 giây (hoặc khi `visibilitychange` tab được mở lại):
  - Kiểm tra xem `dailyLogs[todayKey]` đã tồn tại chưa.
  - Nếu chưa tồn tại: khởi tạo `dailyLogs[todayKey]` mới bằng cách nhân bản các `careTemplates` đang `enabled: true` thành `DailyChecklistItem` với `completedBy: []`.
  - Các `dailyLogs[pastDateKey]` cũ hoàn toàn không bị sửa đổi và được giữ nguyên để xem trong tab **Lịch sử**.
- Nếu người dùng ở chế độ **Read-only** vào ngày mới: việc khởi tạo hiển thị danh sách mẫu ngày mới vẫn có thể diễn ra trên bộ nhớ tạm UI (in-memory) hoặc chỉ ghi xuống `localStorage` khi có hành động lưu hợp lệ, tránh ghi dữ liệu rác không cần thiết.

### 4.3. Hệ thống âm thanh kép (Dual Audio Engine)
1. **YouTube IFrame Player (`useYouTubePlayer.ts`):**
   - Nạp bất đồng bộ `https://www.youtube.com/iframe_api` khi người dùng mở trang (hoặc ngay khi bấm Play).
   - Bộ parser URL (`extractYouTubeId`) hỗ trợ:
     - `youtube.com/watch?v=ID`
     - `youtu.be/ID`
     - `youtube.com/shorts/ID`
     - `youtube.com/embed/ID`
   - Bắt sự kiện `onError` của YouTube (`101`, `150`: không cho phép nhúng; `100`: video không tồn tại) để hiển thị thông báo rõ ràng và tự chuyển hoặc gợi ý dùng âm thanh môi trường.
   - Do chính sách Autoplay của Chrome/Safari: nút Play hiển thị rõ ràng; chỉ gọi `player.playVideo()` sau thao tác click của người dùng.
2. **Offline Ambient Soundscape (`useAmbientAudio.ts`):**
   - Dùng **Web Audio API** (`AudioContext`) kết hợp bộ tạo nhiễu lọc tần số (Pink/Brown noise + LFO modulation cho tiếng mưa rơi, sóng biển; Crackling noise generator cho tiếng lửa trại) hoặc tệp audio `.mp3/.ogg` siêu nhẹ đặt trong `public/sounds/`.
   - **Ưu điểm của Web Audio Procedural / Bundled tiny loop:** Chạy được **100% offline**, dung lượng < 200KB hoặc 0KB nếu dùng procedural synthesis, không quảng cáo, trộn mượt cùng nhạc YouTube với nút điều chỉnh âm lượng độc lập cho từng kênh (`rain`, `ocean`, `fireplace`).

### 4.4. Cơ chế Mã bí mật & Chế độ Xem/Ghi (`AuthGateContext` & `cryptoService.ts`)
- Mã bí mật không lưu dạng plain text trực tiếp mà lưu mã băm `SHA-256` thông qua `window.crypto.subtle.digest` (kèm hàm fallback nhẹ nếu chạy ở môi trường HTTP không phải `localhost`).
- Mọi hành động thay đổi dữ liệu (như thêm/xóa note, tick checklist, tải ảnh, đổi cài đặt) đều đi qua guard `requireWriteAccess()`:
  - Nếu `isUnlocked === true`: thực thi hành động và gán `author = activePersona`.
  - Nếu `isUnlocked === false`: mở `PasscodeModal` yêu cầu nhập mã bí mật; sau khi nhập đúng, cho phép chọn ngay `Gia Huy` hoặc `Thanh Yên` và tự động tiếp tục trải nghiệm.

### 4.5. Bộ đếm ngày & Mốc kỷ niệm (`dateCalculator.ts`)
- Tính `daysTogether` theo ngày lịch địa phương (normalize về `00:00:00` để tránh sai lệch DST hoặc giờ trong ngày):
  - `daysTogether = Math.floor((todayMidnight - startMidnight) / 86_400_000) + 1` (hoặc quy ước đếm từ ngày 1 hay ngày 0 — hiển thị rõ chú thích trong Cài đặt; mặc định ngày bắt đầu = Ngày 1 hoặc hiệu số ngày chuẩn, thống nhất một công thức rõ ràng).
- Tính phân rã `X năm · Y tháng · Z ngày` theo lịch thực tế (xử lý đúng tháng 28/29/30/31 ngày).
- Tính `Upcoming Milestones`: gộp danh sách mốc cố định (`100`, `200`, `300`, `365`, `500`, `730`, `1000`, `1500`, `2000` ngày + kỷ niệm hằng năm `1 năm`, `2 năm`,...) với `customMilestones`, lọc các mốc `>= hôm nay`, sắp xếp tăng dần theo số ngày còn lại (`daysRemaining`).

### 4.6. Thông báo đẩy Web Push (`pushNotificationService.ts` · `send-push` Edge Function · `public/sw.js`)
- **Quản lý khóa VAPID & Subscription:**
  - `vapid_public_key` và `vapid_private_key` (ECDSA P-256) lưu trong `public.space_secrets`; chỉ `vapid_public_key` được mở qua RPC `get_vapid_public_key(uuid)`, còn `vapid_private_key` chỉ dùng phía server trong Edge Function.
  - Bảng `public.push_subscriptions` khóa truy cập trực tiếp bằng RLS và chỉ cho phép đăng ký/gỡ qua RPC `SECURITY DEFINER` (`upsert_push_subscription`, `remove_push_subscription`).
- **Gửi thông báo qua Supabase Edge Function (`send-push`):**
  - Client đã mở khóa gửi POST kèm header `x-passcode-hash` tới `/functions/v1/send-push` khi gửi lời nhắn, hoàn thành Care Checklist, đăng khoảnh khắc mới/đổi ảnh nền, thả giấy vào Love Jar hoặc bắt đầu phát nhạc YouTube (loại trừ `senderEndpoint` để không tự ping thiết bị gửi và chống spam khi tạm dừng/tiếp tục cùng bài trong 5 phút).
  - Edge Function kiểm tra khớp `x-passcode-hash` với `space_secrets.passcode_hash`, gửi Web Push mã hóa qua `npm:web-push@3.6.7`, và tự xóa các subscription hết hạn (`404`/`410`).
- **Service Worker (`public/sw.js`) & iOS PWA:**
  - Lắng nghe `push` để gọi `showNotification` và `notificationclick` để mở/focus cửa sổ app.
  - Trên iPhone/iPad (iOS 16.4+), Web Push chỉ khả dụng khi mở app từ Màn hình chính (Standalone PWA); UI Cài đặt hiển thị hướng dẫn tương ứng qua `usePushNotifications`.
- **Nhắc nhở công việc theo giờ (`reminderService.ts` · `RemindersPanel.tsx` · `process-reminders`):**
  - Lưu lịch nhắc gồm công việc, giờ `HH:mm`, chế độ tắt/mở lặp lại hằng ngày (`repeatDaily`), ngày hẹn (`targetDate`), và trạng thái `enabled`.
  - Bộ lập lịch trong `LoveAppContext` canh đúng đầu phút để hiển thị Toast, `showNotification` qua Service Worker (dùng `tag` cố định theo ngày để tránh trùng lặp), và tự tắt nhắc nhở 1 lần sau khi đã thông báo; đồng thời đi kèm migration `love_reminders` + `pg_cron`/`pg_net` gọi Edge Function `process-reminders`.
- **Vòng quay & Bản đồ hành trình (`wheelService.ts` · `DecisionWheelModal.tsx` · `mapService.ts` · `MemoryMapTab.tsx`):**
  - Vòng quay SVG xoay bằng CSS `cubic-bezier(0.17, 0.67, 0.12, 0.99)` kết hợp âm thanh procedural Web Audio API và thông báo Web Push khi bấm chốt đơn (`love_wheel_options`).
  - Bản đồ hành trình được gộp chung vào **Khoảnh khắc** (mỗi khoảnh khắc có tùy chọn bật/tắt gắn vị trí `placeName`/`lat`/`lng` qua `LocationPickerField`), hiển thị trên `leaflet` + OpenStreetMap tiles (phủ bộ lọc CSS nền tối) + Nominatim search + Geolocation GPS, hỗ trợ 1–2 ảnh nén mỗi khoảnh khắc (`memories`).
- **Album Ảnh & Video ngắn trong Không gian (`albumMediaService.ts` · `SpaceAlbumTab.tsx` · `album-media` Edge Function):**
  - Ảnh được nén trước khi upload qua `compressImageFile` (`maxDimension: 1600`), video ngắn (≤ 50 MB) được trích thời lượng tại client và tự sinh thumbnail frame JPG từ URL transform `so_0,w_640,q_auto,f_jpg` của **Cloudinary**.
  - Client gọi Edge Function `album-media` (xác thực `x-passcode-hash`) để lấy chữ ký `SHA-1` tạm thời (`CLOUDINARY_API_SECRET` giữ an toàn trong Supabase Edge Function Secrets) và tải trực tiếp lên Cloudinary (`POST /v1_1/<cloud_name>/<resource_type>/upload`) kèm tiến trình %, khi xóa sẽ gọi Cloudinary `destroy` API để xóa tận gốc file; metadata lưu ở `public.album_media` kèm fallback về `localStorage` nếu bảng SQL chưa được chạy migration.
- **Rạp phim chung YouTube đồng bộ 2 máy & Tối ưu điều hướng (`watchPartyService.ts` · `SpaceAlbumModal.tsx` · `FloatingDock.tsx`):**
  - Tách 2 cửa sổ chuyên biệt (`music_watch` với tab `Nghe nhạc | Xem phim`, và `space_album` với tab `Giao diện nền | Album`), giúp `FloatingDock` không trùng nút và thanh điều hướng mobile gọn còn 1 tầng 5 nút (`grid-cols-5`).
  - Sử dụng kênh Supabase Realtime Broadcast (`watch-party-{spaceId}`, `self: false`) để truyền ngay trạng thái `WatchPartyState` (`videoId`, `isPlaying`, `baseTimeSeconds`, `updatedAtMs`, `clientSessionId`) giữa hai máy trong ~50–150ms, đồng thời lưu bền vững vào `couple_spaces.music_config.watchParty` và hiển thị Live Banner ngoài `CenterpieceCounter` để vào xem chỉ với 1 chạm.
- **Chat Realtime riêng tư 2 người (`chatService.ts` · `ChatDrawer.tsx` · `ChatThreadView.tsx`):**
  - Sử dụng kênh Supabase Realtime `love-chat-{spaceId}` (`Presence` theo dõi online/đang mở chat & `Broadcast` cho `typing`, `nudge` tim bay và đồng bộ tức thì) kết hợp bảng `public.love_chat_messages` (bảo vệ cả `SELECT` lẫn ghi bằng `RLS is_space_unlocked`) + Web Push tự động khi đối phương không mở khung chat.
  - Dùng chung `ChatThreadView` cho cả ngăn trượt `ChatDrawer` (mở từ `TopBar`) và chế độ mini-chat bên cạnh khung video trong `WatchPartyTab`, gửi ảnh nén qua Cloudinary sẵn có.
- **Thả tim Kỷ niệm (`MemoryJarPanel.tsx` · `toggleMemoryHeartDb`):**
  - Lưu danh sách `PersonaId[]` đã thả tim vào `MemoryItem.likedBy` (cột `memories.liked_by TEXT[]` trong `20261206_add_memory_hearts.sql`, tự động fallback về cache cục bộ nếu chưa chạy migration), kèm nút lọc `Đã tim` và thông báo Web Push khi đối phương vừa thả tim một kỷ niệm.
- **Cùng lướt TikTok & YouTube Shorts (`shortFeedService.ts` · `ShortFeedTab.tsx` · `resolve-tiktok`):**
  - Link TikTok đầy đủ và link YouTube Shorts được phân tích trực tiếp tại client; riêng link rút gọn (`vt.tiktok.com/...`) được giải mã an toàn qua Edge Function `resolve-tiktok` (whitelist tên miền `tiktok.com` + TikTok oEmbed API).
  - Hàng chờ `shortClips` và trạng thái clip đang chiếu `shortFeedSync` được lưu trong `couple_spaces.music_config` (không cần SQL migration mới) và truyền tức thì giữa 2 máy qua kênh Broadcast `short-feed-{spaceId}` kèm khung Chat Realtime ngay bên cạnh.

---

## 5. Chiến lược chuyển đổi từ Google Stitch sang React

Theo quy trình của dự án (`planning -> design (google stitch) -> download design stitch -> code`):
1. **Design Tokens Nhất quán:** Trong bước Google Stitch, định nghĩa sẵn file `DESIGN.md` (màu sắc Warm Glassmorphism, font chữ Google Fonts hỗ trợ tốt tiếng Việt như `Be Vietnam Pro` / `Plus Jakarta Sans` kết hợp font tiêu đề mềm mại `Playfair Display` hoặc `Fraunces` hỗ trợ tiếng Việt, bán kính bo góc, độ mờ kính).
2. **Bóc tách Component từ HTML xuất ra:**
   - HTML/CSS tĩnh tải từ Stitch sẽ được đưa qua bước trích xuất thành các JSX component sạch trong `src/components/` và `src/features/`.
   - Tách cứng phần **Visual Markup (Tailwind classes)** khỏi **Business Logic & State Hooks** (`useLoveApp`, `useYouTubePlayer`, `useAmbientAudio`) để dễ bảo trì và kiểm thử.
3. **Kiểm tra tiếng Việt & Responsive:** Mọi font chữ được chọn từ Stitch phải kiểm tra hiển thị đầy đủ dấu tiếng Việt (`ă, â, đ, ê, ô, ơ, ư` và 5 thanh điệu) trước khi chốt code.

---

## 6. Rủi ro kỹ thuật & Phương án giảm thiểu

| Rủi ro | Mức độ | Phương án xử lý |
|---|---|---|
| Tràn `localStorage` (~5MB) khi lưu nhiều ảnh kỷ niệm | Cao | Bắt buộc nén Canvas xuống ≤ 150KB/ảnh, hiển thị Quota Meter trong Settings, hỗ trợ Export/Import JSON. |
| Mất dữ liệu khi xóa lịch sử/cache trình duyệt | Cao | Tích hợp nút nhắc sao lưu JSON định kỳ trong Settings và hướng dẫn rõ tính chất lưu cục bộ. |
| Video YouTube người dùng dán bị chặn nhúng (Error 150) | Trung bình | Phát hiện lỗi ngay từ IFrame API, thông báo rõ nguyên nhân và giữ sẵn 3 kênh âm thanh môi trường offline làm dự phòng. |
| Chặn Autoplay âm thanh trên iOS Safari / Chrome | Trung bình | Không tự động phát tiếng khi load trang; dùng nút Play tương tác rõ ràng của người dùng để kích hoạt `AudioContext` và `YouTube Player`. |
| Lỗi font chữ tiếng Việt khi convert từ Stitch | Thấp | Chỉ định rõ cặp font hỗ trợ đầy đủ Vietnamese subset (`Be Vietnam Pro`, `Inter`, `Playfair Display`) trong prompt Stitch và `index.html`. |

