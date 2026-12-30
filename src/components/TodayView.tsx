import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Heart,
  Play,
  RefreshCw,
  Sparkles,
  Video,
} from 'lucide-react';
import { STAGE_MAP } from '../data/stages';
import type { DailyPlanState, LangFilter, MediaKind, Song, TrackMediaBinding } from '../types';

interface TodayViewProps {
  songs: Song[];
  langFilter: LangFilter;
  dailyPlan: DailyPlanState;
  completedTodayIds: number[];
  favorites: number[];
  bindings: Record<number, TrackMediaBinding>;
  currentSongId: number | null;
  isPlaying: boolean;
  onPlaySong: (songId: number, queue: number[], kind?: MediaKind) => void;
  onToggleFavorite: (songId: number) => void;
  onToggleCompletedToday: (songId: number) => void;
  onRefreshToday: () => void;
  onChangeDailyTarget: (target: number) => void;
  onOpenSourceModal: () => void;
  hasRealMedia: boolean;
}

const TARGET_OPTIONS = [4, 6, 8, 10];

export function TodayView({
  songs,
  langFilter,
  dailyPlan,
  completedTodayIds,
  favorites,
  bindings,
  currentSongId,
  isPlaying,
  onPlaySong,
  onToggleFavorite,
  onToggleCompletedToday,
  onRefreshToday,
  onChangeDailyTarget,
  onOpenSourceModal,
  hasRealMedia,
}: TodayViewProps) {
  const songById = new Map(songs.map((s) => [s.id, s]));
  const favSet = new Set(favorites);
  const doneSet = new Set(completedTodayIds);

  const carryOverSongs = dailyPlan.carryOverIds
    .map((id) => songById.get(id))
    .filter((s): s is Song => Boolean(s));
  const todaySongs = dailyPlan.todayIds
    .map((id) => songById.get(id))
    .filter((s): s is Song => Boolean(s));

  const allQueue = [...carryOverSongs.map((s) => s.id), ...todaySongs.map((s) => s.id)];
  const totalTasks = allQueue.length;
  const completedTasks = allQueue.filter((id) => doneSet.has(id)).length;
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Hero Daily Progress Card */}
      <section className="overflow-hidden rounded-3xl border border-amber-900/10 bg-gradient-to-br from-amber-100/90 via-cream to-orange-50 p-5 shadow-soft sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-amber-800 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-amberWarm" />
              <span>
                {dailyPlan.date} ·{' '}
                {langFilter === 'zh'
                  ? '中文儿歌计划'
                  : langFilter === 'en'
                    ? '英文儿歌计划'
                    : '中英双语熏听计划'}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              今日要听：{completedTasks} / {totalTasks} 首
            </h2>
            <p className="text-sm text-muted">
              {carryOverSongs.length > 0
                ? `有 ${carryOverSongs.length} 首昨日未听完的儿歌已自动顺延到今日，标红提醒哦。`
                : completedTasks === totalTasks && totalTasks > 0
                  ? '太棒啦！今天的儿歌任务已全部完成！'
                  : '按日期种子稳定生成，刷新页面也不会变空。点击任意歌曲即可开始听读。'}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const firstPending = allQueue.find((id) => !doneSet.has(id)) ?? allQueue[0];
                  if (firstPending !== undefined) {
                    onPlaySong(firstPending, allQueue, 'audio');
                  }
                }}
                className="flex items-center gap-2 rounded-full bg-coral px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-coral/90"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>一键连播今日任务</span>
              </button>
              <button
                type="button"
                onClick={onRefreshToday}
                className="flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-white/90 px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-white"
              >
                <RefreshCw className="h-4 w-4" />
                <span>换一批</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>每日推荐数：</span>
              {TARGET_OPTIONS.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => onChangeDailyTarget(num)}
                  className={`rounded-full px-2.5 py-0.5 font-bold transition ${
                    dailyPlan.dailyTarget === num
                      ? 'bg-ink text-white'
                      : 'bg-white/70 text-muted hover:bg-white hover:text-ink'
                  }`}
                >
                  {num}首
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5">
          <div className="h-3 w-full overflow-hidden rounded-full bg-white/80 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amberWarm to-coral transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Tip banner when no real media is bound yet */}
        {!hasRealMedia && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/60 bg-white/75 px-4 py-2.5 text-xs text-amber-900">
            <span>
              当前为 <strong>演示朗读模式</strong>（内置 60 首中文儿歌拼音歌词 + 99 首英文儿歌中英歌词，开箱即读）。若要播放自己的 MP3/MP4/PDF 或联动小爱音箱：
            </span>
            <button
              type="button"
              onClick={onOpenSourceModal}
              className="font-bold text-coral underline underline-offset-2 hover:text-coral/80"
            >
              挂载本地文件夹 / NAS / 网盘源
            </button>
          </div>
        )}
      </section>

      {/* Carry-over Section (Yesterday Unfinished) */}
      {carryOverSongs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-rose-500" />
            <h3 className="text-base font-extrabold text-rose-700 sm:text-lg">
              昨日未完顺延（{carryOverSongs.length} 首）
            </h3>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              优先听完
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {carryOverSongs.map((song) => {
              const stage = STAGE_MAP[song.stageId];
              const isDone = doneSet.has(song.id);
              const isCurrent = currentSongId === song.id;
              const binding = bindings[song.id];
              return (
                <article
                  key={song.id}
                  className={`group rounded-2xl border-2 p-4 transition ${
                    isDone
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-rose-300 bg-rose-50/80 shadow-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500 text-xs font-extrabold text-white">
                        {song.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-block rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          昨日未完顺延
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            song.lang === 'zh'
                              ? 'bg-coral/15 text-coral'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {song.lang === 'zh' ? '中文' : 'EN'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCompletedToday(song.id)}
                      className="text-muted transition hover:text-emerald-600"
                      title={isDone ? '取消已完成' : '标记为已听完'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-rose-400" />
                      )}
                    </button>
                  </div>

                  <div className="mt-2.5">
                    <h4 className="text-base font-extrabold text-ink">{song.titleZh}</h4>
                    <p className="text-xs font-medium text-muted">{song.titleEn}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${stage.badgeBg} ${stage.badgeText}`}
                    >
                      {stage.emoji} {stage.nameZh}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(song.id)}
                        className="rounded-full p-1.5 text-muted hover:bg-white hover:text-rose-500"
                        title="收藏"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            favSet.has(song.id) ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlaySong(song.id, allQueue, 'video')}
                        className="rounded-full bg-white p-1.5 text-ink/70 shadow-sm hover:text-coral"
                        title={binding?.videoUrl ? '视频播放' : '展开播放台'}
                      >
                        <Video className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlaySong(song.id, allQueue, 'audio')}
                        className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-sm ${
                          isCurrent && isPlaying ? 'bg-mint' : 'bg-rose-500 hover:bg-rose-600'
                        }`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{isCurrent && isPlaying ? '播放中' : '听读'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Today's Recommendations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-ink sm:text-lg">
            今日精选推荐（{todaySongs.length} 首）
          </h3>
          <span className="text-xs text-muted">听满 80% 或播完自动打卡</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {todaySongs.map((song) => {
            const stage = STAGE_MAP[song.stageId];
            const isDone = doneSet.has(song.id);
            const isCurrent = currentSongId === song.id;
            const binding = bindings[song.id];
            return (
              <article
                key={song.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-soft ${
                  isCurrent
                    ? 'border-coral/50 bg-cream/70 shadow-soft'
                    : isDone
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-amber-900/10 bg-white shadow-card'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-sm"
                        style={{ backgroundColor: stage.accentHex }}
                      >
                        {song.code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${stage.badgeBg} ${stage.badgeText}`}
                      >
                        {stage.emoji} {stage.nameZh}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          song.lang === 'zh'
                            ? 'bg-coral/15 text-coral'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {song.lang === 'zh' ? '中文' : 'EN'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCompletedToday(song.id)}
                      className="rounded-full p-1 text-muted transition hover:bg-emerald-50 hover:text-emerald-600"
                      title={isDone ? '取消已完成' : '手动打卡完成'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3">
                    <h4 className="text-base font-extrabold text-ink">{song.titleZh}</h4>
                    <p className="mt-0.5 text-xs font-medium text-muted">{song.titleEn}</p>
                    <p className="mt-2 line-clamp-1 text-xs italic text-ink/60">
                      “{song.lang === 'zh' ? song.lyrics[0]?.zh : song.lyrics[0]?.en}”
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-amber-900/5 pt-3">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-muted">
                    <span>{song.durationHint}</span>
                    {binding?.audioUrl && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        音频
                      </span>
                    )}
                    {binding?.videoUrl && (
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                        视频
                      </span>
                    )}
                    {(binding?.lyricsBilingualUrl || binding?.lyricsEnglishUrl) && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        PDF
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(song.id)}
                      className="rounded-full p-1.5 text-muted hover:bg-rose-50 hover:text-rose-500"
                      title={favSet.has(song.id) ? '取消收藏' : '加入收藏'}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          favSet.has(song.id) ? 'fill-rose-500 text-rose-500' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlaySong(song.id, allQueue, 'video')}
                      className="rounded-full bg-cream p-1.5 text-ink/70 hover:bg-amber-200/70 hover:text-ink"
                      title="打开视频模式"
                    >
                      <Video className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlaySong(song.id, allQueue, 'audio')}
                      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-sm transition ${
                        isCurrent && isPlaying ? 'bg-mint' : 'bg-coral hover:bg-coral/90'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{isCurrent && isPlaying ? '播放中' : '播放'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
