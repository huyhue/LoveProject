import { useEffect, useMemo, useState } from 'react';
import { AnchorSettingsModal } from './components/AnchorSettingsModal';
import { DayShiftDrawer } from './components/DayShiftDrawer';
import { ScheduleLayout, ScheduleSectionId } from './components/ScheduleLayout';
import { CalendarPage } from './pages/CalendarPage';
import { ColleagueDebtPage } from './pages/ColleagueDebtPage';
import { MonthlySummaryPage } from './pages/MonthlySummaryPage';
import { generateYear2027Schedule } from './services/scheduleGenerator';
import {
  exportWorkspaceJson,
  loadScheduleWorkspaceState,
  parseWorkspaceJson,
  saveScheduleWorkspaceState,
} from './services/scheduleStorage';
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
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [editingDay, setEditingDay] = useState<GeneratedWorkDay | null>(null);
  const [anchorModalOpen, setAnchorModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    saveScheduleWorkspaceState(workspace);
  }, [workspace]);

  const allDays = useMemo(
    () => generateYear2027Schedule(workspace.anchor, workspace.overridesByDate),
    [workspace.anchor, workspace.overridesByDate],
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
        setWorkspace(parsed);
        setNotice('Đã khôi phục dữ liệu từ file JSON thành công.');
      } catch {
        setNotice('File JSON không hợp lệ.');
      }
    });
  };

  const handleSaveOverride = (override: DayShiftOverride, newDebt?: ColleagueDebtEntry) => {
    setWorkspace((prev) => ({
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
    setWorkspace((prev) => {
      const nextOverrides = { ...prev.overridesByDate };
      delete nextOverrides[date];
      return { ...prev, overridesByDate: nextOverrides };
    });
    setNotice(`Đã khôi phục ngày ${date} về lịch cố định.`);
  };

  const handleSaveAnchor = (anchor: ScheduleAnchorConfig) => {
    setWorkspace((prev) => ({ ...prev, anchor }));
    setNotice('Đã cập nhật mốc lịch năm 2027.');
  };

  const handleAddDebt = (entry: ColleagueDebtEntry) => {
    setWorkspace((prev) => ({ ...prev, debts: [entry, ...prev.debts] }));
  };

  const handleToggleSettleDebt = (id: string) => {
    setWorkspace((prev) => ({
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
    setWorkspace((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== id),
    }));
  };

  return (
    <ScheduleLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      selectedMonth={selectedMonth}
      onSelectMonth={setSelectedMonth}
      onOpenAnchorSettings={() => setAnchorModalOpen(true)}
      onExportJson={handleExportJson}
      onImportJson={handleImportJson}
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
