export type SpaId = 'ONDA' | 'ROHA';

export type ShiftColor = 'yellow' | 'red' | 'none';

export type ShiftStatus =
  | 'scheduled'
  | 'off'
  | 'overtime'
  | 'swapped'
  | 'covered_for'
  | 'covered_by';

export interface ScheduleAnchorConfig {
  year: 2027;
  /** Tuần đầu tiên của năm 2027 (01–03/01) làm ở Spa nào */
  firstWeekSpa: SpaId;
  /** Offset chu kỳ Thứ 3 (0..3): cyclePos = (weekIndex + offset) % 4; < 2 là tuần làm */
  tuesdayCycleOffset: 0 | 1 | 2 | 3;
  /** Mức quy đổi nợ đồng nghiệp mặc định (VNĐ/giờ) */
  hourlyDebtRateVnd: number;
  /** Đơn giá lương dự kiến tại ONDA Spa (VNĐ/giờ) */
  ondaHourlyRateVnd?: number;
  /** Đơn giá lương dự kiến tại ROHA Spa (VNĐ/giờ) */
  rohaHourlyRateVnd?: number;
  /** Phụ cấp cố định hằng tháng (VNĐ/tháng) */
  monthlyAllowanceVnd?: number;
}

export interface ShiftSegment {
  id: string;
  startTime: string;
  endTime: string;
  hours: number;
  spa?: SpaId;
  payMultiplier?: number;
}

export interface DayShiftOverride {
  date: string; // YYYY-MM-DD
  spa?: SpaId;
  status?: ShiftStatus;
  shiftColor?: ShiftColor;
  startTime?: string;
  endTime?: string;
  hours?: number;
  payMultiplier?: number;
  segments?: ShiftSegment[];
  colleagueName?: string;
  note?: string;
  updatedAt: string;
}

export interface GeneratedWorkDay {
  date: string; // YYYY-MM-DD
  month: number; // 1..12
  dayOfMonth: number; // 1..31
  dayOfWeek: number; // 0 (CN) .. 6 (T7)
  weekIndex: number; // 0..52
  spa: SpaId;
  defaultSpa: SpaId;
  status: ShiftStatus;
  shiftColor: ShiftColor;
  startTime: string;
  endTime: string;
  hours: number;
  payMultiplier: number;
  effectiveHours: number;
  segments: ShiftSegment[];
  isSplitShift: boolean;
  colleagueName: string;
  note: string;
  isOverridden: boolean;
  isExceptionSeed: boolean;
}

export interface ColleagueDebtEntry {
  id: string;
  date: string; // YYYY-MM-DD
  colleagueName: string;
  /** owed_to_me: mình làm giúp họ (+); i_owe: họ làm giúp mình (-) */
  direction: 'owed_to_me' | 'i_owe';
  hours: number;
  ratePerHour: number;
  note: string;
  settled: boolean;
  settledAt?: string;
}

export interface ScheduleWorkspaceState {
  anchor: ScheduleAnchorConfig;
  overridesByDate: Record<string, DayShiftOverride>;
  debts: ColleagueDebtEntry[];
  lastModifiedAt?: string;
  pendingSync?: boolean;
}
