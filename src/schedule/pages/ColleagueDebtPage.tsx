import { useState } from 'react';
import { CheckCircle2, Plus, Trash2, Wallet } from 'lucide-react';
import {
  computeColleagueDebtTotals,
  formatScheduleVnd,
} from '../services/colleagueDebtService';
import { ColleagueDebtEntry } from '../types/schedule';

export interface ColleagueDebtPageProps {
  readonly debts: readonly ColleagueDebtEntry[];
  readonly hourlyRateVnd: number;
  readonly onAddDebt: (entry: ColleagueDebtEntry) => void;
  readonly onToggleSettle: (id: string) => void;
  readonly onDeleteDebt: (id: string) => void;
}

export function ColleagueDebtPage({
  debts,
  hourlyRateVnd,
  onAddDebt,
  onToggleSettle,
  onDeleteDebt,
}: ColleagueDebtPageProps) {
  const [date, setDate] = useState('2027-01-10');
  const [colleagueName, setColleagueName] = useState('');
  const [direction, setDirection] = useState<'owed_to_me' | 'i_owe'>('owed_to_me');
  const [hours, setHours] = useState('6');
  const [note, setNote] = useState('');

  const totals = computeColleagueDebtTotals(debts);
  const previewHours = Math.max(0, Number(hours) || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colleagueName.trim() || previewHours <= 0) return;

    onAddDebt({
      id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      colleagueName: colleagueName.trim(),
      direction,
      hours: previewHours,
      ratePerHour: hourlyRateVnd,
      note: note.trim(),
      settled: false,
    });

    setColleagueName('');
    setNote('');
  };

  return (
    <div className="space-y-5" data-testid="schedule-debts-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold text-tertiary">
            Sổ nợ giờ &amp; tiền Đồng nghiệp ({formatScheduleVnd(hourlyRateVnd)}/giờ)
          </h2>
        </div>
      </div>

      {/* Debt KPI Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-card rounded-card p-4">
          <p className="text-xs text-emerald-200">Đồng nghiệp nợ mình (+)</p>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {formatScheduleVnd(totals.totalOwedToMeVnd)}
          </p>
          <p className="text-[11px] text-on-surface-variant">{totals.totalOwedToMeHours} giờ</p>
        </div>

        <div className="glass-card rounded-card p-4">
          <p className="text-xs text-rose-200">Mình nợ đồng nghiệp (-)</p>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {formatScheduleVnd(totals.totalIOweVnd)}
          </p>
          <p className="text-[11px] text-on-surface-variant">{totals.totalIOweHours} giờ</p>
        </div>

        <div className="glass-card rounded-card p-4">
          <p className="text-xs text-primary">Chênh lệch ròng</p>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {totals.netBalanceVnd >= 0 ? '+' : ''}
            {formatScheduleVnd(totals.netBalanceVnd)}
          </p>
          <p className="text-[11px] text-on-surface-variant">
            {totals.netBalanceHours >= 0 ? '+' : ''}
            {totals.netBalanceHours} giờ
          </p>
        </div>
      </div>

      {/* Add Debt Form */}
      <form onSubmit={handleSubmit} className="glass-card space-y-3 rounded-card p-5 text-xs">
        <h3 className="text-sm font-semibold text-tertiary">Thêm khoản làm giúp / đổi ca</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="text-on-surface-variant">Ngày</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary"
            />
          </label>
          <label className="space-y-1">
            <span className="text-on-surface-variant">Tên đồng nghiệp</span>
            <input
              type="text"
              value={colleagueName}
              onChange={(e) => setColleagueName(e.target.value)}
              placeholder="VD: Chị Lan, Bé Vy..."
              aria-label="Tên đồng nghiệp"
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary"
            />
          </label>
          <label className="space-y-1">
            <span className="text-on-surface-variant">Chiều công nợ</span>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'owed_to_me' | 'i_owe')}
              aria-label="Chiều công nợ"
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
            >
              <option value="owed_to_me">Mình làm giúp họ (+)</option>
              <option value="i_owe">Họ làm giúp mình (-)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-on-surface-variant">Số giờ</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              aria-label="Số giờ nợ"
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú (VD: Làm giúp ca tối T6 tại ONDA)..."
            className="min-h-[38px] min-w-[220px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary"
          />
          <button
            type="submit"
            disabled={!colleagueName.trim() || previewHours <= 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              Thêm ({formatScheduleVnd(previewHours * hourlyRateVnd)})
            </span>
          </button>
        </div>
      </form>

      {/* Per Colleague Summary */}
      {totals.byColleague.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {totals.byColleague.map((person) => (
            <div key={person.colleagueName} className="glass-card rounded-card p-4 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-tertiary">{person.colleagueName}</p>
                <span
                  className={`tabular-nums font-bold ${
                    person.netAmountVnd > 0
                      ? 'text-emerald-300'
                      : person.netAmountVnd < 0
                        ? 'text-rose-300'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {person.netAmountVnd >= 0 ? '+' : ''}
                  {formatScheduleVnd(person.netAmountVnd)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Mình giúp: {person.owedToMeHours}h · Nhờ giúp: {person.iOweHours}h · Chưa chốt:{' '}
                {person.unsettledCount}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Entries List */}
      <div className="space-y-2">
        {debts.length === 0 ? (
          <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
            Chưa có khoản nợ giờ nào với đồng nghiệp.
          </div>
        ) : (
          debts.map((entry) => {
            const amount = Math.round(entry.hours * entry.ratePerHour);
            return (
              <div
                key={entry.id}
                className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-card p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        entry.direction === 'owed_to_me'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-rose-500/20 text-rose-200'
                      }`}
                    >
                      {entry.direction === 'owed_to_me' ? 'Họ nợ mình' : 'Mình nợ họ'}
                    </span>
                    <strong className="text-tertiary">{entry.colleagueName}</strong>
                    <span className="text-on-surface-variant">{entry.date}</span>
                    {entry.settled && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-mint-soft">
                        Đã chốt
                      </span>
                    )}
                  </div>
                  {entry.note && <p className="text-[11px] text-on-surface-variant">{entry.note}</p>}
                </div>

                <div className="flex items-center gap-2">
                  <span className="tabular-nums font-bold text-tertiary">
                    {entry.hours}h · {formatScheduleVnd(amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleSettle(entry.id)}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 text-[11px] text-tertiary hover:bg-white/15"
                  >
                    <CheckCircle2 className="h-3 w-3 text-mint-soft" />
                    <span>{entry.settled ? 'Mở lại' : 'Chốt'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDebt(entry.id)}
                    aria-label={`Xóa khoản nợ ${entry.id}`}
                    className="inline-flex min-h-[28px] items-center rounded-full border border-rose-400/30 bg-rose-500/10 px-2 text-rose-200 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
