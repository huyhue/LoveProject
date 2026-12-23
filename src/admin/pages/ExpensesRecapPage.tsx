import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Download, RefreshCw, Scale, Search, Sparkles, Wallet } from 'lucide-react';
import {
  ExpenseMonthlySummary,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from '../../services/expenseService';
import { getLocalMonthKey } from '../../services/recapService';
import { CoupleExpenseEntry } from '../../types/app';
import { useAdminToast } from '../components/AdminToastProvider';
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
  const [categoryFilter, setCategoryFilter] = useState('');
  const [payerFilter, setPayerFilter] = useState<'all' | 'gia_huy' | 'thanh_yen'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<{
    budgetAnalysis: string;
    savingTips: string[];
    monthlyRecapDraft: string;
    model: string;
  } | null>(null);
  const { showToast } = useAdminToast();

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
      showToast({
        type: 'success',
        title: `Đã xuất file ${format.toUpperCase()}`,
        description: `expenses-${monthKey || 'all'}.${format}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Xuất dữ liệu thất bại.';
      setError(msg);
      showToast({ type: 'error', title: 'Xuất file thất bại', description: msg });
    } finally {
      setExporting(false);
    }
  };

  const handleRunAiAdvice = async () => {
    if (!spaceId || aiLoading) return;
    setAiLoading(true);
    setError(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.getAiExpenseAdvice(spaceId, monthKey);
      setAiAdvice({ ...res.advice, model: res.model });
      showToast({ type: 'success', title: 'Gemini đã phân tích chi tiêu & soạn Monthly Recap' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gọi Gemini phân tích chi tiêu.';
      setError(msg);
      showToast({ type: 'error', title: 'Lỗi AI Tư vấn', description: msg });
    } finally {
      setAiLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (payerFilter !== 'all' && item.paidBy !== payerFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        String(item.merchantName ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [items, categoryFilter, payerFilter, searchQuery]);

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
            disabled={!spaceId || aiLoading}
            onClick={() => void handleRunAiAdvice()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-primary/35 bg-primary/15 px-3 text-xs font-medium text-primary hover:bg-primary/25 disabled:opacity-50"
          >
            <Sparkles className={`h-3.5 w-3.5 ${aiLoading ? 'animate-pulse' : ''}`} />
            <span>{aiLoading ? 'Đang soạn AI...' : 'AI Tư vấn & Soạn Recap'}</span>
          </button>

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

      {aiAdvice && (
        <div className="glass-card space-y-3 rounded-card border border-primary/30 bg-primary/5 p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" />
              <span>AI Tư vấn Tài chính &amp; Monthly Recap</span>
            </span>
            <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-0.5 text-[10px] text-on-surface-variant">
              {aiAdvice.model}
            </span>
          </div>
          <p className="leading-relaxed text-tertiary">{aiAdvice.budgetAnalysis}</p>
          {aiAdvice.savingTips.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-on-surface-variant">
              {aiAdvice.savingTips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          )}
          {aiAdvice.monthlyRecapDraft && (
            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-tertiary">Bản nháp Monthly Recap</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(aiAdvice.monthlyRecapDraft);
                    showToast({ type: 'success', title: 'Đã copy bản nháp Monthly Recap' });
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:bg-white/15"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy Recap</span>
                </button>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed text-on-surface-variant">
                {aiAdvice.monthlyRecapDraft}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên khoản chi hoặc địa điểm..."
            aria-label="Tìm khoản chi tiêu"
            className="min-h-[34px] w-full rounded-full border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Lọc danh mục chi tiêu"
          className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
        >
          <option value="">Tất cả danh mục</option>
          <option value="food">Ăn uống</option>
          <option value="date">Hẹn hò</option>
          <option value="travel">Du lịch</option>
          <option value="home">Nhà cửa</option>
          <option value="gift">Quà tặng</option>
          <option value="other">Khác</option>
        </select>

        <select
          value={payerFilter}
          onChange={(e) => setPayerFilter(e.target.value as 'all' | 'gia_huy' | 'thanh_yen')}
          aria-label="Lọc người thanh toán"
          className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
        >
          <option value="all">Cả 2 người trả</option>
          <option value="gia_huy">{partnerNames.a} trả</option>
          <option value="thanh_yen">{partnerNames.b} trả</option>
        </select>
      </div>

      <div className="space-y-2">
        {filteredItems.length === 0 ? (
          <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
            Không có khoản chi nào phù hợp bộ lọc trong tháng {monthKey}.
          </div>
        ) : (
          filteredItems.map((item) => {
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
