import { CareTemplateItem, DailyChecklistItem, DailyRecord, LoveAppState } from '../types/app';
import { getLocalDateKey } from './dateCalculator';

export function buildChecklistFromTemplates(templates: CareTemplateItem[]): DailyChecklistItem[] {
  return templates
    .filter((tpl) => tpl.enabled)
    .map((tpl) => ({
      id: `chk-${tpl.id}`,
      templateId: tpl.id,
      label: tpl.label,
      completedBy: [],
      isAdHoc: false,
    }));
}

export function createDailyRecordFromTemplates(
  dateKey: string,
  templates: CareTemplateItem[],
): DailyRecord {
  return {
    date: dateKey,
    checklist: buildChecklistFromTemplates(templates),
    notes: [],
  };
}

/**
 * Hybrid Daily Rollover Engine:
 * - Checks if `dailyLogs[todayKey]` exists.
 * - If missing, creates a fresh unchecked record from enabled `careTemplates`.
 * - Never mutates historical records from previous dates.
 */
export function ensureTodayRecord(
  state: LoveAppState,
  now: Date = new Date(),
): { state: LoveAppState; didRollover: boolean; todayKey: string } {
  const todayKey = getLocalDateKey(now);
  if (state.dailyLogs[todayKey]) {
    return { state, didRollover: false, todayKey };
  }

  const freshRecord = createDailyRecordFromTemplates(todayKey, state.careTemplates);
  return {
    state: {
      ...state,
      dailyLogs: {
        ...state.dailyLogs,
        [todayKey]: freshRecord,
      },
    },
    didRollover: true,
    todayKey,
  };
}
