import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlarmClock,
  ArrowUpRight,
  BarChart3,
  Bell,
  CheckCircle2,
  Cloud,
  Database,
  Heart,
  Image,
  MessageCircleHeart,
  PieChart,
  RefreshCw,
  ScrollText,
  Users,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatStorageSize } from '../../services/albumMediaService';
import { formatVnd } from '../../services/expenseService';
import {
  AdminActivityBarChart,
  AdminCategoryDonut,
  AdminSparkline,
} from '../components/AdminCharts';
import { AdminSectionId } from '../components/AdminLayout';
import { AdminKpiSkeletonGrid } from '../components/AdminSkeleton';
import {
  AdminAnalyticsResponse,
  AdminHealthResponse,
  AdminOverviewStats,
  createAdminApiClient,
} from '../services/adminApiClient';

export interface AdminDashboardPageProps {
  readonly accessToken: string;
  readonly onNavigate?: (section: AdminSectionId) => void;
}

export function AdminDashboardPage({ accessToken, onNavigate }: AdminDashboardPageProps) {
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [health, setHealth] = useState<AdminHealthResponse | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const api = createAdminApiClient(accessToken);
      const [ovRes, healthRes, analyticsRes] = await Promise.all([
        api.getOverview(),
        api.getHealth(),
        api.getAnalytics().catch(() => null),
      ]);
      setOverview(ovRes.overview);
      setHealth(healthRes.health);
      if (analyticsRes?.analytics) {
        setAnalytics(analyticsRes.analytics);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const msgSpark = analytics?.monthlySeries.map((m) => m.messages) ?? [];
  const memSpark = analytics?.monthlySeries.map((m) => m.memories) ?? [];
  const mediaSpark = analytics?.monthlySeries.map((m) => m.mediaCount) ?? [];
  const expSpark = analytics?.monthlySeries.map((m) => m.expensesAmount) ?? [];

  const kpiCards = overview
    ? [
        { label: 'Không gian cặp đôi', value: overview.spacesCount, icon: Users },
        { label: 'Kỷ niệm yêu', value: overview.memoriesCount, icon: Heart, spark: memSpark },
        {
          label: 'Album Ảnh/Video',
          value: overview.albumMediaCount,
          icon: Image,
          spark: mediaSpark,
        },
        {
          label: 'Tin nhắn Chat',
          value: overview.chatMessagesCount,
          icon: MessageCircleHeart,
          spark: msgSpark,
        },
        { label: 'Thiết bị Web Push', value: overview.pushSubscriptionsCount, icon: Bell },
        { label: 'Nhắc nhở đã đặt', value: overview.remindersCount, icon: AlarmClock },
        {
          label: `Tổng chi (${overview.totalExpensesCount} khoản)`,
          value: formatVnd(overview.totalExpensesAmount),
          icon: Wallet,
          spark: expSpark,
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

      {loading && !overview && <AdminKpiSkeletonGrid count={8} />}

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
                <div className="mt-2 flex items-end justify-between gap-2">
                  <p className="tabular-nums text-xl font-bold text-tertiary">{card.value}</p>
                  {card.spark && card.spark.length >= 2 && (
                    <AdminSparkline values={card.spark} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Analytics Charts */}
      {analytics && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-card space-y-3 rounded-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <BarChart3 className="h-4 w-4 text-primary" />
              <span>Hoạt động &amp; Chi tiêu 6 tháng</span>
            </div>
            <AdminActivityBarChart series={analytics.monthlySeries} />
          </div>

          <div className="glass-card space-y-3 rounded-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <PieChart className="h-4 w-4 text-primary" />
              <span>Phân bổ danh mục chi tiêu</span>
            </div>
            <AdminCategoryDonut categories={analytics.expenseCategories} />
          </div>
        </div>
      )}

      {/* Quick Actions & Recent Activity Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="glass-card space-y-3 rounded-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
            <Zap className="h-4 w-4 text-primary" />
            <span>Tác vụ nhanh CRM</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {(
              [
                { id: 'spaces', label: 'Quản lý Không gian & Reset PIN' },
                { id: 'expenses', label: 'Xem & Xuất CSV Chi tiêu' },
                { id: 'notifications', label: 'Kiểm tra Kênh & Chạy Cron' },
                { id: 'audit', label: 'Tra cứu Nhật ký Audit' },
              ] as const
            ).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate?.(act.id)}
                className="flex min-h-[38px] items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 text-left text-xs font-medium text-tertiary transition hover:border-primary/40 hover:bg-primary/10"
              >
                <span>{act.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-primary" />
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card space-y-3 rounded-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <ScrollText className="h-4 w-4 text-primary" />
              <span>Hoạt động Admin gần nhất</span>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('audit')}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Xem tất cả
              </button>
            )}
          </div>

          {!analytics || analytics.recentActivity.length === 0 ? (
            <p className="py-6 text-center text-xs text-on-surface-variant">
              Chưa có hoạt động quản trị nào được ghi nhận gần đây.
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.recentActivity.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {item.action}
                    </span>
                    <span className="truncate font-medium text-tertiary">{item.admin_email}</span>
                    {item.target_resource && (
                      <span className="hidden truncate text-[11px] text-secondary sm:inline">
                        · {item.target_resource}
                      </span>
                    )}
                  </div>
                  <span className="tabular-nums text-[11px] text-on-surface-variant">
                    {new Date(item.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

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
