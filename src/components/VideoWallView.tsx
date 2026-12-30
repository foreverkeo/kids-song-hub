import { useMemo, useState } from 'react';
import { Heart, Search, X } from 'lucide-react';
import { STAGE_MAP, STAGES } from '../data/stages';
import type { MediaKind, Song, StageId, TrackMediaBinding } from '../types';
import { matchSongQuery } from './AudioListView';
import { VideoThumb } from './VideoThumb';

interface VideoWallViewProps {
  songs: Song[];
  groupedByStage: boolean;
  bindings: Record<number, TrackMediaBinding>;
  favorites: number[];
  playCounts: Record<number, number>;
  currentSongId: number | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onPlaySong: (songId: number, queue: number[], kind: MediaKind) => void;
  onToggleFavorite: (songId: number) => void;
}

export function VideoWallView({
  songs,
  groupedByStage,
  bindings,
  favorites,
  playCounts,
  currentSongId,
  searchQuery,
  onSearchChange,
  onPlaySong,
  onToggleFavorite,
}: VideoWallViewProps) {
  const [selectedStage, setSelectedStage] = useState<StageId | 'all'>('all');
  const favSet = useMemo(() => new Set(favorites), [favorites]);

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
      {/* Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              groupedByStage
                ? '在分级视频库中搜索中文、英文、拼音或序号'
                : '搜索视频墙：输入中文名、英文名或序号（如 小兔子乖乖、C41、77）'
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

        <div className="flex items-center justify-between gap-2 text-xs text-muted sm:justify-end">
          <span>懒加载首帧封面</span>
          <span className="rounded-full bg-cream px-2.5 py-1 font-bold text-ink">
            {filteredSongs.length} / {songs.length}
          </span>
        </div>
      </div>

      {/* Stage Filter Pills for 分级视频 */}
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
            全部 8 阶视频 ({songs.length})
          </button>
          {STAGES.map((stage) => {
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
                {stage.emoji} {stage.nameZh} ({stage.trackRange})
              </button>
            );
          })}
        </div>
      )}

      {/* Video Card Grid */}
      {filteredSongs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-amber-900/20 bg-white/70 px-6 py-12 text-center">
          <p className="text-sm font-bold text-ink">没有找到匹配的视频卡片</p>
          <p className="mt-1 text-xs text-muted">请尝试清空搜索词或切换其他教学阶段。</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredSongs.map((song) => {
            const stage = STAGE_MAP[song.stageId];
            const binding = bindings[song.id];
            const isCurrent = currentSongId === song.id;
            const isFav = favSet.has(song.id);
            const plays = playCounts[song.id] ?? 0;

            return (
              <article
                key={song.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-0.5 hover:shadow-soft ${
                  isCurrent ? 'border-coral shadow-soft' : 'border-amber-900/10 shadow-card'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlaySong(song.id, queueIds, 'video')}
                  className="w-full text-left"
                >
                  <VideoThumb
                    song={song}
                    stage={stage}
                    videoUrl={binding?.videoUrl}
                    isCurrent={isCurrent}
                  />
                </button>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <button
                    type="button"
                    onClick={() => onPlaySong(song.id, queueIds, 'video')}
                    className="text-left"
                  >
                    <h4 className="line-clamp-1 text-sm font-extrabold text-ink">
                      {song.titleZh}
                    </h4>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted">{song.titleEn}</p>
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          song.lang === 'zh'
                            ? 'bg-coral/15 text-coral'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {song.lang === 'zh' ? '中' : 'EN'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${stage.badgeBg} ${stage.badgeText}`}
                      >
                        {stage.nameZh}
                      </span>
                      {plays > 0 && (
                        <span className="text-[10px] font-semibold text-mint">{plays}次</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(song.id)}
                      className="rounded-full p-1 text-muted hover:bg-rose-50 hover:text-rose-500"
                      title={isFav ? '取消收藏' : '加入收藏'}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
