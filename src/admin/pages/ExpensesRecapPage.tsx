import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw, Scale, Wallet } from 'lucide-react';
import {
  ExpenseMonthlySummary,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from '../../services/expenseService';
import { getLocalMonthKey } from '../../services/recapService';
import { CoupleExpenseEntry } from '../../types/app';
import { AdminSpaceSummary, createAdminApiClient } from '../services/adminApiClient';

export interface ExpensesRecapPageProps {
  readonly accessToken: string;
}

export function ExpensesRecapPage({ accessToken }: ExpensesRecapPageProps) {
  const [spaces, setSpaces] = useState<AdminSpaceSummary[]>([]);
  const [spaceId, setSpaceId] = useState('');
  const [monthKey, setMonthKey] = useState(() => getLocalMonthKey(new Date()));
  const [summary, setSummary] = useState<ExpenseMonthlySummary | null>(null);
  const [items, setItems] = useState<CoupleExpenseEntry[]>([]);
  const [partnerNames, setPartnerNames] = useState({ a: 'Gia Huy', b: 'Thanh Yên' });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const api = createAdminApiClient(accessToken);
    void api
      .listSpaces()
      .then((res) => {
        if (!active) return;
        setSpaces(res.spaces);
        if (res.spaces.length > 0) {
          setSpaceId((prev) => prev || res.spaces[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Không tải được không gian.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const loadSummary = useCallback(async () => {
    if (!spaceId) return;
    setLoading(true);
    setError(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.getExpenseSummary(spaceId, monthKey);
      setSummary(res.summary);
      setItems(res.items);
      setPartnerNames({
        a: res.space.partnerAName || 'Gia Huy',
        b: res.space.partnerBName || 'Thanh Yên',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được báo cáo chi tiêu.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, monthKey, spaceId]);

  useEffect(() => {
    if (spaceId) {
      void loadSummary();
    }
  }, [loadSummary, spaceId]);

  const handleExport = async (format: 'csv' | 'json') => {
    if (!spaceId || exporting) return;
    setExporting(true);
    try {
      const api = createAdminApiClient(accessToken);
      const blob = await api.downloadExpensesExport(spaceId, monthKey, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenses-${monthKey || 'all'}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xuất dữ liệu thất bại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-expenses-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Báo cáo Chi tiêu hai người
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {spaces.length > 0 && (
            <select
              value={spaceId}
              onChange={(e) => setSpaceId(e.target.value)}
              aria-label="Chọn không gian xem chi tiêu"
              className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
            >
              {spaces.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.partner_a_name} &amp; {sp.partner_b_name}
                </option>
              ))}
            </select>
          )}

          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            aria-label="Chọn tháng báo cáo"
            className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadSummary()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            disabled={exporting || !spaceId}
            onClick={() => void handleExport('csv')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-on-primary disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất CSV</span>
          </button>

          <button
            type="button"
            disabled={exporting || !spaceId}
            onClick={() => void handleExport('json')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất JSON</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="glass-card rounded-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">
              Tổng chi tháng {monthKey}
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-tertiary">
              {formatVnd(summary.totalSpent)}
            </p>
            <p className="text-[11px] text-on-surface-variant">
              {summary.count} khoản ({summary.unsettledCount} chưa chốt)
            </p>
          </div>

          <div className="glass-card rounded-card p-4 text-xs">
            <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">
              Đã thanh toán
            </p>
            <div className="mt-2 space-y-1">
              <div className="flex justify-between">
                <span>{partnerNames.a}</span>
                <strong className="tabular-nums text-primary">
                  {formatVnd(summary.paidByPersona.gia_huy)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>{partnerNames.b}</span>
                <strong className="tabular-nums text-secondary">
                  {formatVnd(summary.paidByPersona.thanh_yen)}
                </strong>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-card p-4 text-xs">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-on-surface-variant">
              <Scale className="h-3.5 w-3.5 text-mint-soft" />
              <span>Cân đối 2 người</span>
            </div>
            {summary.debtor && summary.creditor && summary.netOwedAmount > 0 ? (
              <p className="mt-2 text-tertiary">
                <strong>{summary.debtor === 'gia_huy' ? partnerNames.a : partnerNames.b}</strong> cần
                bù{' '}
                <strong>{summary.creditor === 'gia_huy' ? partnerNames.a : partnerNames.b}</strong>{' '}
                <span className="tabular-nums font-bold text-mint-soft">
                  {formatVnd(summary.netOwedAmount)}
                </span>
              </p>
            ) : (
              <p className="mt-2 font-medium text-mint-soft">Hai bạn đang cân bằng ✨</p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
            Không có khoản chi nào trong tháng {monthKey}.
          </div>
        ) : (
          items.map((item) => {
            const cat = getExpenseCategoryMeta(item.category);
            return (
              <div
                key={item.id}
                className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-card p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-semibold text-tertiary">
                    {cat.emoji} {item.title}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {item.date} · {item.paidBy === 'gia_huy' ? partnerNames.a : partnerNames.b} trả ·{' '}
                    {getExpenseSplitLabel(item.splitMode)} ·{' '}
                    {item.settled ? 'Đã chốt' : 'Chưa chốt'}
                  </p>
                </div>
                <span className="tabular-nums text-sm font-bold text-primary">
                  {formatVnd(item.amount)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
