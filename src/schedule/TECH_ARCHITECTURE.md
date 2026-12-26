# TECH ARCHITECTURE — Hệ thống Quản lý Lịch Làm Việc 2027 (`React-Only`, No Backend)

## 1. Tổng quan kiến trúc
Ứng dụng **Quản lý Lịch Làm Việc 2027 (Spa ONDA & ROHA)** được xây dựng hoàn toàn bằng **React + TypeScript + Vite** ngay trong workspace `LoveProject`, **không sử dụng Backend**:

- **Tách chunk độc lập (`Code Splitting`):** Đặt toàn bộ mã nguồn tại `src/schedule/`, lazy-load tại `src/main.tsx` khi `window.location.pathname.startsWith('/schedule')`. Hoàn toàn không làm tăng dung lượng bundle của trang chủ `/` hay `/admin`.
- **Zero External Dependencies:** Dùng lại `React 19`, `Tailwind CSS`, `lucide-react` và `Vitest` sẵn có trong `package.json` gốc.
- **Client-side Persistence (`localStorage` + JSON Backup):** Toàn bộ lịch sinh tự động, ghi chú, chỉnh sửa ca, cấu hình mốc tuần (Anchor Config) và sổ nợ đồng nghiệp được lưu cục bộ trên `localStorage` (`ymn_work_schedule_2027_v1`), kèm tính năng **Xuất/Nhập file `.json`** và **Xuất bảng công `.csv`** (UTF-8 BOM cho Excel).

---

## 2. Cấu trúc thư mục (`src/schedule/`)

```
src/schedule/
├── TECH_ARCHITECTURE.md         # Tài liệu kiến trúc kỹ thuật (file này)
├── PRD.md                       # Tài liệu yêu cầu sản phẩm
├── PLAN.md                      # Lộ trình triển khai theo từng Phase
├── WorkScheduleApp.tsx          # Entry component cho route /schedule
├── types/
│   └── schedule.ts              # Types: SpaName, ShiftOverride, ColleagueDebtEntry, AnchorConfig
├── services/
│   ├── scheduleGenerator.ts     # Thuật toán sinh lịch 365 ngày năm 2027 (ca cố định, T3 2-làm/2-nghỉ, luân phiên ONDA/ROHA)
│   ├── monthlyStatsService.ts   # Tính tổng giờ làm theo tháng, theo Spa, hệ số nhân lương & xuất CSV
│   ├── colleagueDebtService.ts  # Tính số dư giờ & tiền nợ đồng nghiệp (40.000đ/giờ)
│   └── scheduleStorage.ts       # Đọc/ghi localStorage, reset về mặc định, export/import JSON
├── components/
│   ├── ScheduleLayout.tsx       # Shell giao diện giống Admin CRM (Sidebar, Topbar, Month Selector)
│   ├── CalendarMonthGrid.tsx    # Lưới lịch 7 cột (T2 → CN) tô màu phân biệt ONDA vs ROHA
│   ├── DayShiftDrawer.tsx       # Slide-over Drawer chỉnh sửa ca, hệ số lương, đổi spa, ghi chú
│   └── AnchorSettingsModal.tsx  # Cài đặt mốc tuần đầu năm 2027 (ONDA/ROHA & chu kỳ T3) khớp Excel
├── pages/
│   ├── CalendarPage.tsx         # Màn hình Lịch tháng + xem nhanh tuần
│   ├── MonthlySummaryPage.tsx   # Thống kê tổng giờ làm 12 tháng & xuất CSV
│   └── ColleagueDebtPage.tsx    # Sổ nợ giờ & tiền với đồng nghiệp (40.000đ/giờ)
└── __tests__/
    ├── scheduleGenerator.test.ts
    └── WorkScheduleApp.test.tsx
```

---

## 3. Mô hình dữ liệu (`src/schedule/types/schedule.ts`)

```ts
export type SpaId = 'ONDA' | 'ROHA';

export type ShiftStatus =
  | 'scheduled'     // Ca cố định bình thường
  | 'off'           // Ngày nghỉ
  | 'overtime'      // Làm thêm / nhân lương
  | 'swapped'       // Đổi ca
  | 'covered_for'   // Làm giúp đồng nghiệp (tăng giờ & đồng nghiệp nợ mình)
  | 'covered_by';   // Nhờ đồng nghiệp làm giúp (giảm giờ & mình nợ đồng nghiệp)

export interface ScheduleAnchorConfig {
  year: 2027;
  /** Tuần đầu tiên của 2027 làm ở spa nào ('ONDA' | 'ROHA') */
  firstWeekSpa: SpaId;
  /** Offset chu kỳ Thứ 3 (0..3): 0,1 = làm; 2,3 = nghỉ */
  tuesdayCycleOffset: 0 | 1 | 2 | 3;
  /** Mức quy đổi nợ đồng nghiệp (mặc định 40000 VNĐ/giờ) */
  hourlyDebtRateVnd: number;
}

export interface DayShiftOverride {
  date: string;           // YYYY-MM-DD (trong năm 2027)
  spa?: SpaId;            // Ghi đè Spa nếu đổi sang cơ sở khác
  status?: ShiftStatus;
  startTime?: string;     // VD: "17:30"
  endTime?: string;       // VD: "23:30"
  hours?: number;         // Số giờ thực tế (ghi đè nếu có)
  payMultiplier?: number; // Hệ số lương (1, 1.5, 2, 3...)
  colleagueName?: string; // Tên đồng nghiệp đổi/làm giúp
  note?: string;          // Ghi chú tự do
  updatedAt: string;
}

export interface ColleagueDebtEntry {
  id: string;
  date: string;           // YYYY-MM-DD
  colleagueName: string;
  direction: 'owed_to_me' | 'i_owe'; // owed_to_me: mình làm giúp; i_owe: họ làm giúp mình
  hours: number;
  ratePerHour: number;    // Mặc định 40000
  note: string;
  settled: boolean;
  settledAt?: string;
}
```

---

## 4. Thuật toán sinh lịch năm 2027 (`scheduleGenerator.ts`)

1. **Xác định tuần chuẩn (Tuần T2 → CN):**
   - Mỗi tuần được tính theo ngày **Thứ Hai** đầu tuần chứa ngày đó (ISO week hoặc tuần lịch bắt đầu từ Thứ Hai).
   - `weekIndex` tăng dần từ `0` ở tuần đầu tiên của năm 2027.
2. **Luân phiên Spa theo tuần (`ONDA` ↔ `ROHA`):**
   - `spa = ((weekIndex % 2) === 0) ? anchor.firstWeekSpa : (anchor.firstWeekSpa === 'ONDA' ? 'ROHA' : 'ONDA')`.
   - Đảm bảo cả 7 ngày trong cùng 1 tuần thuộc cùng 1 spa để tránh nhầm lẫn, vẫn cho phép ghi đè riêng từng ngày nếu đổi ca sang spa khác.
3. **Quy tắc ca cố định theo thứ trong tuần (`dayOfWeek`) & Màu Excel:**
   - **Ca Vàng (`6.0 giờ`):** `17:30 – 23:30` — áp dụng cho tối **Thứ 4 (3), Thứ 6 (5), Thứ 7 (6)** và tối **Thứ 3** thuộc tuần làm.
   - **Ca Đỏ (`10.0 giờ`):** `07:00 – 17:00` — áp dụng cho ngày **Chủ nhật (0)**.
   - **Thứ 3 (2) xen kẽ 2 tuần nghỉ / 2 tuần làm:**
     - Với `weekIndex = 0` tại tuần `28/12/2026 – 03/01/2027` (`firstWeekSpa = 'ONDA'`):
     - Tuần 1 (`05/01`), Tuần 2 (`12/01`): **Nghỉ** (`(weekIndex + offset) % 4` ở vị trí nghỉ).
     - Tuần 3 (`19/01`), Tuần 4 (`26/01`): **Làm Ca Vàng `17:30 – 23:30` (`6.0 giờ`)**.
   - **Thứ 2 (1), Thứ 5 (4):** Mặc định **Nghỉ** (`0 giờ`).
   - **Ngoại lệ mặc định Tháng 1 theo bảng Excel:**
     - `2027-01-02` (T7) & `2027-01-23` (T7): **Ca Đỏ `07:00 – 17:00` (`10.0 giờ`)**.
     - `2027-01-03` (CN) & `2027-01-24` (CN): **Ca Vàng `17:30 – 23:30` (`6.0 giờ`)**.
4. **Áp dụng ghi đè (`DayShiftOverride`):**
   - Hợp nhất lịch sinh tự động với map `overridesByDate[YYYY-MM-DD]` để tạo danh sách 365 ngày hoàn chỉnh cho năm 2027.
