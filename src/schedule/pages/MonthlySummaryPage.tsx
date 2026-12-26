import { useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Coins,
  FileText,
  Loader2,
  Mail,
} from 'lucide-react';
import { ScheduleChartsSection } from '../components/ScheduleChartsSection';
import { formatScheduleVnd } from '../services/colleagueDebtService';
import {
  computeYear2027MonthlySummaries,
  exportSchedulePdf,
} from '../services/monthlyStatsService';
import {
  computeYear2027SalaryEstimates,
  resolveSalaryRates,
} from '../services/salaryEstimatorService';
import { computeOverloadedWeeks } from '../services/scheduleAnalyticsService';
import {
  DEFAULT_SCHEDULE_EMAIL_RECIPIENTS,
  sendScheduleReportEmail,
} from '../services/scheduleEmailService';
import { DEFAULT_ANCHOR_CONFIG_2027 } from '../services/scheduleGenerator';
import {
  ColleagueDebtEntry,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
} from '../types/schedule';

export interface MonthlySummaryPageProps {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly anchor?: ScheduleAnchorConfig;
  readonly debts?: readonly ColleagueDebtEntry[];
  readonly onUpdateAnchor?: (next: ScheduleAnchorConfig) => void;
  readonly onOpenMonth: (month: number) => void;
}

export function MonthlySummaryPage({
  allDays,
  anchor = DEFAULT_ANCHOR_CONFIG_2027,
  debts = [],
  onUpdateAnchor,
  onOpenMonth,
}: MonthlySummaryPageProps) {
  const yearLabel = allDays[0]?.date.slice(0, 4) || '2027';
  const summaries = computeYear2027MonthlySummaries(allDays);
  const salaryRates = resolveSalaryRates(anchor);
  const yearSalary = computeYear2027SalaryEstimates(allDays, anchor, debts);
  const overloadedWeeks = computeOverloadedWeeks(allDays);
  const [recipientInput, setRecipientInput] = useState(
    DEFAULT_SCHEDULE_EMAIL_RECIPIENTS.join(', '),
  );
  const [sendingTarget, setSendingTarget] = useState<null | 'year' | number>(null);
  const [emailNotice, setEmailNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const yearTotals = summaries.reduce(
    (acc, m) => ({
      shifts: acc.shifts + m.totalShifts,
      hours: acc.hours + m.totalHours,
      effectiveHours: acc.effectiveHours + m.effectiveHours,
      ondaHours: acc.ondaHours + m.ondaHours,
      rohaHours: acc.rohaHours + m.rohaHours,
    }),
    { shifts: 0, hours: 0, effectiveHours: 0, ondaHours: 0, rohaHours: 0 },
  );

  const handleExportPdf = (month?: number) => {
    exportSchedulePdf(allDays, month);
  };

  const handleSendEmail = async (month?: number) => {
    const target = month ?? 'year';
    setSendingTarget(target);
    setEmailNotice(null);
    try {
      const result = await sendScheduleReportEmail({
        days: allDays,
        monthFilter: month,
        recipients: recipientInput,
      });
      const scopeLabel = month ? `Tháng ${month}/${yearLabel}` : `Cả năm ${yearLabel}`;
      setEmailNotice({
        type: 'success',
        message: `Đã gửi báo cáo ${scopeLabel} tới ${result.recipients.join(', ')}.`,
      });
    } catch (error) {
      setEmailNotice({
        type: 'error',
        message: error instanceof Error ? error.message : 'Không thể gửi email.',
      });
    } finally {
      setSendingTarget(null);
    }
  };

  return (
    <div className="space-y-5" data-testid="schedule-summary-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold text-tertiary">
            Tổng hợp Giờ làm 12 Tháng · {yearLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sendingTarget !== null}
            onClick={() => void handleSendEmail()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-4 text-xs font-semibold text-primary transition hover:bg-primary/25 disabled:opacity-50"
          >
            {sendingTarget === 'year' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            <span>{sendingTarget === 'year' ? 'Đang gửi...' : 'Gửi Email cả năm'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExportPdf()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Xuất PDF cả năm</span>
          </button>
        </div>
      </div>

      {/* Email recipients & status */}
      <div className="glass-card flex flex-col gap-2 rounded-card border border-white/10 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <label
            htmlFor="schedule-email-recipients"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant"
          >
            <Mail className="h-3.5 w-3.5 text-primary" />
            <span>Email nhận báo cáo:</span>
          </label>
          <input
            id="schedule-email-recipients"
            type="text"
            value={recipientInput}
            onChange={(e) => setRecipientInput(e.target.value)}
            placeholder="tpgiahuy5@gmail.com, tranthithanhyen2208@gmail.com"
            className="min-w-[260px] flex-1 rounded-full border border-white/15 bg-black/25 px-3 py-1.5 text-xs text-tertiary outline-none focus:border-primary"
          />
        </div>
        {emailNotice && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              emailNotice.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-200'
                : 'bg-rose-500/15 text-rose-200'
            }`}
          >
            {emailNotice.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{emailNotice.message}</span>
          </div>
        )}
      </div>

      {/* Salary Estimator Config */}
      <div className="glass-card rounded-card border border-white/10 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-tertiary">
            <Coins className="h-4 w-4 text-primary" />
            <span>Ước tính thu nhập &amp; Lương tháng 2027</span>
          </div>
          <span className="text-[11px] text-on-surface-variant">
            Tự động tính theo giờ hệ số + phụ cấp + sổ nợ đồng nghiệp
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
            <span>Đơn giá ONDA (đ/giờ)</span>
            <input
              type="number"
              min={0}
              step={5000}
              value={salaryRates.ondaHourlyRateVnd}
              onChange={(e) =>
                onUpdateAnchor?.({
                  ...anchor,
                  ondaHourlyRateVnd: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-semibold text-tertiary outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
            <span>Đơn giá ROHA (đ/giờ)</span>
            <input
              type="number"
              min={0}
              step={5000}
              value={salaryRates.rohaHourlyRateVnd}
              onChange={(e) =>
                onUpdateAnchor?.({
                  ...anchor,
                  rohaHourlyRateVnd: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-semibold text-tertiary outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
            <span>Phụ cấp cố định (đ/tháng)</span>
            <input
              type="number"
              min={0}
              step={100000}
              value={salaryRates.monthlyAllowanceVnd}
              onChange={(e) =>
                onUpdateAnchor?.({
                  ...anchor,
                  monthlyAllowanceVnd: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-semibold text-tertiary outline-none focus:border-primary"
            />
          </label>
        </div>
      </div>

      {/* Year KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="glass-card rounded-card p-4">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Tổng ca năm {yearLabel}</span>
            <CalendarCheck2 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {yearTotals.shifts} ca
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Tổng giờ thực tế</span>
            <Clock3 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.hours * 100) / 100}h
          </p>
          <p className="text-[11px] text-primary">
            Quy đổi hệ số: {Math.round(yearTotals.effectiveHours * 100) / 100}h
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <span className="text-xs text-pink-200">Tổng giờ ONDA</span>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.ondaHours * 100) / 100}h
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <span className="text-xs text-emerald-200">Tổng giờ ROHA</span>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.rohaHours * 100) / 100}h
          </p>
        </div>
        <div className="glass-card col-span-2 rounded-card border border-primary/25 bg-primary/10 p-4 sm:col-span-1">
          <span className="text-xs text-primary">Thu nhập dự kiến {yearLabel}</span>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {formatScheduleVnd(yearSalary.grandTotalVnd)}
          </p>
          <p className="text-[11px] text-on-surface-variant">
            Trung bình {formatScheduleVnd(Math.round(yearSalary.grandTotalVnd / 12))}/tháng
          </p>
        </div>
      </div>

      {/* Charts & Overload Alerts */}
      <ScheduleChartsSection
        yearLabel={yearLabel}
        summaries={summaries}
        salaryMonths={yearSalary.months}
        overloadedWeeks={overloadedWeeks}
      />

      {/* 12 Months Table */}
      <div className="glass-card overflow-hidden rounded-card border border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#221218]/90 text-[11px] uppercase tracking-wider text-on-surface-variant">
              <tr>
                <th className="px-4 py-3">Tháng</th>
                <th className="px-4 py-3 text-right">Số ca</th>
                <th className="px-4 py-3 text-right">Tổng giờ</th>
                <th className="px-4 py-3 text-right">Giờ ONDA</th>
                <th className="px-4 py-3 text-right">Giờ ROHA</th>
                <th className="px-4 py-3 text-right">Giờ hệ số</th>
                <th className="px-4 py-3 text-right">Lương dự kiến</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {summaries.map((m) => {
                const salary = yearSalary.months.find((s) => s.month === m.month);
                return (
                <tr key={m.month} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-semibold text-tertiary">
                    <button
                      type="button"
                      onClick={() => onOpenMonth(m.month)}
                      className="hover:text-primary hover:underline"
                    >
                      Tháng {m.month} / {yearLabel}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{m.totalShifts}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-bold text-tertiary">
                    {m.totalHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-pink-200">
                    {m.ondaHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-200">
                    {m.rohaHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-primary">
                    {m.effectiveHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-200">
                    {formatScheduleVnd(salary?.totalEstimatedVnd ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sendingTarget !== null}
                        onClick={() => void handleSendEmail(m.month)}
                        className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-1 text-[11px] text-primary hover:bg-primary/20 disabled:opacity-50"
                      >
                        {sendingTarget === m.month ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Mail className="h-3 w-3" />
                        )}
                        <span>{sendingTarget === m.month ? 'Gửi...' : 'Email'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportPdf(m.month)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:bg-white/15"
                      >
                        <FileText className="h-3 w-3 text-primary" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
