import { useRef } from 'react';
import {
  Clock,
  Download,
  Flame,
  Heart,
  Music2,
  Play,
  RotateCcw,
  Trophy,
  Upload,
} from 'lucide-react';
import { STAGE_MAP, STAGES } from '../data/stages';
import type { MediaKind, Song, UserProgress } from '../types';
import { buildBackupPayload, computeActiveStreak } from '../utils/storage';

interface ProgressViewProps {
  songs: Song[];
  progress: UserProgress;
  onPlaySong: (songId: number, queue: number[], kind?: MediaKind) => void;
  onToggleFavorite: (songId: number) => void;
  onImportBackupText: (rawText: string) => void;
  onResetProgress: () => void;
}

export function ProgressView({
  songs,
  progress,
  onPlaySong,
  onToggleFavorite,
  onImportBackupText,
  onResetProgress,
}: ProgressViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const songById = new Map(songs.map((s) => [s.id, s]));

  const uniqueListened = songs.filter((s) => (progress.playCounts[s.id] ?? 0) > 0).length;
  const zhSongs = songs.filter((s) => s.lang === 'zh');
  const enSongs = songs.filter((s) => s.lang === 'en');
  const zhListened = zhSongs.filter((s) => (progress.playCounts[s.id] ?? 0) > 0).length;
  const enListened = enSongs.filter((s) => (progress.playCounts[s.id] ?? 0) > 0).length;
  const totalPlays = Object.values(progress.playCounts).reduce((sum, n) => sum + (n || 0), 0);
  const streak = computeActiveStreak(progress.activeDates);

  const favoriteSongs = progress.favorites
    .map((id) => songById.get(id))
    .filter((s): s is Song => Boolean(s));

  const recentSongs = Object.entries(progress.lastPlayedAt)
    .sort(([, a], [, b]) => b.localeCompare(a))
    .slice(0, 12)
    .map(([idStr, iso]) => ({
      song: songById.get(Number(idStr)),
      iso,
    }))
    .filter((item): item is { song: Song; iso: string } => Boolean(item.song));

  const handleExport = () => {
    const payload = buildBackupPayload(progress);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kids-song-hub-backup-${progress.dailyPlan.date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackupText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">已解锁曲目</span>
            <Music2 className="h-4 w-4 text-amberWarm" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-ink">
            {uniqueListened} <span className="text-sm font-semibold text-muted">/ {songs.length}</span>
          </div>
          <div className="mt-1 text-[11px] font-semibold text-muted">
            中文 {zhListened}/{zhSongs.length} · 英文 {enListened}/{enSongs.length}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">累计听读次数</span>
            <Trophy className="h-4 w-4 text-mint" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-ink">
            {totalPlays} <span className="text-sm font-semibold text-muted">次</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">我的收藏</span>
            <Heart className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-ink">
            {favoriteSongs.length} <span className="text-sm font-semibold text-muted">首</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">连续打卡</span>
            <Flame className="h-4 w-4 text-coral" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-ink">
            {streak} <span className="text-sm font-semibold text-muted">天</span>
          </div>
        </div>
      </section>

      {/* 8-Stage Progress */}
      <section className="rounded-3xl border border-amber-900/10 bg-white p-5 shadow-card">
        <h3 className="text-base font-extrabold text-ink">8 大教学阶段进度</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {STAGES.map((stage) => {
            const list = songs.filter((s) => s.stageId === stage.id);
            const done = list.filter((s) => (progress.playCounts[s.id] ?? 0) > 0).length;
            const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
            return (
              <div key={stage.id} className="rounded-2xl bg-paper p-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-ink">
                    {stage.emoji} {stage.nameZh}
                    <span className="ml-1.5 font-medium text-muted">{stage.trackRange}</span>
                  </span>
                  <span className="text-muted">
                    {done} / {list.length} ({pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-amber-900/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: stage.accentHex }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Favorites */}
      <section className="rounded-3xl border border-amber-900/10 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-ink">
            收藏歌单（{favoriteSongs.length} 首）
          </h3>
          {favoriteSongs.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPlaySong(
                  favoriteSongs[0].id,
                  favoriteSongs.map((s) => s.id),
                  'audio'
                )
              }
              className="flex items-center gap-1.5 rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-rose-600"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>连播全部收藏</span>
            </button>
          )}
        </div>

        {favoriteSongs.length === 0 ? (
          <p className="mt-4 text-center text-xs text-muted">
            还没有收藏儿歌哦，在曲库或播放台点击爱心即可加入。
          </p>
        ) : (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {favoriteSongs.map((song) => {
              const stage = STAGE_MAP[song.stageId];
              return (
                <div
                  key={song.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-amber-900/5 bg-paper px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onPlaySong(
                        song.id,
                        favoriteSongs.map((s) => s.id),
                        'audio'
                      )
                    }
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white"
                      style={{ backgroundColor: stage.accentHex }}
                    >
                      {song.code}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-ink">{song.titleZh}</div>
                      <div className="truncate text-[11px] text-muted">{song.titleEn}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(song.id)}
                    className="rounded-full p-1.5 text-rose-500 hover:bg-rose-50"
                    title="取消收藏"
                  >
                    <Heart className="h-4 w-4 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Played */}
      {recentSongs.length > 0 && (
        <section className="rounded-3xl border border-amber-900/10 bg-white p-5 shadow-card">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-skySoft" />
            <h3 className="text-base font-extrabold text-ink">最近播放</h3>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentSongs.map(({ song, iso }) => (
              <button
                key={song.id}
                type="button"
                onClick={() =>
                  onPlaySong(
                    song.id,
                    recentSongs.map((r) => r.song.id),
                    'audio'
                  )
                }
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-900/5 bg-paper px-3 py-2 text-left transition hover:bg-cream/60"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-ink">
                    {song.code} {song.titleZh}
                  </div>
                  <div className="truncate text-[11px] text-muted">
                    {new Date(iso).toLocaleString('zh-CN', {
                      month: 'numeric',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · 共 {progress.playCounts[song.id] ?? 1} 次
                  </div>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-coral" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Backup & Restore */}
      <section className="rounded-3xl border border-amber-900/10 bg-cream/60 p-5 shadow-card">
        <h3 className="text-base font-extrabold text-ink">数据备份与恢复（本地存储）</h3>
        <p className="mt-1 text-xs text-muted">
          所有收藏、听歌进度、今日推荐和配置都保存在当前浏览器本地（无需账号、零月费）。换设备或清理浏览器前可一键导出 JSON 备份。
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-ink/90"
          >
            <Download className="h-4 w-4" />
            <span>导出 JSON 备份</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-full border border-amber-900/15 bg-white px-4 py-2 text-xs font-bold text-ink shadow-sm hover:bg-paper"
          >
            <Upload className="h-4 w-4" />
            <span>导入 JSON 恢复</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />

          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定要清空当前浏览器里的收藏和听歌记录吗？建议先导出备份。')) {
                onResetProgress();
              }
            }}
            className="flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置本地数据</span>
          </button>
        </div>
      </section>
    </div>
  );
}
