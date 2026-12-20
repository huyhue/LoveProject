import {
  AlbumMediaItem,
  AlbumMediaType,
  CareTemplateItem,
  ChatMessage,
  ChatMessageType,
  ChatReactions,
  CustomMilestone,
  DailyChecklistItem,
  DailyDeepTalkEntry,
  DailyLoveNote,
  DailyRecord,
  DatePlanItem,
  DeepTalkReminderConfig,
  LoveAppState,
  LoveJarCategory,
  LoveJarSlip,
  LoveReminder,
  MemoryItem,
  MemoryPin,
  MusicConfig,
  PersonaId,
  SharedShortClip,
  ShortFeedSyncState,
  ThemeConfig,
  WatchPartyState,
  WheelCategory,
  WheelOption,
} from '../types/app';
import { getLocalDateKey } from './dateCalculator';
import { mergeDeepTalkEntry, pruneDeepTalkByDate } from './deepTalkService';
import { createSeedState } from './seedData';
import { loadAppState } from './storageService';
import { getRealtimeClient, getSupabaseClient, SUPABASE_ANON_KEY, SUPABASE_URL } from './supabaseClient';

export const DEFAULT_SPACE_SLUG = 'gia-huy-thanh-yen';

interface CoupleSpaceRow {
  id: string;
  slug: string;
  partner_a_name: string;
  partner_b_name: string;
  start_date: string;
  is_default_passcode: boolean;
  music_config: MusicConfig;
  theme_config: ThemeConfig;
}

interface MilestoneRow {
  id: string;
  title: string;
  date: string;
  yearly_repeat: boolean;
}

interface CareTemplateRow {
  id: string;
  label: string;
  icon: string | null;
  enabled: boolean;
  sort_order: number;
}

interface RolloverDayRow {
  log_date: string;
}

interface ChecklistRow {
  id: string;
  log_date: string;
  template_id: string | null;
  label: string;
  completed_by: PersonaId[];
  is_ad_hoc: boolean;
  created_by: PersonaId | null;
}

interface NoteRow {
  id: string;
  log_date: string;
  author: PersonaId;
  content: string;
  mood: DailyLoveNote['mood'];
  pinned_to_center: boolean;
  created_at: string;
}

interface MemoryRow {
  id: string;
  title: string;
  date: string;
  story: string;
  tag: MemoryItem['tag'];
  author: PersonaId;
  image_data: string | null;
  extra_image_data?: string | null;
  place_name?: string | null;
  lat?: number | null;
  lng?: number | null;
  liked_by?: PersonaId[] | null;
  created_at: string;
}

interface LoveJarRow {
  id: string;
  category: LoveJarCategory;
  content: string;
  author: PersonaId;
  created_at: string;
}

interface ReminderRow {
  id: string;
  title: string;
  remind_time: string;
  repeat_daily: boolean;
  target_date: string;
  enabled: boolean;
  timezone_offset_minutes: number;
  last_triggered_date: string | null;
  created_by: PersonaId;
  created_at: string;
}

interface WheelOptionRow {
  id: string;
  category: WheelCategory;
  label: string;
  note: string | null;
  is_active: boolean;
  created_by: PersonaId;
  created_at: string;
}

interface MemoryPinRow {
  id: string;
  title: string;
  place_name: string;
  visit_date: string;
  note: string;
  lat: number;
  lng: number;
  photos: string[] | null;
  author: PersonaId;
  created_at: string;
}

interface AlbumMediaRow {
  id: string;
  album_name: string;
  media_type: AlbumMediaType;
  storage_path: string;
  public_url: string;
  thumbnail_path: string | null;
  thumbnail_url: string | null;
  caption: string | null;
  duration_seconds: number | null;
  size_bytes: number | null;
  author: PersonaId;
  created_at: string;
}

interface LoveChatRow {
  id: string;
  sender: PersonaId;
  message_type: ChatMessageType;
  content: string;
  media_url: string | null;
  media_public_id: string | null;
  reply_to_id: string | null;
  reactions: ChatReactions | null;
  read_at: string | null;
  created_at: string;
}

export interface RemoteSpaceSnapshot {
  spaceId: string;
  appState: LoveAppState;
}

export async function fetchLoveSpaceFromSupabase(
  todayKey: string = getLocalDateKey(),
): Promise<RemoteSpaceSnapshot> {
  const client = getSupabaseClient();

  const { data: space, error: spaceErr } = await client
    .from('couple_spaces')
    .select('id, slug, partner_a_name, partner_b_name, start_date, is_default_passcode, music_config, theme_config')
    .eq('slug', DEFAULT_SPACE_SLUG)
    .single<CoupleSpaceRow>();

  if (spaceErr || !space) {
    throw new Error(spaceErr?.message ?? 'Không tìm thấy không gian trên Supabase.');
  }

  // Ensure today's daily checklist exists cleanly on Postgres
  await client.rpc('ensure_daily_rollover', {
    p_space_id: space.id,
    p_log_date: todayKey,
  });

  const [
    milestonesRes,
    templatesRes,
    rolloverRes,
    checklistRes,
    notesRes,
    memoriesRes,
    jarRes,
    remindersRes,
    wheelRes,
    pinsRes,
    albumRes,
  ] = await Promise.all([
    client
      .from('custom_milestones')
      .select('id, title, date, yearly_repeat')
      .eq('space_id', space.id)
      .order('date', { ascending: true }),
    client
      .from('care_templates')
      .select('id, label, icon, enabled, sort_order')
      .eq('space_id', space.id)
      .order('sort_order', { ascending: true }),
    client.from('daily_rollover_days').select('log_date').eq('space_id', space.id),
    client
      .from('daily_checklist_items')
      .select('id, log_date, template_id, label, completed_by, is_ad_hoc, created_by')
      .eq('space_id', space.id)
      .order('created_at', { ascending: true }),
    client
      .from('daily_love_notes')
      .select('id, log_date, author, content, mood, pinned_to_center, created_at')
      .eq('space_id', space.id)
      .order('created_at', { ascending: false }),
    client
      .from('memories')
      .select(
        'id, title, date, story, tag, author, image_data, extra_image_data, place_name, lat, lng, liked_by, created_at',
      )
      .eq('space_id', space.id)
      .order('date', { ascending: false }),
    client
      .from('love_jar_slips')
      .select('id, category, content, author, created_at')
      .eq('space_id', space.id)
      .order('created_at', { ascending: false }),
    client
      .from('love_reminders')
      .select(
        'id, title, remind_time, repeat_daily, target_date, enabled, timezone_offset_minutes, last_triggered_date, created_by, created_at',
      )
      .eq('space_id', space.id)
      .order('remind_time', { ascending: true }),
    client
      .from('love_wheel_options')
      .select('id, category, label, note, is_active, created_by, created_at')
      .eq('space_id', space.id)
      .order('created_at', { ascending: true }),
    client
      .from('memory_pins')
      .select('id, title, place_name, visit_date, note, lat, lng, photos, author, created_at')
      .eq('space_id', space.id)
      .order('visit_date', { ascending: false }),
    client
      .from('album_media')
      .select(
        'id, album_name, media_type, storage_path, public_url, thumbnail_path, thumbnail_url, caption, duration_seconds, size_bytes, author, created_at',
      )
      .eq('space_id', space.id)
      .order('created_at', { ascending: false }),
  ]);

  const fallback = createSeedState();
  const localCached = loadAppState();
  const localMemoryMap = new Map(localCached.memories.map((m) => [m.id, m]));

  let resolvedMemoryRows: MemoryRow[] = (memoriesRes.data ?? []) as MemoryRow[];
  if (memoriesRes.error && memoriesRes.error.message.includes('column')) {
    const baseMemRes = await client
      .from('memories')
      .select('id, title, date, story, tag, author, image_data, created_at')
      .eq('space_id', space.id)
      .order('date', { ascending: false });
    resolvedMemoryRows = (baseMemRes.data ?? []) as MemoryRow[];
  }

  const dailyLogs: Record<string, DailyRecord> = {};
  const ensureLog = (dateKey: string): DailyRecord => {
    if (!dailyLogs[dateKey]) {
      dailyLogs[dateKey] = { date: dateKey, checklist: [], notes: [] };
    }
    return dailyLogs[dateKey];
  };

  for (const row of (rolloverRes.data ?? []) as RolloverDayRow[]) {
    ensureLog(row.log_date);
  }
  ensureLog(todayKey);

  for (const row of (checklistRes.data ?? []) as ChecklistRow[]) {
    ensureLog(row.log_date).checklist.push({
      id: row.id,
      templateId: row.template_id ?? undefined,
      label: row.label,
      completedBy: row.completed_by ?? [],
      isAdHoc: row.is_ad_hoc,
      createdBy: row.created_by ?? undefined,
    });
  }

  for (const row of (notesRes.data ?? []) as NoteRow[]) {
    ensureLog(row.log_date).notes.push({
      id: row.id,
      author: row.author,
      content: row.content,
      mood: row.mood,
      pinnedToCenter: row.pinned_to_center,
      createdAt: row.created_at,
    });
  }

  const appState: LoveAppState = {
    schemaVersion: 1,
    profile: {
      partnerAName: space.partner_a_name,
      partnerBName: space.partner_b_name,
      startDate: space.start_date,
      passcodeHash: '', // Secret remains protected in space_secrets table on Supabase
      isDefaultPasscode: space.is_default_passcode,
    },
    customMilestones: ((milestonesRes.data ?? []) as MilestoneRow[]).map((m) => ({
      id: m.id,
      title: m.title,
      date: m.date,
      yearlyRepeat: m.yearly_repeat,
    })),
    careTemplates: ((templatesRes.data ?? []) as CareTemplateRow[]).map((t) => ({
      id: t.id,
      label: t.label,
      icon: t.icon ?? undefined,
      enabled: t.enabled,
    })),
    dailyLogs,
    memories: resolvedMemoryRows.map((m) => {
      const localMem = localMemoryMap.get(m.id);
      const fallbackMem = fallback.memories.find((fm) => fm.id === m.id);
      return {
        id: m.id,
        title: m.title,
        date: m.date,
        story: m.story,
        tag: m.tag,
        author: m.author,
        imageBase64: m.image_data ?? undefined,
        extraImageBase64: m.extra_image_data ?? localMem?.extraImageBase64 ?? undefined,
        placeName: m.place_name ?? localMem?.placeName ?? fallbackMem?.placeName ?? undefined,
        lat: m.lat ?? localMem?.lat ?? fallbackMem?.lat ?? undefined,
        lng: m.lng ?? localMem?.lng ?? fallbackMem?.lng ?? undefined,
        likedBy: Array.isArray(m.liked_by) ? m.liked_by : localMem?.likedBy,
        createdAt: m.created_at,
      };
    }),
    loveJar: ((jarRes.data ?? []) as LoveJarRow[]).map((s) => ({
      id: s.id,
      category: s.category,
      content: s.content,
      author: s.author,
      createdAt: s.created_at,
    })),
    reminders: remindersRes.error
      ? (loadAppState().reminders ?? fallback.reminders ?? [])
      : ((remindersRes.data ?? []) as ReminderRow[]).map((r) => ({
          id: r.id,
          title: r.title,
          time: r.remind_time,
          repeatDaily: r.repeat_daily,
          targetDate: r.target_date,
          enabled: r.enabled,
          timezoneOffsetMinutes: r.timezone_offset_minutes,
          lastTriggeredDate: r.last_triggered_date ?? undefined,
          createdBy: r.created_by,
          createdAt: r.created_at,
        })),
    wheelOptions: wheelRes.error
      ? (loadAppState().wheelOptions ?? fallback.wheelOptions ?? [])
      : ((wheelRes.data ?? []) as WheelOptionRow[]).map((w) => ({
          id: w.id,
          category: w.category,
          label: w.label,
          note: w.note ?? undefined,
          isActive: w.is_active,
          createdBy: w.created_by,
          createdAt: w.created_at,
        })),
    memoryPins: pinsRes.error
      ? (loadAppState().memoryPins ?? fallback.memoryPins ?? [])
      : ((pinsRes.data ?? []) as MemoryPinRow[]).map((p) => ({
          id: p.id,
          title: p.title,
          placeName: p.place_name,
          date: p.visit_date,
          note: p.note,
          lat: p.lat,
          lng: p.lng,
          photos: Array.isArray(p.photos) ? p.photos : [],
          author: p.author,
          createdAt: p.created_at,
        })),
    albumMedia: albumRes.error
      ? (localCached.albumMedia ?? [])
      : ((albumRes.data ?? []) as AlbumMediaRow[]).map((a) => ({
          id: a.id,
          albumName: a.album_name,
          mediaType: a.media_type,
          storagePath: a.storage_path,
          publicUrl: a.public_url,
          thumbnailPath: a.thumbnail_path ?? undefined,
          thumbnailUrl: a.thumbnail_url ?? undefined,
          caption: a.caption ?? undefined,
          durationSeconds: a.duration_seconds ?? undefined,
          sizeBytes: a.size_bytes ?? undefined,
          author: a.author,
          createdAt: a.created_at,
        })),
    music: space.music_config?.customTracks ? space.music_config : fallback.music,
    theme: space.theme_config?.activeTheme ? space.theme_config : fallback.theme,
  };

  return { spaceId: space.id, appState };
}

export async function verifyPasscodeOnSupabase(
  spaceId: string,
  passcodeHash: string,
): Promise<boolean> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('verify_space_passcode', {
    p_space_id: spaceId,
    p_passcode_hash: passcodeHash,
  });
  if (error) {
    throw new Error(error.message);
  }
  return Boolean(data);
}

export async function changePasscodeOnSupabase(
  spaceId: string,
  currentHash: string,
  newHash: string,
): Promise<boolean> {
  const client = getSupabaseClient(currentHash);
  const { data, error } = await client.rpc('change_space_passcode', {
    p_space_id: spaceId,
    p_current_hash: currentHash,
    p_new_hash: newHash,
  });
  if (error) {
    throw new Error(error.message);
  }
  return Boolean(data);
}

// --- Granular Mutations (RLS-protected by x-passcode-hash header) ---

export async function insertDailyNoteDb(
  spaceId: string,
  passcodeHash: string,
  dateKey: string,
  note: DailyLoveNote,
  unpinOthers: boolean,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  if (unpinOthers) {
    const { error: unpinErr } = await client
      .from('daily_love_notes')
      .update({ pinned_to_center: false })
      .eq('space_id', spaceId)
      .eq('log_date', dateKey);
    if (unpinErr) throw new Error(unpinErr.message);
  }

  const { error } = await client.from('daily_love_notes').insert({
    id: note.id,
    space_id: spaceId,
    log_date: dateKey,
    author: note.author,
    content: note.content,
    mood: note.mood,
    pinned_to_center: note.pinnedToCenter,
    created_at: note.createdAt,
  });
  if (error) throw new Error(error.message);
}

export async function togglePinDailyNoteDb(
  spaceId: string,
  passcodeHash: string,
  dateKey: string,
  noteId: string,
  nextPinned: boolean,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error: resetErr } = await client
    .from('daily_love_notes')
    .update({ pinned_to_center: false })
    .eq('space_id', spaceId)
    .eq('log_date', dateKey);
  if (resetErr) throw new Error(resetErr.message);

  if (nextPinned) {
    const { error } = await client
      .from('daily_love_notes')
      .update({ pinned_to_center: true })
      .eq('space_id', spaceId)
      .eq('id', noteId);
    if (error) throw new Error(error.message);
  }
}

export async function deleteDailyNoteDb(
  spaceId: string,
  passcodeHash: string,
  noteId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('daily_love_notes')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', noteId);
  if (error) throw new Error(error.message);
}

export async function updateChecklistCompletedByDb(
  spaceId: string,
  passcodeHash: string,
  itemId: string,
  completedBy: PersonaId[],
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('daily_checklist_items')
    .update({ completed_by: completedBy })
    .eq('space_id', spaceId)
    .eq('id', itemId);
  if (error) throw new Error(error.message);
}

export async function insertAdHocChecklistItemDb(
  spaceId: string,
  passcodeHash: string,
  dateKey: string,
  item: DailyChecklistItem,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('daily_checklist_items').insert({
    id: item.id,
    space_id: spaceId,
    log_date: dateKey,
    template_id: item.templateId ?? null,
    label: item.label,
    completed_by: item.completedBy,
    is_ad_hoc: true,
    created_by: item.createdBy ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function deleteChecklistItemDb(
  spaceId: string,
  passcodeHash: string,
  itemId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('daily_checklist_items')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', itemId);
  if (error) throw new Error(error.message);
}

export async function syncCareTemplatesDb(
  spaceId: string,
  passcodeHash: string,
  dateKey: string,
  templates: CareTemplateItem[],
  syncedTodayChecklist: DailyChecklistItem[],
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);

  const { error: delTplErr } = await client.from('care_templates').delete().eq('space_id', spaceId);
  if (delTplErr) throw new Error(delTplErr.message);

  if (templates.length > 0) {
    const { error: insTplErr } = await client.from('care_templates').insert(
      templates.map((t, idx) => ({
        id: t.id,
        space_id: spaceId,
        label: t.label,
        icon: t.icon ?? null,
        enabled: t.enabled,
        sort_order: idx,
      })),
    );
    if (insTplErr) throw new Error(insTplErr.message);
  }

  // Sync non-ad-hoc items for today
  const { error: delChkErr } = await client
    .from('daily_checklist_items')
    .delete()
    .eq('space_id', spaceId)
    .eq('log_date', dateKey)
    .eq('is_ad_hoc', false);
  if (delChkErr) throw new Error(delChkErr.message);

  const templateItems = syncedTodayChecklist.filter((c) => !c.isAdHoc);
  if (templateItems.length > 0) {
    const { error: insChkErr } = await client.from('daily_checklist_items').insert(
      templateItems.map((c) => ({
        id: c.id,
        space_id: spaceId,
        log_date: dateKey,
        template_id: c.templateId ?? null,
        label: c.label,
        completed_by: c.completedBy,
        is_ad_hoc: false,
      })),
    );
    if (insChkErr) throw new Error(insChkErr.message);
  }
}

export async function insertMemoryDb(
  spaceId: string,
  passcodeHash: string,
  memory: MemoryItem,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const basePayload = {
    id: memory.id,
    space_id: spaceId,
    title: memory.title,
    date: memory.date,
    story: memory.story,
    tag: memory.tag,
    author: memory.author,
    image_data: memory.imageBase64 ?? null,
    created_at: memory.createdAt,
  };
  const { error } = await client.from('memories').insert({
    ...basePayload,
    extra_image_data: memory.extraImageBase64 ?? null,
    place_name: memory.placeName ?? null,
    lat: memory.lat ?? null,
    lng: memory.lng ?? null,
    liked_by: memory.likedBy ?? [],
  });
  if (error) {
    if (error.message.includes('column') || error.message.includes('schema cache')) {
      const retry = await client.from('memories').insert(basePayload);
      if (retry.error) throw new Error(retry.error.message);
      return;
    }
    throw new Error(error.message);
  }
}

export async function deleteMemoryDb(
  spaceId: string,
  passcodeHash: string,
  memoryId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('memories').delete().eq('space_id', spaceId).eq('id', memoryId);
  if (error) throw new Error(error.message);
}

export async function updateMemoryDb(
  spaceId: string,
  passcodeHash: string,
  memoryId: string,
  patch: {
    title: string;
    date: string;
    story: string;
    tag: MemoryItem['tag'];
    placeName?: string | null;
    lat?: number | null;
    lng?: number | null;
  },
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const basePatch = {
    title: patch.title,
    date: patch.date,
    story: patch.story,
    tag: patch.tag,
  };
  const extendedPatch: Record<string, unknown> = { ...basePatch };
  if (patch.placeName !== undefined) extendedPatch.place_name = patch.placeName;
  if (patch.lat !== undefined) extendedPatch.lat = patch.lat;
  if (patch.lng !== undefined) extendedPatch.lng = patch.lng;

  const { error } = await client
    .from('memories')
    .update(extendedPatch)
    .eq('space_id', spaceId)
    .eq('id', memoryId);
  if (error) {
    if (error.message.includes('column') || error.message.includes('schema cache')) {
      const retry = await client
        .from('memories')
        .update(basePatch)
        .eq('space_id', spaceId)
        .eq('id', memoryId);
      if (retry.error) throw new Error(retry.error.message);
      return;
    }
    throw new Error(error.message);
  }
}

export async function toggleMemoryHeartDb(
  spaceId: string,
  passcodeHash: string,
  memoryId: string,
  likedBy: PersonaId[],
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('memories')
    .update({ liked_by: likedBy })
    .eq('space_id', spaceId)
    .eq('id', memoryId);

  if (error) {
    if (error.message.includes('column') || error.message.includes('schema cache')) {
      return;
    }
    throw new Error(error.message);
  }
}

export async function insertLoveJarSlipDb(
  spaceId: string,
  passcodeHash: string,
  slip: LoveJarSlip,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('love_jar_slips').insert({
    id: slip.id,
    space_id: spaceId,
    category: slip.category,
    content: slip.content,
    author: slip.author,
    created_at: slip.createdAt,
  });
  if (error) throw new Error(error.message);
}

export async function deleteLoveJarSlipDb(
  spaceId: string,
  passcodeHash: string,
  slipId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_jar_slips')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', slipId);
  if (error) throw new Error(error.message);
}

export async function updateCoupleSpaceDb(
  spaceId: string,
  passcodeHash: string,
  patch: Partial<{
    partner_a_name: string;
    partner_b_name: string;
    start_date: string;
    music_config: MusicConfig;
    theme_config: ThemeConfig;
  }>,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('couple_spaces')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', spaceId);
  if (error) throw new Error(error.message);
}

export async function insertCustomMilestoneDb(
  spaceId: string,
  passcodeHash: string,
  milestone: CustomMilestone,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('custom_milestones').insert({
    id: milestone.id,
    space_id: spaceId,
    title: milestone.title,
    date: milestone.date,
    yearly_repeat: milestone.yearlyRepeat,
  });
  if (error) throw new Error(error.message);
}

export async function deleteCustomMilestoneDb(
  spaceId: string,
  passcodeHash: string,
  milestoneId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('custom_milestones')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', milestoneId);
  if (error) throw new Error(error.message);
}

export async function importBackupToSupabaseDb(
  spaceId: string,
  passcodeHash: string,
  state: LoveAppState,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);

  await updateCoupleSpaceDb(spaceId, passcodeHash, {
    partner_a_name: state.profile.partnerAName,
    partner_b_name: state.profile.partnerBName,
    start_date: state.profile.startDate,
    music_config: state.music,
    theme_config: state.theme,
  });

  await Promise.all([
    client.from('custom_milestones').delete().eq('space_id', spaceId),
    client.from('care_templates').delete().eq('space_id', spaceId),
    client.from('daily_checklist_items').delete().eq('space_id', spaceId),
    client.from('daily_love_notes').delete().eq('space_id', spaceId),
    client.from('memories').delete().eq('space_id', spaceId),
    client.from('love_jar_slips').delete().eq('space_id', spaceId),
  ]);

  if (state.customMilestones.length > 0) {
    const { error } = await client.from('custom_milestones').insert(
      state.customMilestones.map((m) => ({
        id: m.id,
        space_id: spaceId,
        title: m.title,
        date: m.date,
        yearly_repeat: m.yearlyRepeat,
      })),
    );
    if (error) throw new Error(error.message);
  }

  if (state.careTemplates.length > 0) {
    const { error } = await client.from('care_templates').insert(
      state.careTemplates.map((t, idx) => ({
        id: t.id,
        space_id: spaceId,
        label: t.label,
        icon: t.icon ?? null,
        enabled: t.enabled,
        sort_order: idx,
      })),
    );
    if (error) throw new Error(error.message);
  }

  const checklistRows: Record<string, unknown>[] = [];
  const noteRows: Record<string, unknown>[] = [];
  for (const [dateKey, rec] of Object.entries(state.dailyLogs)) {
    for (const item of rec.checklist) {
      checklistRows.push({
        id: `${dateKey}-${item.id}`,
        space_id: spaceId,
        log_date: dateKey,
        template_id: item.templateId ?? null,
        label: item.label,
        completed_by: item.completedBy,
        is_ad_hoc: item.isAdHoc,
        created_by: item.createdBy ?? null,
      });
    }
    for (const note of rec.notes) {
      noteRows.push({
        id: note.id,
        space_id: spaceId,
        log_date: dateKey,
        author: note.author,
        content: note.content,
        mood: note.mood,
        pinned_to_center: note.pinnedToCenter,
        created_at: note.createdAt,
      });
    }
  }

  if (checklistRows.length > 0) {
    const { error } = await client.from('daily_checklist_items').insert(checklistRows);
    if (error) throw new Error(error.message);
  }
  if (noteRows.length > 0) {
    const { error } = await client.from('daily_love_notes').insert(noteRows);
    if (error) throw new Error(error.message);
  }

  if (state.memories.length > 0) {
    const { error } = await client.from('memories').insert(
      state.memories.map((m) => ({
        id: m.id,
        space_id: spaceId,
        title: m.title,
        date: m.date,
        story: m.story,
        tag: m.tag,
        author: m.author,
        image_data: m.imageBase64 ?? null,
        created_at: m.createdAt,
      })),
    );
    if (error) throw new Error(error.message);
  }

  if (state.loveJar.length > 0) {
    const { error } = await client.from('love_jar_slips').insert(
      state.loveJar.map((s) => ({
        id: s.id,
        space_id: spaceId,
        category: s.category,
        content: s.content,
        author: s.author,
        created_at: s.createdAt,
      })),
    );
    if (error) throw new Error(error.message);
  }
}

export function subscribeToSpaceChanges(
  spaceId: string,
  onRemoteChange: () => void,
): () => void {
  const client = getRealtimeClient();
  let debounceTimer: number | null = null;

  const scheduleRefresh = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      onRemoteChange();
    }, 250);
  };

  const channel = client
    .channel(`love-space-${spaceId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'couple_spaces', filter: `id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'custom_milestones', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'care_templates', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'daily_checklist_items', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'daily_love_notes', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'memories', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'love_jar_slips', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'love_reminders', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'love_wheel_options', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'memory_pins', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'album_media', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'love_chat_messages', filter: `space_id=eq.${spaceId}` },
      scheduleRefresh,
    )
    .subscribe();

  return () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    client.removeChannel(channel);
  };
}

export interface WatchPartyChannelController {
  broadcast: (payload: WatchPartyState) => Promise<void>;
  unsubscribe: () => void;
}

export function subscribeAndBroadcastWatchParty(
  spaceId: string,
  onRemoteWatchParty: (payload: WatchPartyState) => void,
): WatchPartyChannelController {
  const client = getRealtimeClient();
  const channel = client.channel(`watch-party-${spaceId}`, {
    config: {
      broadcast: { self: false, ack: false },
    },
  });

  channel
    .on('broadcast', { event: 'watch-party' }, (msg) => {
      const payload = msg?.payload as WatchPartyState | undefined;
      if (payload && typeof payload.videoId === 'string' && payload.videoId.length > 0) {
        onRemoteWatchParty(payload);
      }
    })
    .subscribe();

  return {
    broadcast: async (payload: WatchPartyState) => {
      await channel.send({
        type: 'broadcast',
        event: 'watch-party',
        payload,
      });
    },
    unsubscribe: () => {
      client.removeChannel(channel);
    },
  };
}

export interface ShortFeedBroadcastPayload {
  clips?: SharedShortClip[];
  sync: ShortFeedSyncState;
}

export interface ShortFeedChannelController {
  broadcast: (payload: ShortFeedBroadcastPayload) => Promise<void>;
  unsubscribe: () => void;
}

export function subscribeAndBroadcastShortFeed(
  spaceId: string,
  onRemoteShortFeed: (payload: ShortFeedBroadcastPayload) => void,
): ShortFeedChannelController {
  const client = getRealtimeClient();
  const channel = client.channel(`short-feed-${spaceId}`, {
    config: {
      broadcast: { self: false, ack: false },
    },
  });

  channel
    .on('broadcast', { event: 'short-feed' }, (msg) => {
      const payload = msg?.payload as ShortFeedBroadcastPayload | undefined;
      if (payload?.sync?.activeClipId) {
        onRemoteShortFeed(payload);
      }
    })
    .subscribe();

  return {
    broadcast: async (payload: ShortFeedBroadcastPayload) => {
      await channel.send({
        type: 'broadcast',
        event: 'short-feed',
        payload,
      });
    },
    unsubscribe: () => {
      client.removeChannel(channel);
    },
  };
}

export async function resolveTikTokUrlDb(url: string): Promise<{
  videoId: string;
  resolvedUrl?: string;
  title?: string;
}> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/resolve-tiktok`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ url }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    videoId?: string;
    resolvedUrl?: string;
    title?: string;
    error?: string;
  };
  if (!response.ok || !data.videoId) {
    throw new Error(data.error || `Không giải mã được link TikTok (${response.status})`);
  }
  return {
    videoId: data.videoId,
    resolvedUrl: data.resolvedUrl,
    title: data.title,
  };
}

export interface SendPushPayload {
  spaceId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  senderPersona?: PersonaId;
  senderEndpoint?: string;
}

export interface SendPushResult {
  ok: boolean;
  totalTargets: number;
  sent: number;
  cleaned: number;
}

export async function getVapidPublicKeyDb(spaceId: string): Promise<string | null> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('get_vapid_public_key', {
    p_space_id: spaceId,
  });
  if (error) throw new Error(error.message);
  return typeof data === 'string' && data.length > 0 ? data : null;
}

export async function upsertPushSubscriptionDb(params: {
  spaceId: string;
  persona: 'gia_huy' | 'thanh_yen' | 'viewer';
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('upsert_push_subscription', {
    p_space_id: params.spaceId,
    p_persona: params.persona,
    p_endpoint: params.endpoint,
    p_p256dh: params.p256dh,
    p_auth: params.auth,
    p_device_label: params.deviceLabel,
  });
  if (error) throw new Error(error.message);
}

export async function removePushSubscriptionDb(spaceId: string, endpoint: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('remove_push_subscription', {
    p_space_id: spaceId,
    p_endpoint: endpoint,
  });
  if (error) throw new Error(error.message);
}

export async function invokeSendPushDb(
  passcodeHash: string,
  payload: SendPushPayload,
): Promise<SendPushResult> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/send-push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<SendPushResult> & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || `Push request failed (${response.status})`);
  }

  return {
    ok: Boolean(data.ok),
    totalTargets: data.totalTargets ?? 0,
    sent: data.sent ?? 0,
    cleaned: data.cleaned ?? 0,
  };
}

export interface SendEmailRecipient {
  email: string;
  name?: string;
}

export interface SendEmailPayload {
  spaceId: string;
  eventType: string;
  recipients: SendEmailRecipient[];
  subject: string;
  htmlContent: string;
  textContent?: string;
}

export interface SendEmailResult {
  ok: boolean;
  sentCount: number;
  provider?: 'webhook' | 'resend' | 'brevo';
  messageId?: string;
  error?: string;
}

export async function invokeSendEmailDb(
  passcodeHash: string,
  payload: SendEmailPayload,
): Promise<SendEmailResult> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<SendEmailResult> & {
    error?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Không thể gửi email (${response.status})`);
  }

  return {
    ok: Boolean(data.ok),
    sentCount: data.sentCount ?? payload.recipients.length,
    provider: data.provider,
    messageId: data.messageId,
  };
}

export interface SendTelegramPayload {
  spaceId: string;
  eventType?: string;
  chatIds: string[];
  text: string;
}

export interface SendTelegramResult {
  ok: boolean;
  sentCount: number;
  error?: string;
}

export interface DiscoveredTelegramChat {
  chatId: string;
  label: string;
  type: string;
}

export async function invokeSendTelegramDb(
  passcodeHash: string,
  payload: SendTelegramPayload,
): Promise<SendTelegramResult> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/send-telegram`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify({
      action: 'send',
      ...payload,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<SendTelegramResult> & {
    error?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Không thể gửi Telegram (${response.status})`);
  }

  return {
    ok: Boolean(data.ok),
    sentCount: data.sentCount ?? payload.chatIds.length,
  };
}

export async function discoverTelegramChatsDb(
  passcodeHash: string,
  spaceId: string,
): Promise<DiscoveredTelegramChat[]> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/send-telegram`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify({
      spaceId,
      action: 'discover_chats',
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    chats?: DiscoveredTelegramChat[];
    error?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Không thể lấy Chat ID từ Telegram (${response.status})`);
  }

  return data.chats ?? [];
}

function isMissingOptionalTableError(message: string, tableName: string): boolean {
  return (
    message.includes(tableName) &&
    (message.includes('does not exist') ||
      message.includes('Could not find the table') ||
      message.includes('schema cache'))
  );
}

function formatChatTableError(message: string): Error {
  if (message.includes('permission denied') && message.includes('love_chat_messages')) {
    return new Error(
      'Bảng love_chat_messages chưa có quyền GRANT cho anon/authenticated. Hãy chạy file supabase/migrations/20261207_fix_love_chat_grants.sql trong Supabase SQL Editor.',
    );
  }
  return new Error(message);
}

export async function insertReminderDb(
  spaceId: string,
  passcodeHash: string,
  reminder: LoveReminder,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('love_reminders').insert({
    id: reminder.id,
    space_id: spaceId,
    title: reminder.title,
    remind_time: reminder.time,
    repeat_daily: reminder.repeatDaily,
    target_date: reminder.targetDate,
    enabled: reminder.enabled,
    timezone_offset_minutes: reminder.timezoneOffsetMinutes,
    last_triggered_date: reminder.lastTriggeredDate ?? null,
    created_by: reminder.createdBy,
    created_at: reminder.createdAt,
  });
  if (error && !isMissingOptionalTableError(error.message, 'love_reminders')) {
    throw new Error(error.message);
  }
}

export async function updateReminderDb(
  spaceId: string,
  passcodeHash: string,
  reminderId: string,
  patch: Partial<{
    title: string;
    time: string;
    repeatDaily: boolean;
    targetDate: string;
    enabled: boolean;
    lastTriggeredDate: string | null;
  }>,
): Promise<void> {
  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.time !== undefined) dbPatch.remind_time = patch.time;
  if (patch.repeatDaily !== undefined) dbPatch.repeat_daily = patch.repeatDaily;
  if (patch.targetDate !== undefined) dbPatch.target_date = patch.targetDate;
  if (patch.enabled !== undefined) dbPatch.enabled = patch.enabled;
  if (patch.lastTriggeredDate !== undefined) dbPatch.last_triggered_date = patch.lastTriggeredDate;

  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_reminders')
    .update(dbPatch)
    .eq('space_id', spaceId)
    .eq('id', reminderId);
  if (error && !isMissingOptionalTableError(error.message, 'love_reminders')) {
    throw new Error(error.message);
  }
}

export async function deleteReminderDb(
  spaceId: string,
  passcodeHash: string,
  reminderId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_reminders')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', reminderId);
  if (error && !isMissingOptionalTableError(error.message, 'love_reminders')) {
    throw new Error(error.message);
  }
}

export async function insertWheelOptionDb(
  spaceId: string,
  passcodeHash: string,
  option: WheelOption,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('love_wheel_options').insert({
    id: option.id,
    space_id: spaceId,
    category: option.category,
    label: option.label,
    note: option.note ?? null,
    is_active: option.isActive,
    created_by: option.createdBy,
    created_at: option.createdAt,
  });
  if (error && !isMissingOptionalTableError(error.message, 'love_wheel_options')) {
    throw new Error(error.message);
  }
}

export async function updateWheelOptionDb(
  spaceId: string,
  passcodeHash: string,
  optionId: string,
  isActive: boolean,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_wheel_options')
    .update({ is_active: isActive })
    .eq('space_id', spaceId)
    .eq('id', optionId);
  if (error && !isMissingOptionalTableError(error.message, 'love_wheel_options')) {
    throw new Error(error.message);
  }
}

export async function deleteWheelOptionDb(
  spaceId: string,
  passcodeHash: string,
  optionId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_wheel_options')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', optionId);
  if (error && !isMissingOptionalTableError(error.message, 'love_wheel_options')) {
    throw new Error(error.message);
  }
}

export async function insertMemoryPinDb(
  spaceId: string,
  passcodeHash: string,
  pin: MemoryPin,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('memory_pins').insert({
    id: pin.id,
    space_id: spaceId,
    title: pin.title,
    place_name: pin.placeName,
    visit_date: pin.date,
    note: pin.note,
    lat: pin.lat,
    lng: pin.lng,
    photos: pin.photos,
    author: pin.author,
    created_at: pin.createdAt,
  });
  if (error && !isMissingOptionalTableError(error.message, 'memory_pins')) {
    throw new Error(error.message);
  }
}

export async function deleteMemoryPinDb(
  spaceId: string,
  passcodeHash: string,
  pinId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('memory_pins')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', pinId);
  if (error && !isMissingOptionalTableError(error.message, 'memory_pins')) {
    throw new Error(error.message);
  }
}

export interface SignedAlbumUploadResponse {
  provider: 'cloudinary';
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  fullPublicId: string;
  resourceType: 'image' | 'video';
  uploadUrl: string;
}

export async function requestAlbumUploadUrlDb(
  spaceId: string,
  passcodeHash: string,
  params: {
    fileExt: string;
    folder: 'images' | 'videos';
    mediaType: 'image' | 'video';
    sizeBytes?: number;
  },
): Promise<SignedAlbumUploadResponse> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/album-media`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify({
      action: 'sign-upload',
      spaceId,
      fileExt: params.fileExt,
      folder: params.folder,
      mediaType: params.mediaType,
      sizeBytes: params.sizeBytes,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<SignedAlbumUploadResponse> & {
    error?: string;
  };
  if (
    !response.ok ||
    !data.uploadUrl ||
    !data.signature ||
    !data.apiKey ||
    !data.publicId ||
    !data.folder ||
    !data.timestamp
  ) {
    throw new Error(data.error || `Không thể xin chữ ký tải lên Cloudinary (${response.status})`);
  }

  return {
    provider: 'cloudinary',
    cloudName: data.cloudName ?? '',
    apiKey: data.apiKey,
    timestamp: data.timestamp,
    signature: data.signature,
    folder: data.folder,
    publicId: data.publicId,
    fullPublicId: data.fullPublicId ?? `${data.folder}/${data.publicId}`,
    resourceType: data.resourceType ?? params.mediaType,
    uploadUrl: data.uploadUrl,
  };
}

export async function deleteAlbumStorageFilesDb(
  spaceId: string,
  passcodeHash: string,
  paths: string[],
): Promise<void> {
  if (paths.length === 0) return;

  const response = await fetch(`${SUPABASE_URL}/functions/v1/album-media`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify({
      action: 'delete-files',
      spaceId,
      paths,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Không thể xoá tệp khỏi Storage (${response.status})`);
  }
}

export interface CloudinaryUsageStats {
  plan: string;
  storageUsageBytes: number;
  storageLimitBytes: number;
  bandwidthUsageBytes: number;
  creditsUsage: number;
  creditsLimit: number;
  resourcesCount: number;
  lastUpdated: string | null;
}

export async function fetchCloudinaryUsageDb(
  spaceId: string,
): Promise<CloudinaryUsageStats | null> {
  if (!spaceId) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/album-media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        action: 'usage',
        spaceId,
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => ({}))) as Partial<CloudinaryUsageStats> & {
      ok?: boolean;
    };
    if (!data.ok || typeof data.storageLimitBytes !== 'number') {
      return null;
    }
    return {
      plan: data.plan ?? 'Free',
      storageUsageBytes: data.storageUsageBytes ?? 0,
      storageLimitBytes: data.storageLimitBytes,
      bandwidthUsageBytes: data.bandwidthUsageBytes ?? 0,
      creditsUsage: data.creditsUsage ?? 0,
      creditsLimit: data.creditsLimit ?? 25,
      resourcesCount: data.resourcesCount ?? 0,
      lastUpdated: data.lastUpdated ?? null,
    };
  } catch {
    return null;
  }
}

export async function insertAlbumMediaDb(
  spaceId: string,
  passcodeHash: string,
  item: AlbumMediaItem,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('album_media').insert({
    id: item.id,
    space_id: spaceId,
    album_name: item.albumName,
    media_type: item.mediaType,
    storage_path: item.storagePath,
    public_url: item.publicUrl,
    thumbnail_path: item.thumbnailPath ?? null,
    thumbnail_url: item.thumbnailUrl ?? null,
    caption: item.caption ?? null,
    duration_seconds: item.durationSeconds ?? null,
    size_bytes: item.sizeBytes ?? null,
    author: item.author,
    created_at: item.createdAt,
  });
  if (error && !isMissingOptionalTableError(error.message, 'album_media')) {
    throw new Error(error.message);
  }
}

export async function deleteAlbumMediaDb(
  spaceId: string,
  passcodeHash: string,
  itemId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('album_media')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', itemId);
  if (error && !isMissingOptionalTableError(error.message, 'album_media')) {
    throw new Error(error.message);
  }
}

export async function fetchChatMessagesDb(
  spaceId: string,
  passcodeHash: string,
  limit = 80,
): Promise<ChatMessage[] | null> {
  if (!passcodeHash) return null;
  const client = getSupabaseClient(passcodeHash);
  const { data, error } = await client
    .from('love_chat_messages')
    .select(
      'id, sender, message_type, content, media_url, media_public_id, reply_to_id, reactions, read_at, created_at',
    )
    .eq('space_id', spaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return null;
  }

  return ((data ?? []) as LoveChatRow[])
    .map((row) => ({
      id: row.id,
      sender: row.sender,
      messageType: row.message_type,
      content: row.content,
      mediaUrl: row.media_url ?? undefined,
      mediaPublicId: row.media_public_id ?? undefined,
      replyToId: row.reply_to_id ?? undefined,
      reactions: row.reactions && typeof row.reactions === 'object' ? row.reactions : undefined,
      readAt: row.read_at ?? undefined,
      createdAt: row.created_at,
    }))
    .reverse();
}

export async function insertChatMessageDb(
  spaceId: string,
  passcodeHash: string,
  message: ChatMessage,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client.from('love_chat_messages').insert({
    id: message.id,
    space_id: spaceId,
    sender: message.sender,
    message_type: message.messageType,
    content: message.content,
    media_url: message.mediaUrl ?? null,
    media_public_id: message.mediaPublicId ?? null,
    reply_to_id: message.replyToId ?? null,
    reactions: message.reactions ?? {},
    read_at: message.readAt ?? null,
    created_at: message.createdAt,
  });
  if (error && !isMissingOptionalTableError(error.message, 'love_chat_messages')) {
    throw formatChatTableError(error.message);
  }
}

export async function updateChatMessageReactionsDb(
  spaceId: string,
  passcodeHash: string,
  messageId: string,
  reactions: ChatReactions,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_chat_messages')
    .update({ reactions })
    .eq('space_id', spaceId)
    .eq('id', messageId);
  if (error && !isMissingOptionalTableError(error.message, 'love_chat_messages')) {
    throw formatChatTableError(error.message);
  }
}

export async function updateChatMessageContentDb(
  spaceId: string,
  passcodeHash: string,
  messageId: string,
  content: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_chat_messages')
    .update({ content })
    .eq('space_id', spaceId)
    .eq('id', messageId);
  if (error && !isMissingOptionalTableError(error.message, 'love_chat_messages')) {
    throw formatChatTableError(error.message);
  }
}

export async function markChatMessagesReadDb(
  spaceId: string,
  passcodeHash: string,
  partnerSender: PersonaId,
  readAtIso: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_chat_messages')
    .update({ read_at: readAtIso })
    .eq('space_id', spaceId)
    .eq('sender', partnerSender)
    .is('read_at', null);
  if (error && !isMissingOptionalTableError(error.message, 'love_chat_messages')) {
    throw formatChatTableError(error.message);
  }
}

export async function deleteChatMessageDb(
  spaceId: string,
  passcodeHash: string,
  messageId: string,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { error } = await client
    .from('love_chat_messages')
    .delete()
    .eq('space_id', spaceId)
    .eq('id', messageId);
  if (error && !isMissingOptionalTableError(error.message, 'love_chat_messages')) {
    throw formatChatTableError(error.message);
  }
}

export type ChatBroadcastSyncEvent =
  | { type: 'insert'; message: ChatMessage }
  | { type: 'react'; messageId: string; reactions: ChatReactions }
  | { type: 'update_content'; messageId: string; content: string }
  | { type: 'read'; partnerSender: PersonaId; readAtIso: string }
  | { type: 'delete'; messageId: string };

export interface ChatPresenceSummary {
  onlinePersonas: PersonaId[];
  partnerInChat: boolean;
  personaMoods: Partial<Record<PersonaId, string>>;
}

export interface ChatRealtimeController {
  updatePresence: (persona: PersonaId, inChatOpen: boolean, mood?: string | null) => Promise<void>;
  sendTyping: (persona: PersonaId, isTyping: boolean) => Promise<void>;
  sendNudge: (persona: PersonaId, text: string) => Promise<void>;
  sendMessageSync: (event: ChatBroadcastSyncEvent) => Promise<void>;
  unsubscribe: () => void;
}

export function subscribeChatRealtime(
  spaceId: string,
  initialPersona: PersonaId,
  initialInChatOpen: boolean,
  callbacks: {
    onPresenceChange: (summary: ChatPresenceSummary) => void;
    onTyping: (persona: PersonaId, isTyping: boolean) => void;
    onNudge: (persona: PersonaId, text: string) => void;
    onMessageSync: (event: ChatBroadcastSyncEvent) => void;
  },
  initialMood?: string | null,
): ChatRealtimeController {
  const client = getRealtimeClient();
  let currentPersona = initialPersona;
  let currentInChatOpen = initialInChatOpen;
  let currentMood: string | null = initialMood ?? null;

  const channel = client.channel(`love-chat-${spaceId}`, {
    config: {
      broadcast: { self: false, ack: false },
      presence: { key: initialPersona },
    },
  });

  const emitPresence = () => {
    const rawState = channel.presenceState() as Record<
      string,
      Array<{ persona?: PersonaId; inChatOpen?: boolean; mood?: string | null }>
    >;
    const onlineSet = new Set<PersonaId>();
    const personaMoods: Partial<Record<PersonaId, string>> = {};
    let partnerInChat = false;

    Object.entries(rawState).forEach(([key, entries]) => {
      const list = Array.isArray(entries) ? entries : [];
      list.forEach((entry) => {
        const p = entry.persona ?? (key === 'gia_huy' || key === 'thanh_yen' ? key : null);
        if (p) {
          onlineSet.add(p);
          if (typeof entry.mood === 'string' && entry.mood) {
            personaMoods[p] = entry.mood;
          }
          if (p !== currentPersona && entry.inChatOpen) {
            partnerInChat = true;
          }
        }
      });
    });

    callbacks.onPresenceChange({
      onlinePersonas: Array.from(onlineSet),
      partnerInChat,
      personaMoods,
    });
  };

  channel
    .on('presence', { event: 'sync' }, emitPresence)
    .on('presence', { event: 'join' }, emitPresence)
    .on('presence', { event: 'leave' }, emitPresence)
    .on('broadcast', { event: 'typing' }, (msg) => {
      const p = msg?.payload as { persona?: PersonaId; isTyping?: boolean } | undefined;
      if (p?.persona) {
        callbacks.onTyping(p.persona, Boolean(p.isTyping));
      }
    })
    .on('broadcast', { event: 'nudge' }, (msg) => {
      const p = msg?.payload as { persona?: PersonaId; text?: string } | undefined;
      if (p?.persona && p.text) {
        callbacks.onNudge(p.persona, p.text);
      }
    })
    .on('broadcast', { event: 'message_sync' }, (msg) => {
      const evt = msg?.payload as ChatBroadcastSyncEvent | undefined;
      if (evt && evt.type) {
        callbacks.onMessageSync(evt);
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void channel.track({
          persona: initialPersona,
          inChatOpen: currentInChatOpen,
          mood: currentMood,
          onlineAt: Date.now(),
        });
      }
    });

  return {
    updatePresence: async (persona, inChatOpen, mood) => {
      currentPersona = persona;
      currentInChatOpen = inChatOpen;
      if (mood !== undefined) {
        currentMood = mood;
      }
      await channel.track({
        persona,
        inChatOpen,
        mood: currentMood,
        onlineAt: Date.now(),
      });
    },
    sendTyping: async (persona, isTyping) => {
      await channel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { persona, isTyping },
      });
    },
    sendNudge: async (persona, text) => {
      await channel.send({
        type: 'broadcast',
        event: 'nudge',
        payload: { persona, text },
      });
    },
    sendMessageSync: async (event) => {
      await channel.send({
        type: 'broadcast',
        event: 'message_sync',
        payload: event,
      });
    },
    unsubscribe: () => {
      client.removeChannel(channel);
    },
  };
}

export interface GeminiHistoryTurn {
  role: 'user' | 'model';
  author?: string;
  text: string;
}

export interface GeminiInlineImageInput {
  mimeType: string;
  dataBase64: string;
}

export async function askGeminiChatDb(
  spaceId: string,
  passcodeHash: string,
  params: {
    prompt: string;
    senderName: string;
    partnerAName: string;
    partnerBName: string;
    history?: GeminiHistoryTurn[];
    images?: GeminiInlineImageInput[];
    responseMimeType?: 'application/json' | 'text/plain';
    responseSchema?: Record<string, unknown>;
    systemInstructionOverride?: string;
  },
): Promise<{ reply: string; model: string }> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/gemini-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      'x-passcode-hash': passcodeHash,
    },
    body: JSON.stringify({
      spaceId,
      prompt: params.prompt,
      senderName: params.senderName,
      partnerAName: params.partnerAName,
      partnerBName: params.partnerBName,
      history: params.history ?? [],
      ...(params.images && params.images.length > 0 ? { images: params.images } : {}),
      ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
      ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
      ...(params.systemInstructionOverride
        ? { systemInstructionOverride: params.systemInstructionOverride }
        : {}),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    reply?: string;
    model?: string;
    error?: string;
  };

  if (!response.ok || !data.reply) {
    throw new Error(data.error || `Không kết nối được Gemini AI (${response.status}).`);
  }

  return {
    reply: data.reply,
    model: data.model ?? 'gemini-3.8-flash',
  };
}

async function mutateSpaceJsonColumnDb<T>(
  spaceId: string,
  passcodeHash: string,
  column: 'theme_config' | 'music_config',
  updater: (current: T) => T,
): Promise<void> {
  const client = getSupabaseClient(passcodeHash);
  const { data: row, error: fetchErr } = await client
    .from('couple_spaces')
    .select(column)
    .eq('id', spaceId)
    .single();

  if (fetchErr) {
    throw new Error(fetchErr.message);
  }

  const current = ((row as Record<string, unknown> | null)?.[column] ?? {}) as T;
  const next = updater(current);
  await updateCoupleSpaceDb(spaceId, passcodeHash, {
    [column]: next,
  });
}

export async function updateThemeFieldsDb(
  spaceId: string,
  passcodeHash: string,
  patch: Partial<ThemeConfig>,
): Promise<void> {
  await mutateSpaceJsonColumnDb<ThemeConfig>(spaceId, passcodeHash, 'theme_config', (cur) => ({
    ...cur,
    ...patch,
    ...(patch.chatCustomization
      ? {
          chatCustomization: {
            ...(cur.chatCustomization ?? {}),
            ...patch.chatCustomization,
            nicknames: {
              ...(cur.chatCustomization?.nicknames ?? {}),
              ...(patch.chatCustomization.nicknames ?? {}),
            },
          },
        }
      : {}),
  }));
}

export async function updateMusicFieldsDb(
  spaceId: string,
  passcodeHash: string,
  patch: Partial<MusicConfig>,
): Promise<void> {
  await mutateSpaceJsonColumnDb<MusicConfig>(spaceId, passcodeHash, 'music_config', (cur) => ({
    ...cur,
    ...patch,
  }));
}

export async function saveDeepTalkEntryDb(
  spaceId: string,
  passcodeHash: string,
  entry: DailyDeepTalkEntry,
): Promise<void> {
  await mutateSpaceJsonColumnDb<ThemeConfig>(
    spaceId,
    passcodeHash,
    'theme_config',
    (currentTheme) => {
      const currentMap = currentTheme.deepTalkByDate ?? {};
      const merged = mergeDeepTalkEntry(currentMap[entry.date], entry);
      return {
        ...currentTheme,
        deepTalkByDate: pruneDeepTalkByDate({
          ...currentMap,
          [entry.date]: merged,
        }),
      };
    },
  );
}

export async function saveDeepTalkReminderConfigDb(
  spaceId: string,
  passcodeHash: string,
  patch: Partial<DeepTalkReminderConfig>,
): Promise<void> {
  await mutateSpaceJsonColumnDb<ThemeConfig>(
    spaceId,
    passcodeHash,
    'theme_config',
    (currentTheme) => {
      const prev = currentTheme.deepTalkReminder ?? {
        enabled: false,
        time: '20:30',
        onlyIfUnanswered: true,
        timezoneOffsetMinutes: 420,
      };
      return {
        ...currentTheme,
        deepTalkReminder: {
          ...prev,
          ...patch,
        },
      };
    },
  );
}

export async function saveDatePlansDb(
  spaceId: string,
  passcodeHash: string,
  datePlans: DatePlanItem[],
): Promise<void> {
  await mutateSpaceJsonColumnDb<ThemeConfig>(
    spaceId,
    passcodeHash,
    'theme_config',
    (currentTheme) => ({
      ...currentTheme,
      datePlans,
    }),
  );
}
