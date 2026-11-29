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

## Giai đoạn 2: Design trên Google Stitch (`design`)

### 2.1. Định hướng Visual Design System (cho `DESIGN.md` / Prompt Stitch)
- **Phong cách chủ đạo:** Warm Glassmorphism & Cozy Editorial.
- **Bảng màu cốt lõi:**
  - Nền kính mờ sáng ấm: `rgba(255, 248, 243, 0.16)` – `rgba(30, 20, 24, 0.45)` tùy độ sáng nền, viền kính `rgba(255, 255, 255, 0.25)`, `backdrop-blur: 16px`.
  - Điểm nhấn (Accent): Hồng đào ấm (`#F4A29E`), Vàng hổ phách dịu (`#F6C28B`), Kem sữa (`#FFF8F2`).
- **Typography (Bắt buộc hỗ trợ tốt tiếng Việt):**
  - Display / Tiêu đề & Số ngày yêu: `Playfair Display` hoặc `Fraunces` (nét mềm mại, lãng mạn).
  - Body / UI Controls: `Be Vietnam Pro` hoặc `Plus Jakarta Sans` (rõ dấu tiếng Việt trên mọi kích thước nhỏ).

### 2.2. Danh sách màn hình & trạng thái cần thiết kế trên Google Stitch (Screen Inventory)
Thiết kế ưu tiên khung **Desktop (1440×900)** và **Mobile (390×844)**:

1. **Màn hình 1 — Main Ambient Canvas (Trang chủ chính):**
   - Nền phong cảnh hoàng hôn toàn màn hình có hạt sáng nhẹ.
   - **Top Bar:** Tên app `Yêu Mỗi Ngày · Gia Huy & Thanh Yên`, huy hiệu `Chế độ xem` (hoặc `Gia Huy / Thanh Yên` khi mở khóa), nút `Mở khóa viết` và `Cài đặt`.
   - **Centerpiece:** Số ngày yêu cỡ lớn (`365 Ngày`), dòng phụ `1 năm · 0 tháng · 0 ngày`, thẻ kính mờ hiển thị **Lời nhắn trọng tâm** (kèm tên tác giả/khung giờ), và 2–3 badge **Mốc kỷ niệm sắp tới**.
   - **Bottom Floating Dock:** Mini-player trạng thái nhạc + 4 nút mở nhanh: `Lời nhắn & Checklist`, `Nhạc & Âm thanh`, `Không gian`, `Kỷ niệm & Love Jar`.
2. **Màn hình 2 — Panel Daily Love Note & Care Checklist (2 chế độ: Hôm nay & Lịch sử):**
   - Khối viết Daily Love Note (chọn mood, nút ghim ra màn hình chính).
   - Danh sách Care Checklist có dấu tick trạng thái của Gia Huy / Thanh Yên + nút thêm việc riêng hôm nay.
   - Tab/Bộ chọn **Lịch sử theo ngày** dạng lịch/danh sách ngày cũ để đọc lại.
3. **Màn hình 3 — Panel Nhạc nền & Không gian cảm xúc (Music & Theme):**
   - **Music Player Drawer:** Thẻ đang phát YouTube + ô dán link YouTube + playlist chọn sẵn + 3 thanh trộn âm thanh môi trường (`Mưa rơi`, `Sóng biển`, `Lửa trại`).
   - **Theme Customizer Drawer:** 4 thẻ chọn chủ đề (`Hoàng hôn`, `Biển chiều`, `Rừng thông`, `Phòng ấm áp`) + nút tải ảnh kỷ niệm riêng + thanh chỉnh độ tối nền & bật/tắt hạt sáng.
4. **Màn hình 4 — Panel Nhật ký Khoảnh khắc & Love Jar:**
   - **Tab Khoảnh khắc:** Timeline thẻ ảnh kỷ niệm bo góc mềm, ngày tháng, tag cảm xúc, nút `+ Thêm khoảnh khắc`.
   - **Tab Love Jar:** Hình minh họa chiếc lọ thủy tinh ấm áp + nút nổi bật **"Rút ngẫu nhiên 1 mảnh giấy"** + thẻ mảnh giấy mở ra với 3 màu phân loại (`Lý do yêu`, `Dỗ dành & Xin lỗi`, `Lời hứa nhỏ`).
5. **Màn hình 5 — Passcode Gate & Settings Modal:**
   - Hộp thoại nhập mã bí mật 4–6 số gọn gàng + chọn nhanh tư cách `Gia Huy` / `Thanh Yên`.
   - Modal Cài đặt: chỉnh ngày kỷ niệm, quản lý mốc tùy chỉnh, đổi mã bí mật, thanh đo dung lượng `localStorage`, nút Xuất/Nhập file `.json`.

*(Mẹo: Có thể sử dụng các skill sẵn có trong workspace như `enhance-prompt`, `design-md`, `stitch::generate-design` để tạo đồng bộ 5 màn hình này trên Stitch.)*

---

## Giai đoạn 3: Download & Chuẩn bị Design từ Stitch (`download design stitch`)
- [ ] Xuất/Tải toàn bộ mã HTML/CSS và tài nguyên hình ảnh từ dự án Google Stitch về thư mục tham chiếu (hoặc thư mục tạm trong dự án, ví dụ `stitch-export/`).
- [ ] Chạy bước trích xuất design system (`DESIGN.md` / `stitch::extract-design-md`) để chuẩn hóa biến CSS (`--color-accent`, `--glass-bg`, `--radius-card`) vào cấu hình Tailwind CSS.
- [ ] Kiểm tra hiển thị tiếng Việt, kiểm tra độ tương phản chữ trên từng ảnh nền và chọn lọc ảnh chủ đề tối ưu dung lượng (WebP).

---

## Giai đoạn 4: Code — Convert Design sang React Components (`code`)

Chia thành 6 bước tăng dần (incremental slices), mỗi bước hoàn thành đều chạy kiểm tra được ngay:

### Bước 4.1: Khởi tạo dự án & Hạ tầng dữ liệu (Foundation)
- Khởi tạo project **Vite + React + TypeScript + Tailwind CSS** (`lucide-react` cho icons).
- Cài đặt font Google Fonts (`Playfair Display`, `Be Vietnam Pro`) trong `index.html`.
- Xây dựng `src/types/app.ts` và tầng `src/services/`:
  - `storageService.ts` (đọc/ghi an toàn, đo byte `localStorage`, `QuotaExceededError` handling).
  - `cryptoService.ts` (SHA-256 passcode hashing).
  - `imageCompressor.ts` (Canvas resize + nén WebP/JPEG sang Base64 ≤ 180KB).
  - `dateCalculator.ts` (tính ngày yêu, năm/tháng/ngày, mốc sắp tới, khung giờ).
  - `rolloverService.ts` (tự động reset Care Checklist lúc 00:00 và đóng băng lịch sử ngày cũ).
  - `seedData.ts` (dữ liệu mẫu mặc định khi mở web lần đầu).

### Bước 4.2: Convert Layout Chính & Cơ chế Mở khóa (Core Shell & Auth Gate)
- Dùng quy trình convert từ HTML Stitch sang các component trong `src/components/ui/` và `src/components/layout/`:
  - `AmbientBackground.tsx` (lớp nền + dimmer + particles nhẹ).
  - `TopBar.tsx` (trạng thái Read-only / Unlocked + Persona Switcher Gia Huy / Thanh Yên + nút Settings).
  - `FloatingDock.tsx` (responsive Desktop dock & Mobile bottom navigation).
  - `CenterpieceCounter.tsx` (đếm ngày yêu, note ghim / câu chúc theo khung giờ, mốc kỷ niệm sắp tới).
  - `PasscodeModal.tsx` & `AuthGateContext` (bảo vệ mọi thao tác ghi/sửa/xóa).

### Bước 4.3: Tính năng Daily Love Note, Care Checklist & Lịch sử
- Convert UI từ Stitch cho `src/features/daily-care/`:
  - Form viết Daily Love Note + chọn Mood + Ghim ra màn hình chính.
  - Danh sách Care Checklist hằng ngày (tick hai chiều Gia Huy / Thanh Yên + thêm việc riêng trong ngày + chỉnh sửa mẫu hằng ngày).
  - Giao diện **Lịch sử theo ngày** cho phép chọn ngày bất kỳ để đọc lại note và xem checklist đã hoàn thành.

### Bước 4.4: Tính năng Trình phát nhạc kép & Tùy chỉnh không gian
- Convert UI từ Stitch cho `src/features/music-player/` & `src/features/theme-customizer/`:
  - `useYouTubePlayer.ts`: tích hợp YouTube IFrame API, parser nhiều định dạng link YouTube, xử lý lỗi embed 101/150.
  - `useAmbientAudio.ts`: Web Audio API tạo âm thanh Mưa rơi / Sóng biển / Lửa trại chạy offline 100%, trộn âm lượng độc lập.
  - Mini-player trên FloatingDock luôn đồng bộ trạng thái phát.
  - Theme Customizer: chuyển 4 chủ đề mặc định + tải ảnh nền cá nhân (nén Base64) + thanh chỉnh độ mờ/tối nền & bật/tắt hạt sáng.

### Bước 4.5: Tính năng Nhật ký Khoảnh khắc, Love Jar & Cài đặt
- Convert UI từ Stitch cho `src/features/memory-jar/` & `src/features/settings/`:
  - **Memory Timeline:** thêm/xem/xóa kỷ niệm kèm ảnh nén Base64 + Modal Lightbox phóng to ảnh.
  - **Love Jar:** thêm/lọc mảnh giấy theo 3 loại (`Lý do yêu`, `Dỗ dành & Xin lỗi`, `Lời hứa`) + trải nghiệm bấm **"Rút ngẫu nhiên 1 mảnh giấy"**.
  - **Settings Modal:** sửa ngày kỷ niệm, quản lý mốc tùy chỉnh, đổi mã bí mật, xem thanh đo dung lượng `localStorage`, nút **Xuất / Nhập JSON sao lưu**.

### Bước 4.6: Kiểm thử, Tối ưu & Triển khai (QA & Deploy)
- Viết Unit Tests (Vitest) cho các hàm logic quan trọng: `dateCalculator`, `rolloverService`, `extractYouTubeId`, `storageService`.
- Kiểm thử thực tế trên trình duyệt (Desktop 1440×900 & Mobile 390×844):
  - Luồng Read-only vs Passcode Unlock.
  - Nén ảnh > 3MB và kiểm tra dung lượng `localStorage`.
  - Test chuyển ngày qua 00:00 (rollover checklist).
  - Test âm thanh offline và lỗi link YouTube.
- Build production (`npm run build`) và deploy static lên **Vercel / Netlify / Cloudflare Pages**.

