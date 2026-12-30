import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Headphones,
  Heart,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Speaker,
  Video,
  Volume2,
} from 'lucide-react';
import { STAGE_MAP } from '../data/stages';
import { PLAY_MODE_META } from '../hooks/usePlayer';
import type {
  LyricsMode,
  MediaKind,
  PlayMode,
  Song,
  TrackMediaBinding,
  XiaoAiConfig,
} from '../types';
import { formatDuration } from '../utils/storage';

interface PlayerDockProps {
  audioRef: React.RefObject<HTMLAudioElement>;
  videoRef: React.RefObject<HTMLVideoElement>;
  currentSong: Song | null;
  currentBinding?: TrackMediaBinding;
  activeMediaUrl: string;
  isUsingDemoSpeech: boolean;
  isPlaying: boolean;
  mediaKind: MediaKind;
  playMode: PlayMode;
  playbackRate: number;
  currentTime: number;
  duration: number;
  activeLyricLine: number;
  isExpanded: boolean;
  sleepTimerMinutes: number;
  isFavorite: boolean;
  xiaoAiConfig: XiaoAiConfig;
  onSetExpanded: (expanded: boolean) => void;
  onTogglePlay: () => void;
  onPlayNext: () => void;
  onPlayPrev: () => void;
  onSeekTo: (time: number) => void;
  onSwitchMediaKind: (kind: MediaKind) => void;
  onCyclePlayMode: () => void;
  onChangeRate: (rate: number) => void;
  onChangeSleepTimer: (minutes: number) => void;
  onToggleFavorite: () => void;
  onPushToXiaoAi: () => void;
  onStartFirstSong: () => void;
  onMediaTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => void;
  onMediaLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => void;
  onMediaEnded: () => void;
  onMediaError: () => void;
}

const RATE_OPTIONS = [0.75, 1, 1.25];
const SLEEP_OPTIONS = [0, 15, 30, 45];

export function PlayerDock({
  audioRef,
  videoRef,
  currentSong,
  currentBinding,
  activeMediaUrl: _activeMediaUrl,
  isUsingDemoSpeech,
  isPlaying,
  mediaKind,
  playMode,
  playbackRate,
  currentTime,
  duration,
  activeLyricLine,
  isExpanded,
  sleepTimerMinutes,
  isFavorite,
  xiaoAiConfig,
  onSetExpanded,
  onTogglePlay,
  onPlayNext,
  onPlayPrev,
  onSeekTo,
  onSwitchMediaKind,
  onCyclePlayMode,
  onChangeRate,
  onChangeSleepTimer,
  onToggleFavorite,
  onPushToXiaoAi,
  onStartFirstSong,
  onMediaTimeUpdate,
  onMediaLoadedMetadata,
  onMediaEnded,
  onMediaError,
}: PlayerDockProps) {
  const [lyricsMode, setLyricsMode] = useState<LyricsMode>('bilingual');
  const [preferTextLyrics, setPreferTextLyrics] = useState(false);

  const stage = currentSong ? STAGE_MAP[currentSong.stageId] : null;
  const pdfUrl =
    lyricsMode === 'bilingual'
      ? currentBinding?.lyricsBilingualUrl
      : currentBinding?.lyricsEnglishUrl;
  const showPdfFrame = Boolean(pdfUrl && !preferTextLyrics);

  const PlayModeIcon =
    playMode === 'single-loop'
      ? Repeat1
      : playMode === 'shuffle'
        ? Shuffle
        : Repeat;

  const progressMax = duration > 0 ? duration : 100;
  const progressValue = duration > 0 ? Math.min(currentTime, duration) : 0;

  return (
    <>
      {/* Persistent hidden audio element */}
      <audio
        ref={audioRef}
        src={mediaKind === 'audio' && currentBinding?.audioUrl ? currentBinding.audioUrl : undefined}
        preload="metadata"
        onTimeUpdate={onMediaTimeUpdate}
        onLoadedMetadata={onMediaLoadedMetadata}
        onEnded={onMediaEnded}
        onError={onMediaError}
        className="hidden"
      />

      {/* Full Expanded Player Sheet */}
      {isExpanded && currentSong && stage && (
        <div className="fixed inset-0 z-50 flex flex-col bg-ink/45 backdrop-blur-sm">
          <div className="mt-auto flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-paper shadow-2xl sm:mx-auto sm:my-auto sm:max-h-[90vh] sm:max-w-5xl sm:rounded-3xl">
            {/* Sheet Header */}
            <div className="flex items-center justify-between border-b border-amber-900/10 bg-white/80 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white"
                  style={{ backgroundColor: stage.accentHex }}
                >
                  {currentSong.code}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-extrabold text-ink">
                    {currentSong.titleZh}
                  </h3>
                  <p className="truncate text-xs text-muted">
                    {currentSong.titleEn} · {stage.emoji} {stage.nameZh}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Audio / Video Toggle */}
                <div className="flex rounded-full bg-cream p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => onSwitchMediaKind('audio')}
                    className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
                      mediaKind === 'audio' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>音频</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchMediaKind('video')}
                    className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
                      mediaKind === 'video' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>视频</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSetExpanded(false)}
                  className="rounded-full bg-white p-2 text-muted shadow-sm hover:bg-cream hover:text-ink"
                  title="收起播放台"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Sheet Body */}
            <div className="grid flex-1 gap-5 overflow-y-auto p-4 sm:p-6 lg:grid-cols-12">
              {/* Left: Media / Cover + Controls */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                {/* Video or Warm Cover Card */}
                {mediaKind === 'video' && currentBinding?.videoUrl ? (
                  <div className="overflow-hidden rounded-2xl bg-black shadow-soft">
                    <video
                      ref={videoRef}
                      src={currentBinding.videoUrl}
                      controls
                      playsInline
                      onTimeUpdate={onMediaTimeUpdate}
                      onLoadedMetadata={onMediaLoadedMetadata}
                      onEnded={onMediaEnded}
                      onError={onMediaError}
                      className="aspect-video w-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className={`flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${stage.cardGradient} p-6 text-center shadow-soft`}
                  >
                    <span className="text-6xl drop-shadow-sm">{stage.emoji}</span>
                    <p className="mt-3 text-lg font-extrabold text-ink">{currentSong.titleZh}</p>
                    <p className="mt-0.5 text-sm font-medium text-muted">{currentSong.titleEn}</p>
                    <span className="mt-3 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-ink/75">
                      {isUsingDemoSpeech
                        ? currentSong.lang === 'zh'
                          ? '🔊 内置中文朗读演示（挂载素材源后自动播 MP3/MP4）'
                          : '🔊 内置英语朗读演示（挂载素材源后自动播 MP3/MP4）'
                        : mediaKind === 'video' && !currentBinding?.videoUrl
                          ? '该曲目暂未绑定 MP4 视频，当前以音频播放'
                          : `正在播放：${currentBinding?.audioFileName || currentSong.titleZh}`}
                    </span>
                  </div>
                )}

                {/* Progress Scrubber */}
                <div className="space-y-1.5">
                  <input
                    type="range"
                    min={0}
                    max={progressMax}
                    step={0.5}
                    value={progressValue}
                    onChange={(e) => onSeekTo(Number(e.target.value))}
                    className="warm-slider w-full"
                  />
                  <div className="flex justify-between text-xs font-semibold text-muted">
                    <span>{formatDuration(currentTime)}</span>
                    <span>
                      {duration > 0 ? formatDuration(duration) : currentSong.durationHint}
                    </span>
                  </div>
                </div>

                {/* Main Transport Buttons */}
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={onCyclePlayMode}
                    className="flex flex-col items-center rounded-xl px-2 py-1 text-muted hover:bg-cream hover:text-ink"
                    title={`切换播放模式：当前为${PLAY_MODE_META[playMode].label}`}
                  >
                    <PlayModeIcon className="h-5 w-5" />
                    <span className="mt-0.5 text-[10px] font-bold">
                      {PLAY_MODE_META[playMode].short}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onPlayPrev}
                    className="rounded-full bg-white p-3 text-ink shadow-card hover:bg-cream"
                    title="上一首"
                  >
                    <SkipBack className="h-5 w-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-coral text-white shadow-lg transition hover:scale-105 hover:bg-coral/90"
                    title={isPlaying ? '暂停' : '播放'}
                  >
                    {isPlaying ? (
                      <Pause className="h-7 w-7 fill-current" />
                    ) : (
                      <Play className="ml-1 h-7 w-7 fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onPlayNext}
                    className="rounded-full bg-white p-3 text-ink shadow-card hover:bg-cream"
                    title="下一首"
                  >
                    <SkipForward className="h-5 w-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={onToggleFavorite}
                    className="flex flex-col items-center rounded-xl px-2 py-1 text-muted hover:bg-rose-50 hover:text-rose-500"
                    title={isFavorite ? '取消收藏' : '加入收藏'}
                  >
                    <Heart className={`h-5 w-5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
                    <span className="mt-0.5 text-[10px] font-bold">
                      {isFavorite ? '已藏' : '收藏'}
                    </span>
                  </button>
                </div>

                {/* Secondary Controls: Rate, Sleep, XiaoAi */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-900/10 bg-white px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-1">
                    <Volume2 className="mr-0.5 h-3.5 w-3.5 text-muted" />
                    {RATE_OPTIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onChangeRate(r)}
                        className={`rounded-lg px-2 py-1 font-bold transition ${
                          playbackRate === r
                            ? 'bg-ink text-white'
                            : 'text-muted hover:bg-cream hover:text-ink'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <Moon className="mr-0.5 h-3.5 w-3.5 text-muted" />
                    <select
                      value={sleepTimerMinutes}
                      onChange={(e) => onChangeSleepTimer(Number(e.target.value))}
                      className="rounded-lg border border-amber-900/10 bg-paper px-2 py-1 text-xs font-bold text-ink focus:outline-none"
                    >
                      {SLEEP_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m === 0 ? '定时: 关' : `${m} 分钟`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={onPushToXiaoAi}
                    className={`flex items-center gap-1 rounded-full px-3 py-1 font-bold transition ${
                      xiaoAiConfig.enabled && xiaoAiConfig.serverUrl
                        ? 'bg-sky-500 text-white hover:bg-sky-600'
                        : 'bg-cream text-ink/80 hover:bg-amber-200/70'
                    }`}
                    title="投送到小爱音箱"
                  >
                    <Speaker className="h-3.5 w-3.5" />
                    <span>投送小爱</span>
                  </button>
                </div>
              </div>

              {/* Right: Lyrics / PDF Panel */}
              <div className="flex min-h-[280px] flex-col overflow-hidden rounded-2xl border border-amber-900/10 bg-white shadow-card lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/5 px-4 py-2.5">
                  <div className="flex gap-1 rounded-full bg-paper p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setLyricsMode('bilingual')}
                      className={`rounded-full px-3 py-1 transition ${
                        lyricsMode === 'bilingual' ? 'bg-amberWarm text-white' : 'text-muted'
                      }`}
                    >
                      {currentSong.lang === 'zh' ? '拼音注音' : '中英歌词'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLyricsMode('english')}
                      className={`rounded-full px-3 py-1 transition ${
                        lyricsMode === 'english' ? 'bg-amberWarm text-white' : 'text-muted'
                      }`}
                    >
                      {currentSong.lang === 'zh' ? '纯汉字' : '纯英歌词'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {pdfUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreferTextLyrics((v) => !v)}
                          className="font-semibold text-coral hover:underline"
                        >
                          {preferTextLyrics ? '查看 PDF' : '看内置文本'}
                        </button>
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-sky-600 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          新窗口
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {showPdfFrame && pdfUrl ? (
                    <iframe
                      src={pdfUrl}
                      title={`${currentSong.titleZh} 歌词 PDF`}
                      className="h-[340px] w-full rounded-xl border border-amber-900/10"
                    />
                  ) : (
                    <div className="space-y-3">
                      {!pdfUrl && (
                        <div className="flex items-center gap-1.5 rounded-xl bg-paper px-3 py-2 text-[11px] text-muted">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-amberWarm" />
                          <span>
                            当前显示内置同步歌词；挂载含 PDF 的素材源后自动内嵌原版歌词 PDF。
                          </span>
                        </div>
                      )}
                      {currentSong.lyrics.map((line, idx) => {
                        const isActive = idx === activeLyricLine;
                        const isZh = currentSong.lang === 'zh';
                        const primaryText = isZh ? line.zh : line.en;
                        const secondaryText = isZh ? line.en : line.zh;
                        return (
                          <div
                            key={`${currentSong.id}-${idx}`}
                            className={`rounded-xl px-3.5 py-2.5 transition ${
                              isActive
                                ? 'bg-amber-100/90 text-ink shadow-sm'
                                : 'bg-transparent text-ink/75'
                            }`}
                          >
                            <p
                              className={`text-sm leading-relaxed sm:text-base ${
                                isActive ? 'font-extrabold text-ink' : 'font-semibold'
                              }`}
                            >
                              {primaryText}
                            </p>
                            {lyricsMode === 'bilingual' && secondaryText && (
                              <p
                                className={`mt-0.5 text-xs text-muted sm:text-sm ${
                                  isZh ? 'font-mono tracking-wide' : ''
                                }`}
                              >
                                {secondaryText}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Bottom Dock */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-amber-900/10 bg-white/95 shadow-dock backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {currentSong && stage ? (
            <>
              <button
                type="button"
                onClick={() => onSetExpanded(true)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white shadow-sm"
                  style={{ backgroundColor: stage.accentHex }}
                >
                  {stage.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-ink">
                      {currentSong.code} {currentSong.titleZh}
                    </span>
                    <span className="hidden rounded bg-cream px-1.5 py-0.5 text-[10px] font-bold text-muted sm:inline">
                      {isUsingDemoSpeech ? '朗读演示' : mediaKind === 'video' ? '视频' : '音频'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                    <span className="truncate">{currentSong.titleEn}</span>
                    <span className="hidden sm:inline">
                      {formatDuration(currentTime)} /{' '}
                      {duration > 0 ? formatDuration(duration) : currentSong.durationHint}
                    </span>
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onPlayPrev}
                  className="hidden rounded-full p-2 text-ink/75 hover:bg-cream sm:inline-flex"
                  title="上一首"
                >
                  <SkipBack className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-coral text-white shadow-md hover:bg-coral/90"
                  title={isPlaying ? '暂停' : '播放'}
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onPlayNext}
                  className="rounded-full p-2 text-ink/75 hover:bg-cream"
                  title="下一首"
                >
                  <SkipForward className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetExpanded(true)}
                  className="flex items-center gap-1 rounded-full bg-cream px-3 py-1.5 text-xs font-bold text-ink hover:bg-amber-200/70"
                >
                  <ChevronUp className="h-4 w-4" />
                  <span className="hidden sm:inline">展开播放台</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex w-full items-center justify-between gap-3">
              <div className="text-xs text-muted sm:text-sm">
                <strong className="text-ink">儿歌听读台已就绪</strong> · 内置中文 + 英文儿歌，点击即可开始听读
              </div>
              <button
                type="button"
                onClick={onStartFirstSong}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-coral px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-coral/90"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>开始今日第一首</span>
              </button>
            </div>
          )}
        </div>
        {/* Thin top progress line when a track is loaded */}
        {currentSong && duration > 0 && (
          <div className="absolute left-0 right-0 top-0 h-0.5 bg-amber-900/5">
            <div
              className="h-full bg-coral transition-all duration-300"
              style={{ width: `${Math.min(100, (currentTime / duration) * 100)}%` }}
            />
          </div>
        )}
      </div>
    </>
  );
}
