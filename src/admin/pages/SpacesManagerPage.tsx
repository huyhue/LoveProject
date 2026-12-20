import { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Save, Users } from 'lucide-react';
import { formatDisplayDate } from '../../services/dateCalculator';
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
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingJson, setSavingJson] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
      await Promise.all([loadSpaces(), loadDetail(detail.id)]);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lưu thông tin thất bại.',
      });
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
      await loadDetail(detail.id);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Đặt lại PIN thất bại.',
      });
    } finally {
      setResettingPin(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-spaces-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Quản lý Không gian cặp đôi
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

      {spaces.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {spaces.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => setSelectedId(sp.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedId === sp.id
                  ? 'bg-primary text-on-primary'
                  : 'border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {sp.partner_a_name} &amp; {sp.partner_b_name} ({sp.slug})
            </button>
          ))}
        </div>
      )}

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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary disabled:opacity-50"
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
                await loadDetail(detail.id);
              } catch (err) {
                setNotice({
                  type: 'error',
                  text: err instanceof Error ? err.message : `Lỗi cập nhật ${jsonTab}.`,
                });
              } finally {
                setSavingJson(false);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
