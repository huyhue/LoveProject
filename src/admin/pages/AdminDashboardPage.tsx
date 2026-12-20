import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlarmClock,
  Bell,
  CheckCircle2,
  Cloud,
  Database,
  Heart,
  Image,
  MessageCircleHeart,
  RefreshCw,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatStorageSize } from '../../services/albumMediaService';
import { formatVnd } from '../../services/expenseService';
import {
  AdminHealthResponse,
  AdminOverviewStats,
  createAdminApiClient,
} from '../services/adminApiClient';

export interface AdminDashboardPageProps {
  readonly accessToken: string;
}

export function AdminDashboardPage({ accessToken }: AdminDashboardPageProps) {
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [health, setHealth] = useState<AdminHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const api = createAdminApiClient(accessToken);
      const [ovRes, healthRes] = await Promise.all([api.getOverview(), api.getHealth()]);
      setOverview(ovRes.overview);
      setHealth(healthRes.health);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kpiCards = overview
    ? [
        { label: 'Không gian cặp đôi', value: overview.spacesCount, icon: Users },
        { label: 'Kỷ niệm yêu', value: overview.memoriesCount, icon: Heart },
        { label: 'Album Ảnh/Video', value: overview.albumMediaCount, icon: Image },
        { label: 'Tin nhắn Chat', value: overview.chatMessagesCount, icon: MessageCircleHeart },
        { label: 'Thiết bị Web Push', value: overview.pushSubscriptionsCount, icon: Bell },
        { label: 'Nhắc nhở đã đặt', value: overview.remindersCount, icon: AlarmClock },
        {
          label: `Tổng chi (${overview.totalExpensesCount} khoản)`,
          value: formatVnd(overview.totalExpensesAmount),
          icon: Wallet,
        },
      ]
    : [];

  return (
    <div className="space-y-6" data-testid="admin-dashboard-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Tổng quan hệ thống
          </h3>
          <p className="text-xs text-on-surface-variant">
            Số liệu thực tế từ Supabase Postgres &amp; trạng thái các dịch vụ kết nối
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadData()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-tertiary transition hover:bg-white/20 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="glass-card rounded-card p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span className="truncate">{card.label}</span>
                  <Icon className="h-4 w-4 shrink-0 text-primary" />
                </div>
                <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">{card.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {health && (
        <div className="glass-card space-y-4 rounded-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
            <Activity className="h-4 w-4 text-primary" />
            <span>Service Health Monitor</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <HealthBadgeRow
              icon={<Database className="h-4 w-4" />}
              label="Supabase Postgres"
              ok={health.postgresOk}
              detail={health.postgresOk ? 'Kết nối ổn định' : health.postgresError || 'Lỗi kết nối'}
            />
            <HealthBadgeRow
              icon={<Cloud className="h-4 w-4" />}
              label="Cloudinary Media"
              ok={health.cloudinary.configured && !health.cloudinary.error}
              detail={
                health.cloudinary.configured
                  ? `${formatStorageSize(health.cloudinary.usedBytes)} / ${formatStorageSize(health.cloudinary.limitBytes)} (${health.cloudinary.resourceCount} files)`
                  : 'Chưa cấu hình ở Admin API .env'
              }
            />
            <HealthBadgeRow
              icon={<Bell className="h-4 w-4" />}
              label="Web Push (VAPID) & Cron"
              ok={
                health.secretsConfigured.vapidConfiguredInSpaces &&
                health.secretsConfigured.cronConfiguredInSpaces
              }
              detail={`VAPID: ${health.secretsConfigured.vapidConfiguredInSpaces ? 'OK' : 'Thiếu'} · Cron: ${health.secretsConfigured.cronConfiguredInSpaces ? 'OK' : 'Thiếu'}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function HealthBadgeRow({
  icon,
  label,
  ok,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  ok: boolean;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-tertiary">
          <span className="text-primary">{icon}</span>
          <span>{label}</span>
        </span>
        {ok ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-mint-soft" />
        ) : (
          <XCircle className="h-4 w-4 shrink-0 text-amber-300" />
        )}
      </div>
      <p className="mt-1.5 truncate text-[11px] text-on-surface-variant">{detail}</p>
    </div>
  );
}
