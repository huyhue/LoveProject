import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, KeyRound, Mail, RefreshCw, Save, Search, Send, Users, Wallet } from 'lucide-react';
import { formatDisplayDate } from '../../services/dateCalculator';
import { AdminColumn, AdminDataTable } from '../components/AdminDataTable';
import { AdminSlideOverDrawer } from '../components/AdminSlideOverDrawer';
import { useAdminToast } from '../components/AdminToastProvider';
import { JsonDiffEditor } from '../components/JsonDiffEditor';
import {
  AdminSpaceDetail,
  AdminSpaceSummary,
  createAdminApiClient,
} from '../services/adminApiClient';

export interface SpacesManagerPageProps {
  readonly accessToken: string;
  readonly isSuperAdmin: boolean;
}

export function SpacesManagerPage({ accessToken, isSuperAdmin }: SpacesManagerPageProps) {
  const [spaces, setSpaces] = useState<AdminSpaceSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [detail, setDetail] = useState<AdminSpaceDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinFilter, setPinFilter] = useState<'all' | 'default' | 'custom'>('all');

  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingJson, setSavingJson] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const { showToast } = useAdminToast();

  const [partnerA, setPartnerA] = useState('');
  const [partnerB, setPartnerB] = useState('');
  const [startDate, setStartDate] = useState('');
  const [newPin, setNewPin] = useState('');
  const [jsonTab, setJsonTab] = useState<'theme_config' | 'music_config'>('theme_config');

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.listSpaces();
      setSpaces(res.spaces);
      if (res.spaces.length > 0 && !selectedId) {
        setSelectedId(res.spaces[0].id);
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không tải được danh sách không gian.',
      });
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedId]);

  const loadDetail = useCallback(
    async (id: string) => {
      if (!id) return;
      try {
        const api = createAdminApiClient(accessToken);
        const res = await api.getSpaceDetail(id);
        setDetail(res.space);
        setPartnerA(res.space.partner_a_name);
        setPartnerB(res.space.partner_b_name);
        setStartDate(res.space.start_date);
      } catch (err) {
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Không tải được chi tiết không gian.',
        });
      }
    },
    [accessToken],
  );

  useEffect(() => {
    void loadSpaces();
  }, [loadSpaces]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [loadDetail, selectedId]);

  const filteredSpaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return spaces.filter((sp) => {
      if (pinFilter === 'default' && !sp.is_default_passcode) return false;
      if (pinFilter === 'custom' && sp.is_default_passcode) return false;
      if (!q) return true;
      return (
        sp.partner_a_name.toLowerCase().includes(q) ||
        sp.partner_b_name.toLowerCase().includes(q) ||
        sp.slug.toLowerCase().includes(q)
      );
    });
  }, [spaces, searchQuery, pinFilter]);

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !isSuperAdmin) return;
    setSavingMeta(true);
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      await api.updateSpace(detail.id, {
        partner_a_name: partnerA,
        partner_b_name: partnerB,
        start_date: startDate,
      });
      setNotice({ type: 'success', text: 'Đã cập nhật thông tin không gian!' });
      showToast({ type: 'success', title: 'Đã lưu thông tin cặp đôi', description: detail.slug });
      await Promise.all([loadSpaces(), loadDetail(detail.id)]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lưu thông tin thất bại.';
      setNotice({ type: 'error', text: msg });
      showToast({ type: 'error', title: 'Lưu thất bại', description: msg });
    } finally {
      setSavingMeta(false);
    }
  };

  const handleResetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !isSuperAdmin) return;
    setResettingPin(true);
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      await api.resetSpacePasscode(detail.id, newPin.trim(), newPin.trim() === '0122');
      setNewPin('');
      setNotice({ type: 'success', text: 'Đã đặt lại mã PIN thành công và ghi Audit Log!' });
      showToast({ type: 'success', title: 'Đã đặt lại mã PIN', description: detail.slug });
      await Promise.all([loadSpaces(), loadDetail(detail.id)]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đặt lại PIN thất bại.';
      setNotice({ type: 'error', text: msg });
      showToast({ type: 'error', title: 'Reset PIN thất bại', description: msg });
    } finally {
      setResettingPin(false);
    }
  };

  const columns: ReadonlyArray<AdminColumn<AdminSpaceSummary>> = [
    {
      id: 'couple',
      header: 'Cặp đôi',
      sortable: true,
      sortValue: (sp) => `${sp.partner_a_name} ${sp.partner_b_name}`,
      render: (sp) => (
        <div>
          <p className="font-semibold text-tertiary">
            {sp.partner_a_name} &amp; {sp.partner_b_name}
          </p>
          <p className="text-[11px] text-secondary">{sp.slug}</p>
        </div>
      ),
    },
    {
      id: 'start_date',
      header: 'Ngày bắt đầu',
      sortable: true,
      sortValue: (sp) => sp.start_date,
      render: (sp) => (
        <span className="tabular-nums text-on-surface-variant">
          {formatDisplayDate(sp.start_date)}
        </span>
      ),
    },
    {
      id: 'pin_status',
      header: 'Bảo mật PIN',
      render: (sp) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
            sp.is_default_passcode
              ? 'bg-amber-400/20 text-amber-200'
              : 'bg-emerald-400/20 text-emerald-200'
          }`}
        >
          {sp.is_default_passcode ? 'PIN mặc định (0122)' : 'Đã đổi riêng'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Hồ sơ 360°',
      align: 'right',
      render: (sp) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(sp.id);
            setDrawerOpen(true);
          }}
          className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-tertiary hover:border-primary/40 hover:bg-primary/15"
        >
          <Eye className="h-3 w-3 text-primary" />
          <span>Chi tiết 360°</span>
        </button>
      ),
    },
  ];

  const themeCfg = (detail?.theme_config ?? {}) as {
    expenses?: unknown[];
    emailSettings?: { enabled?: boolean; partnerAEmail?: string; partnerBEmail?: string };
    telegramSettings?: { enabled?: boolean; chatIds?: string[] };
  };
  const expensesCount = Array.isArray(themeCfg.expenses) ? themeCfg.expenses.length : 0;
  const emailConfigured = Boolean(
    themeCfg.emailSettings?.partnerAEmail || themeCfg.emailSettings?.partnerBEmail,
  );
  const telegramConfigured = Boolean(themeCfg.telegramSettings?.chatIds?.length);

  return (
    <div className="space-y-5" data-testid="admin-spaces-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Quản lý Không gian cặp đôi ({spaces.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void loadSpaces()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary hover:bg-white/20"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* CRM Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên cặp đôi hoặc slug..."
            aria-label="Tìm không gian cặp đôi"
            className="min-h-[36px] w-full rounded-full border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
          />
        </div>

        <select
          value={pinFilter}
          onChange={(e) => setPinFilter(e.target.value as 'all' | 'default' | 'custom')}
          aria-label="Lọc trạng thái PIN"
          className="min-h-[36px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
        >
          <option value="all">Tất cả trạng thái PIN</option>
          <option value="default">Đang dùng PIN mặc định (0122)</option>
          <option value="custom">Đã đổi PIN riêng</option>
        </select>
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

      <AdminDataTable
        rows={filteredSpaces}
        columns={columns}
        getRowId={(sp) => sp.id}
        loading={loading && spaces.length === 0}
        emptyTitle="Không tìm thấy không gian cặp đôi"
        emptyDescription="Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái PIN."
        onRowClick={(sp) => {
          setSelectedId(sp.id);
          setDrawerOpen(true);
        }}
      />

      {detail && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Metadata Form */}
          <form onSubmit={handleSaveMeta} className="glass-card space-y-3 rounded-card p-5">
            <h4 className="text-sm font-semibold text-tertiary">
              Thông tin cặp đôi · {detail.slug}
            </h4>
            <p className="text-[11px] text-on-surface-variant">
              Ngày bắt đầu hiện tại: {formatDisplayDate(detail.start_date)} · PIN mặc định:{' '}
              {detail.is_default_passcode ? 'Có (0122)' : 'Đã đổi riêng'}
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-on-surface-variant">Tên người 1</span>
                <input
                  type="text"
                  value={partnerA}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setPartnerA(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-on-surface-variant">Tên người 2</span>
                <input
                  type="text"
                  value={partnerB}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setPartnerB(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-on-surface-variant">Ngày kỷ niệm bắt đầu</span>
              <input
                type="date"
                value={startDate}
                disabled={!isSuperAdmin}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={!isSuperAdmin || savingMeta}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingMeta ? 'Đang lưu...' : 'Lưu thông tin'}</span>
            </button>
          </form>

          {/* Reset Passcode Form */}
          <form onSubmit={handleResetPasscode} className="glass-card space-y-3 rounded-card p-5">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-tertiary">
              <KeyRound className="h-4 w-4 text-primary" />
              <span>Đặt lại mã PIN mở khóa</span>
            </h4>
            <p className="text-xs text-on-surface-variant">
              Cập nhật trực tiếp <code>space_secrets.passcode_hash</code> (chỉ Super Admin).
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              disabled={!isSuperAdmin}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Nhập PIN mới (4–6 chữ số, vd: 0122)"
              aria-label="Mã PIN mới"
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={!isSuperAdmin || resettingPin || newPin.length < 4}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{resettingPin ? 'Đang đặt lại...' : 'Reset mã PIN'}</span>
            </button>
          </form>
        </div>
      )}

      {detail && (
        <div className="space-y-3">
          <div className="flex gap-2">
            {(['theme_config', 'music_config'] as const).map((tabId) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setJsonTab(tabId)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  jsonTab === tabId
                    ? 'bg-secondary/25 text-secondary ring-1 ring-secondary/40'
                    : 'border border-white/10 bg-white/5 text-on-surface-variant'
                }`}
              >
                {tabId}
              </button>
            ))}
          </div>

          <JsonDiffEditor
            label={jsonTab}
            initialValue={jsonTab === 'theme_config' ? detail.theme_config : detail.music_config}
            readOnly={!isSuperAdmin}
            saving={savingJson}
            onSave={async (nextJson) => {
              setSavingJson(true);
              setNotice(null);
              try {
                const api = createAdminApiClient(accessToken);
                await api.updateSpace(detail.id, { [jsonTab]: nextJson });
                setNotice({ type: 'success', text: `Đã cập nhật ${jsonTab} thành công!` });
                showToast({ type: 'success', title: `Đã lưu ${jsonTab}` });
                await loadDetail(detail.id);
              } catch (err) {
                const msg = err instanceof Error ? err.message : `Lỗi cập nhật ${jsonTab}.`;
                setNotice({ type: 'error', text: msg });
                showToast({ type: 'error', title: `Lỗi ${jsonTab}`, description: msg });
              } finally {
                setSavingJson(false);
              }
            }}
          />
        </div>
      )}

      {/* Customer 360° Slide-over Drawer */}
      <AdminSlideOverDrawer
        open={drawerOpen && Boolean(detail)}
        title={detail ? `Hồ sơ 360° · ${detail.partner_a_name} & ${detail.partner_b_name}` : ''}
        subtitle={detail ? `Slug: ${detail.slug} · ID: ${detail.id}` : undefined}
        onClose={() => setDrawerOpen(false)}
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <Wallet className="h-3.5 w-3.5 text-primary" />
                  <span>Khoản chi tiêu</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-tertiary">{expensesCount}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  <span>Email tự động</span>
                </div>
                <p className="mt-1.5 font-semibold text-tertiary">
                  {emailConfigured ? 'Đã cấu hình' : 'Chưa bật'}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <Send className="h-3.5 w-3.5 text-primary" />
                  <span>Telegram Bot</span>
                </div>
                <p className="mt-1.5 font-semibold text-tertiary">
                  {telegramConfigured ? 'Đã liên kết' : 'Chưa liên kết'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-2">
              <p className="font-semibold text-tertiary">Snapshot cấu hình hiện tại</p>
              <pre className="max-h-[45vh] overflow-auto rounded-lg bg-black/40 p-3 font-mono text-[11px] text-on-surface-variant">
                {JSON.stringify(
                  {
                    slug: detail.slug,
                    start_date: detail.start_date,
                    is_default_passcode: detail.is_default_passcode,
                    updated_at: detail.updated_at,
                    theme_config: detail.theme_config,
                    music_config: detail.music_config,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </div>
        )}
      </AdminSlideOverDrawer>
    </div>
  );
}
