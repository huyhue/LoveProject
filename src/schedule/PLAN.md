# PLAN — Lộ trình Xây dựng Hệ thống Quản lý Lịch Làm Việc 2027 (`React-Only`)

> Thứ tự ưu tiên tài liệu theo `.agents/rules/agents-rule.md`:
> `TECH_ARCHITECTURE.md` $\rightarrow$ `PRD.md` $\rightarrow$ `PLAN.md`.
> Sau khi hoàn thành mỗi task, đánh dấu `[x]` và ghi chú thay đổi.

---

## Phase 1: Thiết lập Module `/schedule` & Core Domain Logic
- [x] **1.1. Tách Route `/schedule` & Định nghĩa Types (`src/schedule/types/schedule.ts`)**
  - Khai báo `SpaId`, `ShiftStatus`, `ScheduleAnchorConfig`, `DayShiftOverride`, `ColleagueDebtEntry`.
  - Cập nhật `src/main.tsx` để lazy-load `WorkScheduleApp` khi pathname bắt đầu bằng `/schedule`.
- [x] **1.2. Bộ sinh lịch năm 2027 (`src/schedule/services/scheduleGenerator.ts`)**
  - Sinh đầy đủ 365 ngày năm 2027 theo đúng bảng Excel: Ca Vàng `17:30–23:30` (6h: tối 4-6-7 & T3 tuần làm), Ca Đỏ `07:00–17:00` (10h: CN), T3 chu kỳ 2 nghỉ (`05/01, 12/01`) – 2 làm (`19/01, 26/01`), luân phiên tuần `ONDA` (tuần đầu `01–03/01`) ↔ `ROHA`, kèm 4 ngày ngoại lệ T1 (`02/01, 23/01` Đỏ 10h; `03/01, 24/01` Vàng 6h).
- [x] **1.3. Service thống kê tháng, công nợ 40k/h & Lưu trữ (`src/schedule/services/`)**
  - `monthlyStatsService.ts`: tính tổng giờ làm thực tế, giờ nhân lương, giờ theo Spa `ONDA`/`ROHA` từng tháng và xuất CSV.
  - `colleagueDebtService.ts`: hạch toán giờ làm giúp/nhờ giúp với đơn giá `40.000đ/giờ`, tổng hợp số dư ròng theo từng đồng nghiệp.
  - `scheduleStorage.ts`: lưu/đọc `localStorage`, export/import JSON backup.

## Phase 2: Giao diện CRM & Lịch Tháng (`CalendarPage`)
- [x] **2.1. Khung giao diện `ScheduleLayout.tsx`**
  - Thiết kế đồng bộ phong cách Admin CRM (Sidebar điều hướng 3 mục: *Lịch làm việc 2027*, *Thống kê giờ làm*, *Sổ nợ đồng nghiệp*; Topbar chọn nhanh Tháng 1–12/2027, nút *Cài đặt mốc 2027*, *Xuất/Nhập JSON*).
- [x] **2.2. Lưới Lịch tháng `CalendarMonthGrid.tsx` & `CalendarPage.tsx`**
  - Lưới lịch 7 cột (`T2` → `CN`), badge tuần `ONDA` / `ROHA` nổi bật để tránh nhầm spa, hiển thị khung giờ, hệ số nhân lương và icon ghi chú trên từng ô ngày.
  - Banner tổng quan nhanh ngay đầu tháng: tổng ca, tổng giờ, tuần hiện tại làm ở Spa nào.

## Phase 3: Chỉnh sửa Ca, Ghi chú, Sổ nợ 40k/h & Thống kê 12 Tháng
- [x] **3.1. Slide-over Chỉnh sửa Ngày (`DayShiftDrawer.tsx`) & `AnchorSettingsModal.tsx`**
  - Cho phép sửa trạng thái ca, giờ làm, hệ số nhân lương, đổi Spa, ghi chú và tạo nhanh bút toán nợ đồng nghiệp ngay trong Drawer.
  - Modal cài đặt mốc tuần đầu năm 2027 (`firstWeekSpa`, `tuesdayCycleOffset`) khớp với bảng Excel thực tế.
- [x] **3.2. Trang Thống kê Giờ làm 12 Tháng (`MonthlySummaryPage.tsx`)**
  - Bảng tổng hợp 12 tháng năm 2027 (Tổng ca, Tổng giờ làm, Giờ ONDA, Giờ ROHA, Giờ quy đổi nhân lương) + nút xuất CSV tháng/năm.
- [x] **3.3. Trang Sổ nợ Đồng nghiệp (`ColleagueDebtPage.tsx`)**
  - Thêm/sửa/chốt nợ các khoản làm giúp hoặc nhờ đồng nghiệp làm giúp, tự động nhân `40.000đ/giờ`, hiển thị thẻ tổng hợp công nợ ròng theo từng đồng nghiệp.

## Phase 4: Kiểm thử & Nghiệm thu
- [x] **4.1. Unit & UI Integration Tests (`src/schedule/__tests__/`)**
  - Test thuật toán sinh lịch 2027 (T4/6/7, CN, T3 2-làm/2-nghỉ, luân phiên ONDA/ROHA), test tính giờ tháng và test công nợ 40.000đ/giờ.
  - Test luồng UI chỉnh sửa ghi chú, lưu `localStorage`, đổi mốc tuần và thêm khoản nợ đồng nghiệp.
- [x] **4.2. Kiểm tra Build & Bundle Isolation**
  - Chạy `npm test` và `npm run build` (`tsc --noEmit && vite build`), xác minh `/schedule` tách chunk độc lập, không ảnh hưởng `/` và `/admin`.

## Phase 5: Hỗ trợ Ca gãy (Split Shift) & Tự động tính giờ
- [x] **5.1. Hỗ trợ nhiều khung giờ trong ngày (`ShiftSegment[]`)**
  - Mở rộng `schedule.ts`, `scheduleGenerator.ts` (kèm `computeHoursBetweenTimes`) và `monthlyStatsService.ts` để tính tổng giờ & tách giờ `ONDA`/`ROHA` chính xác theo từng ca trong ngày.
- [x] **5.2. Giao diện Ca gãy trên `DayShiftDrawer.tsx` & `CalendarMonthGrid.tsx`**
  - Thêm nút **"+ Thêm ca (Ca gãy)"**, preset **"Ca gãy Sáng+Tối (10h)"**, tự tính `Số giờ` khi nhập `Giờ vào`/`Giờ ra`, và hiển thị badge **`Ca gãy`** màu tím trên lịch tháng.
