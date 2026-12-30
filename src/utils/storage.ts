import type {
  BackupPayload,
  DailyPlanState,
  LangFilter,
  RemoteMediaConfig,
  Song,
  UserProgress,
  XiaoAiConfig,
} from '../types';

export const STORAGE_KEY = 'kids_song_hub_v1';

export const DEFAULT_REMOTE_CONFIG: RemoteMediaConfig = {
  baseUrl: '',
  audioPattern: 'audio/{code}.mp3',
  videoPattern: 'video/{code}.mp4',
  lyricsBiPattern: 'lyrics/{code}-bilingual.pdf',
  lyricsEnPattern: 'lyrics/{code}-en.pdf',
};

export const DEFAULT_XIAOAI_CONFIG: XiaoAiConfig = {
  enabled: false,
  serverUrl: '',
  deviceId: '',
  mode: 'playurl',
};

export function getTodayDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickDailyRecommendations(
  songs: Song[],
  dateStr: string,
  target: number,
  excludeIds: Set<number>,
  playCounts: Record<number, number>,
  refreshSeed = 0,
  langFilter: LangFilter = 'all'
): number[] {
  const scoped =
    langFilter === 'all' ? songs : songs.filter((s) => s.lang === langFilter);
  const count = Math.max(1, Math.min(target, scoped.length || songs.length));
  const pool = scoped.filter((s) => !excludeIds.has(s.id));
  const candidates = pool.length >= count ? pool : scoped.length > 0 ? scoped : songs;

  const rng = mulberry32(hashString(`${dateStr}::${langFilter}::${refreshSeed}`));
  const scoreAndSort = (list: Song[]) =>
    list
      .map((song) => ({
        id: song.id,
        score: (playCounts[song.id] ?? 0) * 0.35 + rng(),
      }))
      .sort((a, b) => a.score - b.score)
      .map((item) => item.id);

  // When showing both languages, balance Chinese & English picks nicely
  if (langFilter === 'all') {
    const zhCandidates = scoreAndSort(candidates.filter((s) => s.lang === 'zh'));
    const enCandidates = scoreAndSort(candidates.filter((s) => s.lang === 'en'));
    if (zhCandidates.length > 0 && enCandidates.length > 0) {
      const picked: number[] = [];
      let zi = 0;
      let ei = 0;
      while (picked.length < count && (zi < zhCandidates.length || ei < enCandidates.length)) {
        if (picked.length % 2 === 0 && zi < zhCandidates.length) {
          picked.push(zhCandidates[zi++]);
        } else if (ei < enCandidates.length) {
          picked.push(enCandidates[ei++]);
        } else if (zi < zhCandidates.length) {
          picked.push(zhCandidates[zi++]);
        }
      }
      return picked;
    }
  }

  return scoreAndSort(candidates).slice(0, count);
}

export function createInitialDailyPlan(
  songs: Song[],
  dateStr: string,
  dailyTarget = 6,
  langFilter: LangFilter = 'all'
): DailyPlanState {
  const todayIds = pickDailyRecommendations(
    songs,
    dateStr,
    dailyTarget,
    new Set(),
    {},
    0,
    langFilter
  );
  return {
    date: dateStr,
    dailyTarget,
    refreshSeed: 0,
    todayIds,
    carryOverIds: [],
    langFilter,
  };
}

export function createInitialProgress(songs: Song[]): UserProgress {
  const today = getTodayDateStr();
  return {
    favorites: [1, 14, 27, 49, 101, 132, 140, 141],
    playCounts: {},
    lastPlayedAt: {},
    completedDates: {},
    activeDates: [],
    dailyPlan: createInitialDailyPlan(songs, today, 6, 'all'),
    remoteConfig: { ...DEFAULT_REMOTE_CONFIG },
    xiaoAiConfig: { ...DEFAULT_XIAOAI_CONFIG },
    lastMediaSource: 'demo',
    lastManifestUrl: '',
  };
}

/**
 * Reconciles daily plan state against today's date.
 * - Fixes Article Pitfall #3: if cached todayIds is empty or invalid, recomputes deterministically.
 * - Carries over unfinished tracks from the previous day into carryOverIds (red reminder section).
 */
export function reconcileDailyPlan(
  progress: UserProgress,
  songs: Song[],
  todayStr: string = getTodayDateStr()
): UserProgress {
  const validIds = new Set(songs.map((s) => s.id));
  const plan = progress.dailyPlan;

  const cleanToday = (plan?.todayIds ?? []).filter((id) => validIds.has(id));
  const cleanCarry = (plan?.carryOverIds ?? []).filter((id) => validIds.has(id));
  const target =
    typeof plan?.dailyTarget === 'number' && plan.dailyTarget >= 1 && plan.dailyTarget <= 20
      ? plan.dailyTarget
      : 6;
  const seed = typeof plan?.refreshSeed === 'number' ? plan.refreshSeed : 0;
  const langFilter: LangFilter =
    plan?.langFilter === 'zh' || plan?.langFilter === 'en' ? plan.langFilter : 'all';

  if (plan?.date === todayStr) {
    if (cleanToday.length > 0) {
      return {
        ...progress,
        dailyPlan: {
          date: todayStr,
          dailyTarget: target,
          refreshSeed: seed,
          todayIds: cleanToday,
          carryOverIds: cleanCarry.filter((id) => !cleanToday.includes(id)),
          langFilter,
        },
      };
    }
    // Cached state had an empty todayIds — deterministically recompute!
    const recomputed = pickDailyRecommendations(
      songs,
      todayStr,
      target,
      new Set(cleanCarry),
      progress.playCounts,
      seed,
      langFilter
    );
    return {
      ...progress,
      dailyPlan: {
        date: todayStr,
        dailyTarget: target,
        refreshSeed: seed,
        todayIds: recomputed,
        carryOverIds: cleanCarry,
        langFilter,
      },
    };
  }

  // Date rolled over: collect previous unfinished items into carryOverIds
  const prevDate = plan?.date ?? '';
  const prevCompleted = new Set(prevDate ? progress.completedDates[prevDate] ?? [] : []);
  const previousQueue = Array.from(new Set([...cleanCarry, ...cleanToday]));
  const newCarryOver = previousQueue.filter(
    (id) => validIds.has(id) && !prevCompleted.has(id)
  );

  const nextToday = pickDailyRecommendations(
    songs,
    todayStr,
    target,
    new Set(newCarryOver),
    progress.playCounts,
    0,
    langFilter
  );

  return {
    ...progress,
    dailyPlan: {
      date: todayStr,
      dailyTarget: target,
      refreshSeed: 0,
      todayIds: nextToday,
      carryOverIds: newCarryOver,
      langFilter,
    },
  };
}

export function loadProgress(songs: Song[]): UserProgress {
  const fallback = createInitialProgress(songs);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveProgress(fallback);
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const merged: UserProgress = {
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((n): n is number => typeof n === 'number')
        : fallback.favorites,
      playCounts:
        parsed.playCounts && typeof parsed.playCounts === 'object'
          ? parsed.playCounts
          : {},
      lastPlayedAt:
        parsed.lastPlayedAt && typeof parsed.lastPlayedAt === 'object'
          ? parsed.lastPlayedAt
          : {},
      completedDates:
        parsed.completedDates && typeof parsed.completedDates === 'object'
          ? parsed.completedDates
          : {},
      activeDates: Array.isArray(parsed.activeDates)
        ? parsed.activeDates.filter((d): d is string => typeof d === 'string')
        : [],
      dailyPlan: parsed.dailyPlan ?? fallback.dailyPlan,
      remoteConfig: {
        ...DEFAULT_REMOTE_CONFIG,
        ...(parsed.remoteConfig ?? {}),
      },
      xiaoAiConfig: {
        ...DEFAULT_XIAOAI_CONFIG,
        ...(parsed.xiaoAiConfig ?? {}),
      },
      lastMediaSource:
        parsed.lastMediaSource === 'local-folder' ||
        parsed.lastMediaSource === 'remote-url' ||
        parsed.lastMediaSource === 'manifest'
          ? parsed.lastMediaSource
          : 'demo',
      lastManifestUrl:
        typeof parsed.lastManifestUrl === 'string' ? parsed.lastManifestUrl : '',
    };
    const reconciled = reconcileDailyPlan(merged, songs);
    saveProgress(reconciled);
    return reconciled;
  } catch {
    saveProgress(fallback);
    return fallback;
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function buildBackupPayload(progress: UserProgress): BackupPayload {
  return {
    app: 'kids-song-hub',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
  };
}

export function parseAndValidateBackupPayload(
  rawJson: string,
  songs: Song[]
): { ok: true; progress: UserProgress } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload> & Partial<UserProgress>;
    const candidate: Partial<UserProgress> | undefined =
      parsed && parsed.app === 'kids-song-hub' && parsed.progress
        ? parsed.progress
        : parsed && Array.isArray(parsed.favorites)
          ? parsed
          : undefined;

    if (!candidate) {
      return { ok: false, error: '文件格式不匹配，请选择从「儿歌听读台」导出的 JSON 备份文件。' };
    }

    const validIds = new Set(songs.map((s) => s.id));
    const fallback = createInitialProgress(songs);

    const restored: UserProgress = {
      favorites: Array.isArray(candidate.favorites)
        ? Array.from(new Set(candidate.favorites.filter((id) => typeof id === 'number' && validIds.has(id))))
        : fallback.favorites,
      playCounts:
        candidate.playCounts && typeof candidate.playCounts === 'object'
          ? candidate.playCounts
          : {},
      lastPlayedAt:
        candidate.lastPlayedAt && typeof candidate.lastPlayedAt === 'object'
          ? candidate.lastPlayedAt
          : {},
      completedDates:
        candidate.completedDates && typeof candidate.completedDates === 'object'
          ? candidate.completedDates
          : {},
      activeDates: Array.isArray(candidate.activeDates)
        ? Array.from(new Set(candidate.activeDates.filter((d) => typeof d === 'string')))
        : [],
      dailyPlan: candidate.dailyPlan ?? fallback.dailyPlan,
      remoteConfig: {
        ...DEFAULT_REMOTE_CONFIG,
        ...(candidate.remoteConfig ?? {}),
      },
      xiaoAiConfig: {
        ...DEFAULT_XIAOAI_CONFIG,
        ...(candidate.xiaoAiConfig ?? {}),
      },
      lastMediaSource:
        candidate.lastMediaSource === 'local-folder' ||
        candidate.lastMediaSource === 'remote-url' ||
        candidate.lastMediaSource === 'manifest'
          ? candidate.lastMediaSource
          : 'demo',
      lastManifestUrl:
        typeof candidate.lastManifestUrl === 'string' ? candidate.lastManifestUrl : '',
    };

    return { ok: true, progress: reconcileDailyPlan(restored, songs) };
  } catch {
    return { ok: false, error: 'JSON 解析失败，请检查文件内容是否完整。' };
  }
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function computeActiveStreak(activeDates: string[], todayStr: string = getTodayDateStr()): number {
  if (activeDates.length === 0) return 0;
  const set = new Set(activeDates);
  const cursor = new Date(`${todayStr}T00:00:00`);
  if (!set.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
    const yesterdayStr = getTodayDateStr(cursor);
    if (!set.has(yesterdayStr)) return 0;
  }
  let streak = 0;
  while (set.has(getTodayDateStr(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
