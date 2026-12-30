import { useMemo, useState } from 'react';
import {
  FileText,
  Heart,
  Headphones,
  Play,
  Search,
  Video,
  X,
} from 'lucide-react';
import { STAGE_MAP, STAGES } from '../data/stages';
import type { MediaKind, Song, StageId, TrackMediaBinding } from '../types';

interface AudioListViewProps {
  songs: Song[];
  groupedByStage: boolean;
  bindings: Record<number, TrackMediaBinding>;
  favorites: number[];
  playCounts: Record<number, number>;
  currentSongId: number | null;
  isPlaying: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onPlaySong: (songId: number, queue: number[], kind: MediaKind) => void;
  onToggleFavorite: (songId: number) => void;
}

export function matchSongQuery(song: Song, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const unpadded = String(song.id);
  return (
    song.code.includes(q) ||
    unpadded === q ||
    song.titleZh.toLowerCase().includes(q) ||
    song.titleEn.toLowerCase().includes(q)
  );
}

export function AudioListView({
  songs,
  groupedByStage,
  bindings,
  favorites,
  playCounts,
  currentSongId,
  isPlaying,
  searchQuery,
  onSearchChange,
  onPlaySong,
  onToggleFavorite,
}: AudioListViewProps) {
  const [selectedStage, setSelectedStage] = useState<StageId | 'all'>('all');
  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const stageCounts = useMemo(() => {
    const map: Record<string, { total: number; played: number }> = {};
    STAGES.forEach((st) => {
      const list = songs.filter((s) => s.stageId === st.id);
      map[st.id] = {
        total: list.length,
        played: list.filter((s) => (playCounts[s.id] ?? 0) > 0).length,
      };
    });
    return map;
  }, [playCounts, songs]);

  const filteredSongs = useMemo(() => {
    return songs.filter((song) => {
      if (groupedByStage && selectedStage !== 'all' && song.stageId !== selectedStage) {
        return false;
      }
      return matchSongQuery(song, searchQuery);
    });
  }, [groupedByStage, searchQuery, selectedStage, songs]);

  const queueIds = useMemo(() => filteredSongs.map((s) => s.id), [filteredSongs]);

  return (
    <div className="space-y-4">
      {/* Search + Summary Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              groupedByStage
                ? '在分级曲库中搜索中文、英文、拼音或序号（如 两只老虎、C40、14）'
                : '搜索曲库：输入中文名、英文名、拼音或序号（如 两只老虎、01、C01、Shark）'
            }
            className="w-full rounded-xl border border-amber-900/10 bg-paper py-2.5 pl-10 pr-9 text-sm text-ink placeholder:text-muted/70 focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-cream hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-xs font-semibold text-muted">
            匹配 <strong className="text-ink">{filteredSongs.length}</strong> / {songs.length} 首
          </span>
          {filteredSongs.length > 0 && (
            <button
              type="button"
              onClick={() => onPlaySong(filteredSongs[0].id, queueIds, 'audio')}
              className="flex items-center gap-1.5 rounded-full bg-coral px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-coral/90"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>连播当前列表</span>
            </button>
          )}
        </div>
      </div>

      {/* Stage Filter Pills (for 分级曲库) */}
      {groupedByStage && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedStage('all')}
            className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left text-xs font-bold transition ${
              selectedStage === 'all'
                ? 'border-ink bg-ink text-white shadow-sm'
                : 'border-amber-900/10 bg-white text-muted hover:border-coral/40 hover:text-ink'
            }`}
          >
            <div>全部 8 个阶段</div>
            <div className="mt-0.5 text-[10px] opacity-80">{songs.length} 首</div>
          </button>
          {STAGES.map((stage) => {
            const stats = stageCounts[stage.id] ?? { total: 0, played: 0 };
            const active = selectedStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedStage(stage.id)}
                className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left text-xs font-bold transition ${
                  active
                    ? 'border-coral bg-cream text-ink shadow-sm'
                    : 'border-amber-900/10 bg-white text-muted hover:border-coral/40 hover:text-ink'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span>{stage.emoji}</span>
                  <span>{stage.nameZh}</span>
                </div>
                <div className="mt-0.5 text-[10px] opacity-80">
                  {stage.trackRange} · 已听 {stats.played}/{stats.total}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Stage description banner when single stage selected */}
      {groupedByStage && selectedStage !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-900/10 bg-cream/60 px-4 py-3 text-sm">
          <div>
            <span className="font-extrabold text-ink">
              {STAGE_MAP[selectedStage].emoji} 阶段 {STAGE_MAP[selectedStage].order} ·{' '}
              {STAGE_MAP[selectedStage].nameZh}
            </span>
            <span className="ml-2 text-xs text-muted">
              {STAGE_MAP[selectedStage].nameEn} — {STAGE_MAP[selectedStage].description}
            </span>
          </div>
          <span className="text-xs font-bold text-coral">
            曲目 {STAGE_MAP[selectedStage].trackRange}
          </span>
        </div>
      )}

      {/* Song Rows */}
      {filteredSongs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-amber-900/20 bg-white/70 px-6 py-12 text-center">
          <p className="text-sm font-bold text-ink">没有找到匹配的儿歌</p>
          <p className="mt-1 text-xs text-muted">可以试试清空搜索词，或输入序号（如 01、49）、英文词或中文词。</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-amber-900/10 bg-white shadow-card">
          <ul className="divide-y divide-amber-900/5">
            {filteredSongs.map((song) => {
              const stage = STAGE_MAP[song.stageId];
              const binding = bindings[song.id];
              const plays = playCounts[song.id] ?? 0;
              const isCurrent = currentSongId === song.id;
              const isFav = favSet.has(song.id);

              return (
                <li
                  key={song.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 transition hover:bg-cream/50 sm:px-5 ${
                    isCurrent ? 'bg-cream/80' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlaySong(song.id, queueIds, 'audio')}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white shadow-sm"
                      style={{ backgroundColor: isCurrent && isPlaying ? '#2BB39B' : stage.accentHex }}
                    >
                      {isCurrent && isPlaying ? '♪' : song.code}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-ink sm:text-[15px]">
                          {song.titleZh}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            song.lang === 'zh'
                              ? 'bg-coral/15 text-coral'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {song.lang === 'zh' ? '中文' : 'EN'}
                        </span>
                        {song.isCustom && (
                          <span className="rounded-full bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-700">
                            自建
                          </span>
                        )}
                        <span
                          className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline ${stage.badgeBg} ${stage.badgeText}`}
                        >
                          {stage.nameZh}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="truncate">{song.titleEn}</span>
                        <span>· {song.durationHint}</span>
                        {plays > 0 && (
                          <span className="font-semibold text-mint">已听 {plays} 次</span>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Right Media Status + Action Buttons */}
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <div className="hidden items-center gap-1 md:flex">
                      {binding?.audioUrl && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <Headphones className="h-3 w-3" />
                          音频
                        </span>
                      )}
                      {binding?.videoUrl && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                          <Video className="h-3 w-3" />
                          视频
                        </span>
                      )}
                      {(binding?.lyricsBilingualUrl || binding?.lyricsEnglishUrl) && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          <FileText className="h-3 w-3" />
                          PDF
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(song.id)}
                      className="rounded-full p-2 text-muted transition hover:bg-rose-50 hover:text-rose-500"
                      title={isFav ? '取消收藏' : '加入收藏'}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onPlaySong(song.id, queueIds, 'video')}
                      className="rounded-full bg-paper p-2 text-ink/70 transition hover:bg-amber-100 hover:text-ink"
                      title="以视频模式打开"
                    >
                      <Video className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onPlaySong(song.id, queueIds, 'audio')}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm transition ${
                        isCurrent && isPlaying
                          ? 'bg-mint hover:bg-mint/90'
                          : 'bg-coral hover:bg-coral/90'
                      }`}
                      title="播放音频"
                    >
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
