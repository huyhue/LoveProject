import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, FolderHeart, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import { formatStorageSize } from '../../services/albumMediaService';
import { AdminConfirmDialog } from '../components/AdminConfirmDialog';
import { AdminColumn, AdminDataTable } from '../components/AdminDataTable';
import { AdminSlideOverDrawer } from '../components/AdminSlideOverDrawer';
import { useAdminToast } from '../components/AdminToastProvider';
import {
  AdminContentResource,
  AdminSpaceSummary,
  createAdminApiClient,
} from '../services/adminApiClient';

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
  const [spaces, setSpaces] = useState<AdminSpaceSummary[]>([]);
  const [spaceIdFilter, setSpaceIdFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewItem, setPreviewItem] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [aiModerating, setAiModerating] = useState(false);
  const [aiModeration, setAiModeration] = useState<{
    summary: string;
    flaggedIds: string[];
    results: Array<{ id: string; status: 'safe' | 'review' | 'sensitive'; reason: string }>;
    model: string;
  } | null>(null);
  const { showToast } = useAdminToast();

  const limit = 20;

  useEffect(() => {
    let active = true;
    void createAdminApiClient(accessToken)
      .listSpaces()
      .then((res) => {
        if (active) setSpaces(res.spaces);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.listContent(resource, {
        page,
        limit,
        spaceId: spaceIdFilter || undefined,
      });
      setItems(res.items);
      setTotal(res.total);
      setSelectedIds(new Set());
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không tải được danh sách nội dung.',
      });
    } finally {
      setLoading(false);
    }
  }, [accessToken, page, resource, spaceIdFilter]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  }, [items, searchQuery]);

  const handleDelete = async (id: string) => {
    if (!isSuperAdmin) return;
    setNotice(null);
    setDeleting(true);
    try {
      const api = createAdminApiClient(accessToken);
      await api.deleteContentItem(resource, id);
      setNotice({ type: 'success', text: `Đã xóa mục ${id}` });
      showToast({ type: 'success', title: 'Đã xóa bản ghi', description: `${resource} · ${id}` });
      setPendingDeleteId(null);
      if (String(previewItem?.id ?? '') === id) setPreviewItem(null);
      await loadItems();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Xóa mục thất bại.';
      setNotice({ type: 'error', text: message });
      showToast({ type: 'error', title: 'Xóa thất bại', description: message });
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!isSuperAdmin || selectedIds.size === 0) return;
    setNotice(null);
    setDeleting(true);
    try {
      const api = createAdminApiClient(accessToken);
      const ids = Array.from(selectedIds);
      const res = await api.bulkDeleteContentItems(resource, ids);
      setNotice({ type: 'success', text: `Đã xóa ${res.deletedCount} mục khỏi ${resource}` });
      showToast({
        type: 'success',
        title: `Đã xóa hàng loạt ${res.deletedCount} mục`,
        description: resource,
      });
      setPendingBulkDelete(false);
      setSelectedIds(new Set());
      await loadItems();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Xóa hàng loạt thất bại.';
      setNotice({ type: 'error', text: message });
      showToast({ type: 'error', title: 'Xóa hàng loạt thất bại', description: message });
    } finally {
      setDeleting(false);
    }
  };

  const handleRunAiModerate = async () => {
    if (aiModerating || filteredItems.length === 0) return;
    setAiModerating(true);
    try {
      const payload = filteredItems.slice(0, 15).map((item) => ({
        id: String(item.id ?? ''),
        text: String(
          item.title || item.content || item.label || item.caption || item.storage_path || item.id || '',
        ),
      }));
      const api = createAdminApiClient(accessToken);
      const res = await api.moderateContentWithAi(resource, payload);
      setAiModeration({ ...res.moderation, model: res.model });
      showToast({
        type: 'success',
        title: 'Gemini đã kiểm duyệt xong',
        description: `Phát hiện ${res.moderation.flaggedIds.length} mục cần lưu ý`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Kiểm duyệt AI thất bại',
        description: err instanceof Error ? err.message : 'Lỗi gọi Gemini AI.',
      });
    } finally {
      setAiModerating(false);
    }
  };

  const columns: ReadonlyArray<AdminColumn<Record<string, unknown>>> = [
    {
      id: 'title',
      header: 'Nội dung',
      render: (item) => {
        const id = String(item.id ?? '');
        const title = String(
          item.title || item.content || item.label || item.caption || item.storage_path || id,
        );
        const sizeBytes = Number(item.file_size_bytes ?? 0);
        return (
          <div className="max-w-md">
            <p className="truncate font-medium text-tertiary">{title}</p>
            <p className="truncate text-[11px] text-on-surface-variant">
              ID: {id}
              {sizeBytes > 0 ? ` · ${formatStorageSize(sizeBytes)}` : ''}
            </p>
          </div>
        );
      },
    },
    {
      id: 'created_at',
      header: 'Thời gian',
      sortable: true,
      sortValue: (item) => String(item.created_at ?? ''),
      render: (item) => (
        <span className="tabular-nums text-[11px] text-on-surface-variant">
          {item.created_at ? new Date(String(item.created_at)).toLocaleString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (item) => {
        const id = String(item.id ?? '');
        return (
          <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewItem(item)}
              aria-label={`Xem ${id}`}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 text-[11px] text-tertiary hover:bg-white/15"
            >
              <Eye className="h-3 w-3 text-primary" />
              <span>Xem</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setPendingDeleteId(id)}
                aria-label={`Xóa ${id}`}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                <span>Xóa</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const previewMediaUrl = String(previewItem?.media_url ?? previewItem?.image_url ?? '');
  const previewMediaType = String(previewItem?.media_type ?? '');

  return (
    <div className="space-y-4" data-testid="admin-content-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderHeart className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Quản lý Nội dung &amp; Media ({total})
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={aiModerating || filteredItems.length === 0}
            onClick={() => void handleRunAiModerate()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary/15 px-3 text-xs font-medium text-primary hover:bg-primary/25 disabled:opacity-50"
          >
            <Sparkles className={`h-3.5 w-3.5 ${aiModerating ? 'animate-pulse' : ''}`} />
            <span>{aiModerating ? 'Đang quét AI...' : 'Kiểm duyệt AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadItems()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary hover:bg-white/20"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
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

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm trong danh sách hiện tại..."
            aria-label="Tìm nội dung"
            className="min-h-[36px] w-full rounded-full border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
          />
        </div>

        <select
          value={spaceIdFilter}
          onChange={(e) => {
            setSpaceIdFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo không gian"
          className="min-h-[36px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
        >
          <option value="">Tất cả không gian</option>
          {spaces.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.partner_a_name} &amp; {sp.partner_b_name}
            </option>
          ))}
        </select>
      </div>

      {aiModeration && (
        <div className="glass-card space-y-2.5 rounded-card border border-primary/30 bg-primary/5 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Sparkles className="h-4 w-4" />
              <span>AI Content Moderation ({aiModeration.model})</span>
            </span>
            <span className="text-[11px] text-on-surface-variant">
              Cảnh báo: {aiModeration.flaggedIds.length} mục
            </span>
          </div>
          <p className="text-tertiary">{aiModeration.summary}</p>
          {aiModeration.results.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {aiModeration.results.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-1.5 text-[11px]"
                >
                  <span className="truncate text-on-surface-variant">
                    {r.id.slice(0, 8)}… · {r.reason}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      r.status === 'safe'
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : r.status === 'review'
                          ? 'bg-amber-400/20 text-amber-200'
                          : 'bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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

      <AdminDataTable
        rows={filteredItems}
        columns={columns}
        getRowId={(item) => String(item.id ?? '')}
        loading={loading && items.length === 0}
        selectable={isSuperAdmin}
        selectedIds={selectedIds}
        onChangeSelectedIds={setSelectedIds}
        renderBulkActions={(selectedCount, clearSelection) => (
          <>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-tertiary"
            >
              Bỏ chọn
            </button>
            <button
              type="button"
              onClick={() => setPendingBulkDelete(true)}
              className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa {selectedCount} mục</span>
            </button>
          </>
        )}
        emptyTitle="Chưa có bản ghi nào trong mục này"
        emptyDescription="Thử đổi bộ lọc không gian hoặc chọn loại nội dung khác."
        onRowClick={(item) => setPreviewItem(item)}
        page={page}
        pageSize={limit}
        total={total}
        onPageChange={setPage}
      />

      {/* Slide-over Media & JSON Preview */}
      <AdminSlideOverDrawer
        open={Boolean(previewItem)}
        title={`Chi tiết ${resource}`}
        subtitle={previewItem ? `ID: ${String(previewItem.id ?? '')}` : undefined}
        onClose={() => setPreviewItem(null)}
      >
        {previewItem && (
          <div className="space-y-4 text-xs">
            {previewMediaUrl && (
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40 p-2">
                {previewMediaType === 'video' ? (
                  <video src={previewMediaUrl} controls className="max-h-72 w-full rounded-xl" />
                ) : (
                  <img
                    src={previewMediaUrl}
                    alt="Preview"
                    className="max-h-72 w-full rounded-xl object-contain"
                  />
                )}
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-black/30 p-4">
              <p className="mb-2 font-semibold text-tertiary">Metadata bản ghi</p>
              <pre className="max-h-[50vh] overflow-auto rounded-lg bg-black/40 p-3 font-mono text-[11px] text-on-surface-variant">
                {JSON.stringify(previewItem, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </AdminSlideOverDrawer>

      <AdminConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Xác nhận xóa bản ghi?"
        description={`Bạn sắp xóa mục ${pendingDeleteId ?? ''} khỏi ${resource}. Hành động này sẽ được ghi vào Audit Logs và không thể hoàn tác.`}
        confirmLabel="Xóa vĩnh viễn"
        loading={deleting}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDeleteId) void handleDelete(pendingDeleteId);
        }}
      />

      <AdminConfirmDialog
        open={pendingBulkDelete}
        title={`Xác nhận xóa ${selectedIds.size} mục?`}
        description={`Bạn sắp xóa hàng loạt ${selectedIds.size} bản ghi khỏi ${resource}. Nếu là album_media, tệp trên Cloudinary cũng sẽ bị xóa đồng bộ.`}
        confirmLabel="Xóa hàng loạt"
        loading={deleting}
        onCancel={() => setPendingBulkDelete(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}
