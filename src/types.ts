export type StageId =
  | 'greetings'
  | 'body'
  | 'emotions'
  | 'daily'
  | 'cognition'
  | 'nature'
  | 'transport'
  | 'festivals';

export interface StageInfo {
  id: StageId;
  order: number;
  nameZh: string;
  nameEn: string;
  description: string;
  emoji: string;
  trackRange: string;
  badgeBg: string;
  badgeText: string;
  accentHex: string;
  cardGradient: string;
}

export type SongLang = 'en' | 'zh';

export type LangFilter = 'all' | 'zh' | 'en';

export interface LyricsLine {
  en: string;
  zh: string;
}

export interface Song {
  id: number;
  code: string;
  lang: SongLang;
  titleEn: string;
  titleZh: string;
  stageId: StageId;
  durationHint: string;
  lyrics: LyricsLine[];
  isCustom?: boolean;
}

export type PlayMode =
  | 'single-stop'
  | 'sequential'
  | 'list-loop'
  | 'single-loop'
  | 'shuffle';

export type MediaKind = 'audio' | 'video';

export type LyricsMode = 'bilingual' | 'english';

export type MediaSourceType = 'demo' | 'local-folder' | 'remote-url' | 'manifest';

export type ActiveTab =
  | 'today'
  | 'audio-lib'
  | 'video-lib'
  | 'stage-audio'
  | 'stage-video'
  | 'progress';

export interface TrackMediaBinding {
  audioUrl?: string;
  videoUrl?: string;
  lyricsBilingualUrl?: string;
  lyricsEnglishUrl?: string;
  audioFileName?: string;
  videoFileName?: string;
  lyricsBilingualName?: string;
  lyricsEnglishName?: string;
  isBlobUrl?: boolean;
}

export interface ScanAuditReport {
  sourceName: string;
  scannedAt: string;
  totalFilesScanned: number;
  audioCount: number;
  audioSizeMB: number;
  videoCount: number;
  videoSizeMB: number;
  pdfCount: number;
  pdfSizeMB: number;
  matchedTracksCount: number;
  completeFourTypeCount: number;
  customTracksCount?: number;
  missingAudioTracks: number[];
  missingVideoTracks: number[];
  unmatchedFiles: string[];
}

export interface RemoteMediaConfig {
  baseUrl: string;
  audioPattern: string;
  videoPattern: string;
  lyricsBiPattern: string;
  lyricsEnPattern: string;
}

export interface XiaoAiConfig {
  enabled: boolean;
  serverUrl: string;
  deviceId: string;
  mode: 'playurl' | 'cmd';
}

export interface DailyPlanState {
  date: string;
  dailyTarget: number;
  refreshSeed: number;
  todayIds: number[];
  carryOverIds: number[];
  langFilter?: LangFilter;
}

export interface UserProgress {
  favorites: number[];
  playCounts: Record<number, number>;
  lastPlayedAt: Record<number, string>;
  completedDates: Record<string, number[]>;
  activeDates: string[];
  dailyPlan: DailyPlanState;
  remoteConfig: RemoteMediaConfig;
  xiaoAiConfig: XiaoAiConfig;
  lastMediaSource: MediaSourceType;
  lastManifestUrl: string;
}

export interface ManifestTrackEntry {
  id?: number;
  code?: string;
  lang?: SongLang;
  titleEn?: string;
  titleZh?: string;
  stageId?: StageId;
  durationHint?: string;
  audio?: string;
  video?: string;
  lyricsBilingual?: string;
  lyricsEnglish?: string;
}

export interface MediaManifest {
  version?: number;
  generatedAt?: string;
  baseUrl?: string;
  totalTracks?: number;
  tracks: ManifestTrackEntry[];
}

export interface BackupPayload {
  app: 'kids-song-hub';
  version: number;
  exportedAt: string;
  progress: UserProgress;
}

export interface RemoteTestResult {
  url: string;
  ok: boolean;
  status?: number;
  statusText?: string;
  contentType?: string;
  contentLength?: string;
  expiryWarning?: string;
  error?: string;
  testedAt: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}
