import { useCallback, useEffect, useState } from 'react';
import { FolderHeart, RefreshCw, Trash2 } from 'lucide-react';
import { formatStorageSize } from '../../services/albumMediaService';
import { AdminContentResource, createAdminApiClient } from '../services/adminApiClient';

export interface ContentModerationPageProps {
  readonly accessToken: string;
  readonly isSuperAdmin: boolean;
}

const RESOURCE_TABS: ReadonlyArray<{ id: AdminContentResource; label: string }> = [
  { id: 'memories', label: 'Kỷ niệm' },
  { id: 'memory_pins', label: 'Ghim bản đồ' },
  { id: 'album_media', label: 'Album Media' },
  { id: 'love_chat_messages', label: 'Tin nhắn Chat' },
  { id: 'love_reminders', label: 'Nhắc nhở' },
  { id: 'love_wheel_options', label: 'Vòng quay' },
  { id: 'love_jar_slips', label: 'Love Jar' },
];

export function ContentModerationPage({
  accessToken,
  isSuperAdmin,
}: ContentModerationPageProps) {
  const [resource, setResource] = useState<AdminContentResource>('memories');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const limit = 20;

  const loadItems = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.listContent(resource, { page, limit });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không tải được danh sách nội dung.',
      });
    } finally {
      setLoading(false);
    }
  }, [accessToken, page, resource]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleDelete = async (id: string) => {
    if (!isSuperAdmin) return;
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      await api.deleteContentItem(resource, id);
      setNotice({ type: 'success', text: `Đã xóa mục ${id}` });
      await loadItems();
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Xóa mục thất bại.',
      });
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-4" data-testid="admin-content-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderHeart className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Quản lý Nội dung &amp; Media ({total})
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void loadItems()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary hover:bg-white/20"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {RESOURCE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setResource(tab.id);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              resource === tab.id
                ? 'bg-primary text-on-primary'
                : 'border border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-2.5 text-xs ${
            notice.type === 'success'
              ? 'border-mint-soft/35 bg-mint-soft/10 text-mint-soft'
              : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {items.length === 0 ? (
        <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
          {loading ? 'Đang tải dữ liệu...' : 'Chưa có bản ghi nào trong mục này.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const id = String(item.id ?? '');
            const title = String(
              item.title ??
                item.label ??
                item.content ??
                item.caption ??
                item.album_name ??
                id,
            );
            const sub = String(
              item.place_name ??
                item.sender ??
                item.author ??
                item.category ??
                item.media_type ??
                item.created_at ??
                '',
            );
            const sizeBytes = Number(item.size_bytes ?? 0);

            return (
              <div
                key={id}
                className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-card p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate font-semibold text-tertiary">{title}</p>
                  <p className="truncate text-[11px] text-on-surface-variant">
                    ID: {id} · {sub}
                    {sizeBytes > 0 ? ` · ${formatStorageSize(sizeBytes)}` : ''}
                  </p>
                </div>

                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(id)}
                    aria-label={`Xóa ${id}`}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-3 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            );
          })}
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
