import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnchorSettingsModal } from './components/AnchorSettingsModal';
import { DayShiftDrawer } from './components/DayShiftDrawer';
import { ScheduleLayout, ScheduleSectionId } from './components/ScheduleLayout';
import { CalendarPage } from './pages/CalendarPage';
import { ColleagueDebtPage } from './pages/ColleagueDebtPage';
import { MonthlySummaryPage } from './pages/MonthlySummaryPage';
import { ScheduleAssistantPage } from './pages/ScheduleAssistantPage';
import { generateYearSchedule } from './services/scheduleGenerator';
import {
  exportWorkspaceJson,
  loadScheduleWorkspaceState,
  parseWorkspaceJson,
  saveScheduleWorkspaceState,
} from './services/scheduleStorage';
import { triggerDailyScheduleNotify } from './services/scheduleDailyNotifyService';
import {
  enableSchedulePreShiftPush,
  isSchedulePushEnabled,
} from './services/schedulePushService';
import {
  isOnlineNow,
  pullScheduleFromCloud,
  pushScheduleToCloud,
  ScheduleSyncStatus,
} from './services/scheduleSyncService';
import {
  ColleagueDebtEntry,
  DayShiftOverride,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
  ScheduleWorkspaceState,
} from './types/schedule';

export function WorkScheduleApp() {
  const [workspace, setWorkspace] = useState<ScheduleWorkspaceState>(() =>
    loadScheduleWorkspaceState(),
  );
  const [activeSection, setActiveSection] = useState<ScheduleSectionId>('calendar');
  const [selectedYear, setSelectedYear] = useState<number>(() =>
    Math.max(2027, new Date().getFullYear()),
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [editingDay, setEditingDay] = useState<GeneratedWorkDay | null>(null);
  const [anchorModalOpen, setAnchorModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean>(() => isOnlineNow());
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [testingDailyNotify, setTestingDailyNotify] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const syncingRef = useRef(false);

  useEffect(() => {
    void isSchedulePushEnabled().then(setPushEnabled);
  }, []);

  useEffect(() => {
    saveScheduleWorkspaceState(workspace);
  }, [workspace]);

  const syncPendingToCloud = useCallback(async (stateToSync: ScheduleWorkspaceState) => {
    if (syncingRef.current || !isOnlineNow()) return;
    syncingRef.current = true;
    setSyncing(true);
    setSyncError(false);
    try {
      const res = await pushScheduleToCloud(stateToSync);
      setWorkspace((prev) => ({
        ...prev,
        lastModifiedAt: prev.lastModifiedAt || res.updatedAt,
        pendingSync: false,
      }));
    } catch {
      setSyncError(true);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, []);

  // Listen for online / offline transitions and auto-sync when back online
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      const latest = loadScheduleWorkspaceState();
      if (latest.pendingSync) {
        void syncPendingToCloud(latest);
      }
    };
    const handleOffline = () => {
      setOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncPendingToCloud]);

  // Auto-push pending edits when online
  useEffect(() => {
    if (online && workspace.pendingSync) {
      void syncPendingToCloud(workspace);
    }
  }, [online, workspace, syncPendingToCloud]);

  // Initial pull from Supabase if online and no pending local edits
  useEffect(() => {
    if (!isOnlineNow() || workspace.pendingSync) return;
    let active = true;
    void pullScheduleFromCloud().then(({ state, updatedAt }) => {
      if (!active || !state) return;
      const localTs = workspace.lastModifiedAt ? Date.parse(workspace.lastModifiedAt) : 0;
      const remoteTs = updatedAt ? Date.parse(updatedAt) : 0;
      if (remoteTs > localTs) {
        setWorkspace({ ...state, pendingSync: false });
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncStatus: ScheduleSyncStatus = !online
    ? 'offline'
    : syncing
      ? 'syncing'
      : syncError
        ? 'error'
        : workspace.pendingSync
          ? 'pending'
          : 'synced';

  const mutateWorkspace = (
    updater: (prev: ScheduleWorkspaceState) => ScheduleWorkspaceState,
  ) => {
    const nowIso = new Date().toISOString();
    setWorkspace((prev) => ({
      ...updater(prev),
      lastModifiedAt: nowIso,
      pendingSync: true,
    }));
  };

  const allDays = useMemo(
    () => generateYearSchedule(selectedYear, workspace.anchor, workspace.overridesByDate),
    [selectedYear, workspace.anchor, workspace.overridesByDate],
  );

  const monthDays = useMemo(
    () => allDays.filter((d) => d.month === selectedMonth),
    [allDays, selectedMonth],
  );

  const handleExportJson = () => {
    const json = exportWorkspaceJson(workspace);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lich-lam-viec-2027-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Đã xuất bản sao lưu JSON thành công.');
  };

  const handleImportJson = (file: File) => {
    void file.text().then((raw) => {
      try {
        const parsed = parseWorkspaceJson(raw);
        setWorkspace({
          ...parsed,
          lastModifiedAt: new Date().toISOString(),
          pendingSync: true,
        });
        setNotice('Đã khôi phục dữ liệu từ file JSON thành công.');
      } catch {
        setNotice('File JSON không hợp lệ.');
      }
    });
  };

  const handleSaveOverride = (override: DayShiftOverride, newDebt?: ColleagueDebtEntry) => {
    mutateWorkspace((prev) => ({
      ...prev,
      overridesByDate: {
        ...prev.overridesByDate,
        [override.date]: override,
      },
      debts: newDebt ? [newDebt, ...prev.debts] : prev.debts,
    }));
    setNotice(
      newDebt
        ? `Đã lưu ngày ${override.date} và ghi thêm khoản nợ với ${newDebt.colleagueName}.`
        : `Đã lưu cập nhật ngày ${override.date}.`,
    );
  };

  const handleResetDay = (date: string) => {
    mutateWorkspace((prev) => {
      const nextOverrides = { ...prev.overridesByDate };
      delete nextOverrides[date];
      return { ...prev, overridesByDate: nextOverrides };
    });
    setNotice(`Đã khôi phục ngày ${date} về lịch cố định.`);
  };

  const handleSaveAnchor = (anchor: ScheduleAnchorConfig) => {
    mutateWorkspace((prev) => ({ ...prev, anchor }));
    setNotice('Đã cập nhật mốc lịch năm 2027.');
  };

  const handleAddDebt = (entry: ColleagueDebtEntry) => {
    mutateWorkspace((prev) => ({ ...prev, debts: [entry, ...prev.debts] }));
  };

  const handleToggleSettleDebt = (id: string) => {
    mutateWorkspace((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        d.id === id
          ? {
              ...d,
              settled: !d.settled,
              settledAt: !d.settled ? new Date().toISOString() : undefined,
            }
          : d,
      ),
    }));
  };

  const handleDeleteDebt = (id: string) => {
    mutateWorkspace((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== id),
    }));
  };

  return (
    <ScheduleLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      selectedYear={selectedYear}
      onSelectYear={setSelectedYear}
      selectedMonth={selectedMonth}
      onSelectMonth={setSelectedMonth}
      onOpenAnchorSettings={() => setAnchorModalOpen(true)}
      onExportJson={handleExportJson}
      onImportJson={handleImportJson}
      syncStatus={syncStatus}
      onSyncNow={() => void syncPendingToCloud(workspace)}
      pushEnabled={pushEnabled}
      pushBusy={pushBusy}
      onEnablePush={() => {
        if (pushBusy || pushEnabled) return;
        setPushBusy(true);
        void enableSchedulePreShiftPush()
          .then(() => {
            setPushEnabled(true);
            setNotice('Đã bật Web Push nhắc trước giờ vào ca (~45 phút) trên thiết bị này.');
          })
          .catch((err) => {
            setNotice(
              err instanceof Error ? err.message : 'Không bật được Web Push Notification.',
            );
          })
          .finally(() => setPushBusy(false));
      }}
      testingDailyNotify={testingDailyNotify}
      onTestDailyNotify={() => {
        if (testingDailyNotify) return;
        setTestingDailyNotify(true);
        void triggerDailyScheduleNotify()
          .then((res) => {
            setNotice(
              `Đã gửi thông báo lịch (${res.date}): Telegram (${res.telegramSent}), Email (${res.emailSent}), Web Push (${res.pushSent ?? 0}).`,
            );
          })
          .catch((err) => {
            setNotice(
              err instanceof Error ? err.message : 'Không thể gửi thông báo lịch.',
            );
          })
          .finally(() => setTestingDailyNotify(false));
      }}
    >
      {notice && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs text-tertiary">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] text-primary hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {activeSection === 'calendar' && (
        <CalendarPage
          month={selectedMonth}
          monthDays={monthDays}
          onSelectDay={(day) => setEditingDay(day)}
        />
      )}

      {activeSection === 'summary' && (
        <MonthlySummaryPage
          allDays={allDays}
          anchor={workspace.anchor}
          debts={workspace.debts}
          onUpdateAnchor={handleSaveAnchor}
          onOpenMonth={(month) => {
            setSelectedMonth(month);
            setActiveSection('calendar');
          }}
        />
      )}

      {activeSection === 'debts' && (
        <ColleagueDebtPage
          debts={workspace.debts}
          hourlyRateVnd={workspace.anchor.hourlyDebtRateVnd}
          onAddDebt={handleAddDebt}
          onToggleSettle={handleToggleSettleDebt}
          onDeleteDebt={handleDeleteDebt}
        />
      )}

      {activeSection === 'assistant' && (
        <ScheduleAssistantPage
          allDays={allDays}
          selectedMonth={selectedMonth}
          anchor={workspace.anchor}
          debts={workspace.debts}
          onApplyDayOverride={(_date, override) => handleSaveOverride(override)}
          onAddDebt={handleAddDebt}
        />
      )}

      <DayShiftDrawer
        day={editingDay}
        hourlyDebtRateVnd={workspace.anchor.hourlyDebtRateVnd}
        onClose={() => setEditingDay(null)}
        onSaveOverride={handleSaveOverride}
        onResetDay={handleResetDay}
      />

      <AnchorSettingsModal
        open={anchorModalOpen}
        anchor={workspace.anchor}
        onClose={() => setAnchorModalOpen(false)}
        onSave={handleSaveAnchor}
      />
    </ScheduleLayout>
  );
}

export default WorkScheduleApp;
