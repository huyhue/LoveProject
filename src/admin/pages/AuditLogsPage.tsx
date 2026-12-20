import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ScrollText } from 'lucide-react';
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
  'TEST_NOTIFICATION',
  'TRIGGER_CRON',
];

export function AuditLogsPage({ accessToken }: AuditLogsPageProps) {
  const [logs, setLogs] = useState<AdminAuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const totalPages = Math.max(1, Math.ceil(total / limit));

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

      {logs.length === 0 ? (
        <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
          {loading ? 'Đang tải nhật ký...' : 'Chưa có nhật ký thao tác nào.'}
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div key={log.id} className="glass-card rounded-card p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                    {log.action}
                  </span>
                  <span className="font-medium text-tertiary">{log.admin_email}</span>
                  {log.target_resource && (
                    <span className="text-[11px] text-secondary">{log.target_resource}</span>
                  )}
                </div>
                <span className="tabular-nums text-[11px] text-on-surface-variant">
                  {new Date(log.created_at).toLocaleString('vi-VN')}
                </span>
              </div>
              {Object.keys(log.details ?? {}).length > 0 && (
                <pre className="mt-2 overflow-x-auto rounded-xl bg-black/40 p-2 font-mono text-[10px] text-on-surface-variant">
                  {JSON.stringify(log.details, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-on-surface-variant">
        <span>
          Trang {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 disabled:opacity-40"
          >
            Trang trước
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 disabled:opacity-40"
          >
            Trang sau
          </button>
        </div>
      </div>
    </div>
  );
}
