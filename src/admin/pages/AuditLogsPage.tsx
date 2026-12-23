import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, ScrollText, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { AdminColumn, AdminDataTable } from '../components/AdminDataTable';
import { AdminSlideOverDrawer } from '../components/AdminSlideOverDrawer';
import { useAdminToast } from '../components/AdminToastProvider';
import { AdminAuditLogRow, createAdminApiClient } from '../services/adminApiClient';

export interface AuditLogsPageProps {
  readonly accessToken: string;
}

const ACTION_FILTERS = [
  '',
  'UPDATE_SPACE',
  'RESET_PASSCODE',
  'DELETE_MEDIA',
  'DELETE_CONTENT',
  'BULK_DELETE_MEDIA',
  'BULK_DELETE_CONTENT',
  'TEST_NOTIFICATION',
  'TRIGGER_CRON',
];

export function AuditLogsPage({ accessToken }: AuditLogsPageProps) {
  const [logs, setLogs] = useState<AdminAuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiReviewing, setAiReviewing] = useState(false);
  const [aiReview, setAiReview] = useState<{
    summary: string;
    highRiskAlerts: string[];
    recommendations: string[];
    model: string;
  } | null>(null);
  const { showToast } = useAdminToast();

  const limit = 25;

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.listAuditLogs({
        page,
        limit,
        action: actionFilter || undefined,
      });
      setLogs(res.logs);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được nhật ký Audit.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, actionFilter, page]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleRunAiAudit = async () => {
    if (aiReviewing) return;
    setAiReviewing(true);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.getAiAuditSummary(logs);
      setAiReview({ ...res.review, model: res.model });
      showToast({ type: 'success', title: 'Gemini đã rà soát xong nhật ký Audit' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Rà soát Audit AI thất bại',
        description: err instanceof Error ? err.message : 'Lỗi kết nối Gemini API.',
      });
    } finally {
      setAiReviewing(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (log) =>
        log.admin_email.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        String(log.target_resource ?? '')
          .toLowerCase()
          .includes(q),
    );
  }, [logs, searchQuery]);

  const columns: ReadonlyArray<AdminColumn<AdminAuditLogRow>> = [
    {
      id: 'action',
      header: 'Hành động',
      sortable: true,
      sortValue: (row) => row.action,
      render: (row) => (
        <span className="inline-block rounded-full bg-primary/20 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
          {row.action}
        </span>
      ),
    },
    {
      id: 'admin_email',
      header: 'Quản trị viên',
      sortable: true,
      sortValue: (row) => row.admin_email,
      render: (row) => <span className="font-medium text-tertiary">{row.admin_email}</span>,
    },
    {
      id: 'target_resource',
      header: 'Tài nguyên',
      render: (row) => (
        <span className="text-[11px] text-secondary">{row.target_resource || '—'}</span>
      ),
    },
    {
      id: 'details',
      header: 'Chi tiết',
      render: (row) => (
        <code className="block max-w-[260px] truncate font-mono text-[10px] text-on-surface-variant">
          {JSON.stringify(row.details ?? {})}
        </code>
      ),
    },
    {
      id: 'created_at',
      header: 'Thời gian',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.created_at,
      render: (row) => (
        <span className="tabular-nums text-[11px] text-on-surface-variant">
          {new Date(row.created_at).toLocaleString('vi-VN')}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4" data-testid="admin-audit-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Nhật ký thao tác Admin ({total})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm email admin / tài nguyên..."
              aria-label="Tìm nhật ký Audit"
              className="min-h-[34px] rounded-full border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo hành động"
            className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
          >
            {ACTION_FILTERS.map((act) => (
              <option key={act || 'all'} value={act}>
                {act || 'Tất cả hành động'}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={aiReviewing}
            onClick={() => void handleRunAiAudit()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-primary/35 bg-primary/15 px-3 text-xs font-medium text-primary hover:bg-primary/25 disabled:opacity-50"
          >
            <Sparkles className={`h-3.5 w-3.5 ${aiReviewing ? 'animate-pulse' : ''}`} />
            <span>{aiReviewing ? 'Đang rà soát...' : 'Rà soát Bảo mật AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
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

      {aiReview && (
        <div className="glass-card space-y-2.5 rounded-card border border-primary/30 bg-primary/5 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <ShieldAlert className="h-4 w-4" />
              <span>AI Security Audit Reviewer ({aiReview.model})</span>
            </span>
          </div>
          <p className="text-tertiary">{aiReview.summary}</p>
          {aiReview.highRiskAlerts.length > 0 && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
              <p className="font-semibold text-amber-200">Cảnh báo rủi ro cao</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-amber-100">
                {aiReview.highRiskAlerts.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}
          {aiReview.recommendations.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-on-surface-variant">
              {aiReview.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <AdminDataTable
        rows={filteredLogs}
        columns={columns}
        getRowId={(row) => row.id}
        loading={loading && logs.length === 0}
        emptyTitle="Chưa có nhật ký thao tác nào"
        emptyDescription="Các thao tác cập nhật không gian, reset PIN, xóa nội dung hoặc chạy Cron sẽ được ghi tại đây."
        onRowClick={(row) => setSelectedLog(row)}
        page={page}
        pageSize={limit}
        total={total}
        onPageChange={setPage}
      />

      {/* Slide-over JSON Inspector */}
      <AdminSlideOverDrawer
        open={Boolean(selectedLog)}
        title={selectedLog ? `Audit Log · ${selectedLog.action}` : ''}
        subtitle={
          selectedLog
            ? `${selectedLog.admin_email} · ${new Date(selectedLog.created_at).toLocaleString('vi-VN')}`
            : undefined
        }
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Action</span>
                <span className="font-semibold text-primary">{selectedLog.action}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Admin Email</span>
                <span className="text-tertiary">{selectedLog.admin_email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Target Resource</span>
                <span className="text-secondary">{selectedLog.target_resource || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">Target Space ID</span>
                <span className="font-mono text-tertiary">{selectedLog.target_space_id || '—'}</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-4">
              <p className="mb-2 font-semibold text-tertiary">Chi tiết JSON (details)</p>
              <pre className="max-h-[50vh] overflow-auto rounded-lg bg-black/40 p-3 font-mono text-[11px] text-on-surface-variant">
                {JSON.stringify(selectedLog.details ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </AdminSlideOverDrawer>
    </div>
  );
}
