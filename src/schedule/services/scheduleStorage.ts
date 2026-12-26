import { ScheduleWorkspaceState } from '../types/schedule';
import { DEFAULT_ANCHOR_CONFIG_2027 } from './scheduleGenerator';

export const SCHEDULE_STORAGE_KEY = 'ymn_work_schedule_2027_v1';

export function createDefaultScheduleState(): ScheduleWorkspaceState {
  return {
    anchor: { ...DEFAULT_ANCHOR_CONFIG_2027 },
    overridesByDate: {},
    debts: [],
  };
}

export function loadScheduleWorkspaceState(): ScheduleWorkspaceState {
  try {
    const raw = localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return createDefaultScheduleState();
    return parseWorkspaceJson(raw);
  } catch {
    return createDefaultScheduleState();
  }
}

export function saveScheduleWorkspaceState(state: ScheduleWorkspaceState): void {
  try {
    localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage unavailability
  }
}

export function exportWorkspaceJson(state: ScheduleWorkspaceState): string {
  return JSON.stringify(state, null, 2);
}

export function parseWorkspaceJson(raw: string): ScheduleWorkspaceState {
  const parsed = JSON.parse(raw) as Partial<ScheduleWorkspaceState>;
  const anchor = {
    ...DEFAULT_ANCHOR_CONFIG_2027,
    ...(parsed.anchor ?? {}),
    year: 2027 as const,
  };
  return {
    anchor,
    overridesByDate:
      parsed.overridesByDate && typeof parsed.overridesByDate === 'object'
        ? parsed.overridesByDate
        : {},
    debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    lastModifiedAt: typeof parsed.lastModifiedAt === 'string' ? parsed.lastModifiedAt : undefined,
    pendingSync: Boolean(parsed.pendingSync),
  };
}
