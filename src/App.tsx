import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioListView } from './components/AudioListView';
import { Header } from './components/Header';
import { MediaSourceModal } from './components/MediaSourceModal';
import { PlayerDock } from './components/PlayerDock';
import { ProgressView } from './components/ProgressView';
import { TodayView } from './components/TodayView';
import { VideoWallView } from './components/VideoWallView';
import { SONGS } from './data/songs';
import { usePlayer } from './hooks/usePlayer';
import type {
  ActiveTab,
  LangFilter,
  MediaKind,
  MediaSourceType,
  RemoteMediaConfig,
  ScanAuditReport,
  Song,
  ToastMessage,
  TrackMediaBinding,
  UserProgress,
  XiaoAiConfig,
} from './types';
import {
  applyManifestBindings,
  buildRemoteBindings,
  matchLocalFiles,
  revokeBindingsBlobUrls,
} from './utils/mediaMatcher';
import {
  createInitialProgress,
  getTodayDateStr,
  loadProgress,
  parseAndValidateBackupPayload,
  pickDailyRecommendations,
  saveProgress,
} from './utils/storage';
import { pushSongToXiaoAi } from './utils/xiaoai';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress(SONGS));
  const [mediaSource, setMediaSource] = useState<MediaSourceType>('demo');
  const [bindings, setBindings] = useState<Record<number, TrackMediaBinding>>({});
  const [customSongs, setCustomSongs] = useState<Song[]>([]);
  const [auditReport, setAuditReport] = useState<ScanAuditReport | null>(null);
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);

  const langFilter: LangFilter = progress.dailyPlan.langFilter ?? 'all';
  const allSongs = useMemo(() => [...SONGS, ...customSongs], [customSongs]);
  const zhCount = useMemo(() => allSongs.filter((s) => s.lang === 'zh').length, [allSongs]);
  const enCount = useMemo(() => allSongs.filter((s) => s.lang === 'en').length, [allSongs]);
  const filteredSongsByLang = useMemo(
    () => (langFilter === 'all' ? allSongs : allSongs.filter((s) => s.lang === langFilter)),
    [allSongs, langFilter]
  );

  // 4 independent search inputs matching the article
  const [audioSearch, setAudioSearch] = useState('');
  const [videoSearch, setVideoSearch] = useState('');
  const [stageAudioSearch, setStageAudioSearch] = useState('');
  const [stageVideoSearch, setStageVideoSearch] = useState('');

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeqRef = useRef(0);

  const notify = useCallback(
    (text: string, kind: ToastMessage['kind'] = 'info') => {
      toastSeqRef.current += 1;
      const id = toastSeqRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, text, kind }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Persist user progress whenever it changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Restore remote Base URL bindings if user previously saved one
  const restoredRemoteRef = useRef(false);
  useEffect(() => {
    if (restoredRemoteRef.current) return;
    restoredRemoteRef.current = true;
    if (progress.lastMediaSource === 'remote-url' && progress.remoteConfig.baseUrl.trim()) {
      const rebuilt = buildRemoteBindings(progress.remoteConfig, SONGS);
      setBindings(rebuilt);
      setMediaSource('remote-url');
    }
  }, [progress.lastMediaSource, progress.remoteConfig]);

  // Revoke any blob URLs on unmount
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;
  useEffect(() => {
    return () => {
      revokeBindingsBlobUrls(bindingsRef.current);
    };
  }, []);

  const handleTrackStarted = useCallback((songId: number) => {
    const today = getTodayDateStr();
    const nowIso = new Date().toISOString();
    setProgress((prev) => ({
      ...prev,
      playCounts: {
        ...prev.playCounts,
        [songId]: (prev.playCounts[songId] ?? 0) + 1,
      },
      lastPlayedAt: {
        ...prev.lastPlayedAt,
        [songId]: nowIso,
      },
      activeDates: prev.activeDates.includes(today)
        ? prev.activeDates
        : [...prev.activeDates, today],
    }));
  }, []);

  const handleTrackCompleted = useCallback((songId: number) => {
    const today = getTodayDateStr();
    setProgress((prev) => {
      const existing = prev.completedDates[today] ?? [];
      if (existing.includes(songId)) return prev;
      return {
        ...prev,
        completedDates: {
          ...prev.completedDates,
          [today]: [...existing, songId],
        },
        activeDates: prev.activeDates.includes(today)
          ? prev.activeDates
          : [...prev.activeDates, today],
      };
    });
  }, []);

  const player = usePlayer({
    songs: allSongs,
    bindings,
    onTrackCompleted: handleTrackCompleted,
    onTrackStarted: handleTrackStarted,
    onNotify: notify,
  });

  const handleToggleFavorite = useCallback((songId: number) => {
    setProgress((prev) => {
      const exists = prev.favorites.includes(songId);
      const nextFavs = exists
        ? prev.favorites.filter((id) => id !== songId)
        : [songId, ...prev.favorites];
      return { ...prev, favorites: nextFavs };
    });
  }, []);

  const handleToggleCompletedToday = useCallback((songId: number) => {
    const today = getTodayDateStr();
    setProgress((prev) => {
      const existing = prev.completedDates[today] ?? [];
      const isDone = existing.includes(songId);
      const nextList = isDone
        ? existing.filter((id) => id !== songId)
        : [...existing, songId];
      return {
        ...prev,
        completedDates: {
          ...prev.completedDates,
          [today]: nextList,
        },
        activeDates:
          !isDone && !prev.activeDates.includes(today)
            ? [...prev.activeDates, today]
            : prev.activeDates,
      };
    });
  }, []);

  const handleChangeLangFilter = useCallback(
    (nextFilter: LangFilter) => {
      const today = getTodayDateStr();
      setProgress((prev) => {
        const newIds = pickDailyRecommendations(
          allSongs,
          today,
          prev.dailyPlan.dailyTarget,
          new Set(prev.dailyPlan.carryOverIds),
          prev.playCounts,
          0,
          nextFilter
        );
        return {
          ...prev,
          dailyPlan: {
            ...prev.dailyPlan,
            date: today,
            refreshSeed: 0,
            langFilter: nextFilter,
            todayIds: newIds,
          },
        };
      });
      notify(
        nextFilter === 'zh'
          ? '已切换为：仅中文儿歌'
          : nextFilter === 'en'
            ? '已切换为：仅英文儿歌'
            : '已切换为：中英双语全部儿歌',
        'info'
      );
    },
    [allSongs, notify]
  );

  const handleRefreshToday = useCallback(() => {
    const today = getTodayDateStr();
    setProgress((prev) => {
      const nextSeed = prev.dailyPlan.refreshSeed + 1;
      const newIds = pickDailyRecommendations(
        allSongs,
        today,
        prev.dailyPlan.dailyTarget,
        new Set(prev.dailyPlan.carryOverIds),
        prev.playCounts,
        nextSeed,
        prev.dailyPlan.langFilter ?? 'all'
      );
      return {
        ...prev,
        dailyPlan: {
          ...prev.dailyPlan,
          date: today,
          refreshSeed: nextSeed,
          todayIds: newIds,
        },
      };
    });
    notify('已为你换一批今日推荐儿歌', 'info');
  }, [allSongs, notify]);

  const handleChangeDailyTarget = useCallback(
    (target: number) => {
      const today = getTodayDateStr();
      setProgress((prev) => {
        const newIds = pickDailyRecommendations(
          allSongs,
          today,
          target,
          new Set(prev.dailyPlan.carryOverIds),
          prev.playCounts,
          prev.dailyPlan.refreshSeed,
          prev.dailyPlan.langFilter ?? 'all'
        );
        return {
          ...prev,
          dailyPlan: {
            ...prev.dailyPlan,
            date: today,
            dailyTarget: target,
            todayIds: newIds,
          },
        };
      });
    },
    [allSongs]
  );

  const handlePlayFromView = useCallback(
    (songId: number, queue: number[], kind: MediaKind = 'audio') => {
      player.playSong(songId, {
        queue,
        mediaKind: kind,
        expand: kind === 'video',
      });
    },
    [player]
  );

  // Media source handlers
  const handleSelectLocalFiles = useCallback(
    (files: FileList) => {
      revokeBindingsBlobUrls(bindingsRef.current);
      const { bindings: nextBindings, customSongs: nextCustom, audit } = matchLocalFiles(files, SONGS);
      setBindings(nextBindings);
      setCustomSongs(nextCustom);
      setAuditReport(audit);
      setMediaSource('local-folder');
      setProgress((prev) => ({ ...prev, lastMediaSource: 'local-folder' }));
      if (audit.matchedTracksCount > 0 || nextCustom.length > 0) {
        const extraMsg = nextCustom.length > 0 ? `，另自动导入 ${nextCustom.length} 首自建曲目` : '';
        notify(
          `盘点完成：已匹配 ${audit.matchedTracksCount}/${SONGS.length} 首${extraMsg}（音频 ${audit.audioCount} / 视频 ${audit.videoCount} / 歌词 ${audit.pdfCount}）`,
          'success'
        );
      } else {
        notify('未识别到音视频文件，请确认文件夹中包含 MP3/MP4/PDF。', 'warning');
      }
    },
    [notify]
  );

  const handleApplyRemoteConfig = useCallback(
    (config: RemoteMediaConfig) => {
      revokeBindingsBlobUrls(bindingsRef.current);
      const nextBindings = buildRemoteBindings(config, SONGS);
      setBindings(nextBindings);
      setCustomSongs([]);
      setMediaSource('remote-url');
      setAuditReport({
        sourceName: `远程模板 (${config.baseUrl})`,
        scannedAt: new Date().toISOString(),
        totalFilesScanned: SONGS.length * 4,
        audioCount: config.audioPattern.trim() ? SONGS.length : 0,
        audioSizeMB: 0,
        videoCount: config.videoPattern.trim() ? SONGS.length : 0,
        videoSizeMB: 0,
        pdfCount:
          (config.lyricsBiPattern.trim() ? SONGS.length : 0) +
          (config.lyricsEnPattern.trim() ? SONGS.length : 0),
        pdfSizeMB: 0,
        matchedTracksCount: Object.keys(nextBindings).length,
        completeFourTypeCount: Object.keys(nextBindings).length,
        customTracksCount: 0,
        missingAudioTracks: [],
        missingVideoTracks: [],
        unmatchedFiles: [],
      });
      setProgress((prev) => ({
        ...prev,
        remoteConfig: config,
        lastMediaSource: 'remote-url',
      }));
      notify('已应用远程 Base URL 模板（建议再用“单点链接实测”验证 1 首）。', 'success');
    },
    [notify]
  );

  const handleImportManifestJson = useCallback(
    (rawJson: string, fallbackBaseUrl = '') => {
      const result = applyManifestBindings(rawJson, SONGS, fallbackBaseUrl);
      if (!result.ok) {
        notify(result.error, 'error');
        return;
      }
      revokeBindingsBlobUrls(bindingsRef.current);
      setBindings(result.bindings);
      setCustomSongs(result.customSongs);
      setAuditReport(result.audit);
      setMediaSource('manifest');
      setProgress((prev) => ({
        ...prev,
        lastMediaSource: 'manifest',
        remoteConfig: result.baseUrl
          ? { ...prev.remoteConfig, baseUrl: result.baseUrl }
          : prev.remoteConfig,
      }));
      const extraMsg =
        result.customSongs.length > 0 ? `（含 ${result.customSongs.length} 首自建曲目）` : '';
      notify(
        `清单导入成功：已关联 ${result.audit.matchedTracksCount}/${SONGS.length} 首内置曲目${extraMsg}！`,
        'success'
      );
    },
    [notify]
  );

  const handleLoadManifestUrl = useCallback(
    async (manifestUrl: string) => {
      try {
        const res = await fetch(manifestUrl, { mode: 'cors' });
        if (!res.ok) {
          notify(`拉取清单失败（HTTP ${res.status}）`, 'error');
          return;
        }
        const text = await res.text();
        setProgress((prev) => ({ ...prev, lastManifestUrl: manifestUrl }));
        const baseGuess = manifestUrl.replace(/\/[^/]+$/, '');
        handleImportManifestJson(text, baseGuess);
      } catch {
        notify('拉取远程清单失败，请检查地址、HTTPS 混合内容或 CORS 配置。', 'error');
      }
    },
    [handleImportManifestJson, notify]
  );

  const handleResetToDemo = useCallback(() => {
    revokeBindingsBlobUrls(bindingsRef.current);
    setBindings({});
    setCustomSongs([]);
    setAuditReport(null);
    setMediaSource('demo');
    setProgress((prev) => ({ ...prev, lastMediaSource: 'demo' }));
    notify('已切换回演示朗读模式。', 'info');
  }, [notify]);

  const handleSaveXiaoAiConfig = useCallback(
    (config: XiaoAiConfig) => {
      setProgress((prev) => ({ ...prev, xiaoAiConfig: config }));
      notify('已保存小爱音箱配置。', 'success');
    },
    [notify]
  );

  const handlePushCurrentToXiaoAi = useCallback(async () => {
    if (!player.currentSong) return;
    if (!progress.xiaoAiConfig.serverUrl.trim()) {
      setIsSourceModalOpen(true);
      notify('请先在「小爱音箱」页签配置 XiaoMusic 服务地址或直接使用蓝牙连接。', 'info');
      return;
    }
    const res = await pushSongToXiaoAi(
      progress.xiaoAiConfig,
      player.currentSong,
      player.currentBinding
    );
    notify(res.message, res.ok ? 'success' : 'warning');
  }, [notify, player.currentBinding, player.currentSong, progress.xiaoAiConfig]);

  const handleImportBackupText = useCallback(
    (rawText: string) => {
      const parsed = parseAndValidateBackupPayload(rawText, SONGS);
      if (!parsed.ok) {
        notify(parsed.error, 'error');
        return;
      }
      setProgress(parsed.progress);
      notify('已成功恢复收藏与听读进度备份！', 'success');
    },
    [notify]
  );

  const handleResetProgress = useCallback(() => {
    setProgress(createInitialProgress(SONGS));
    notify('已重置本地学习记录。', 'info');
  }, [notify]);

  const todayDateStr = getTodayDateStr();
  const completedTodayIds = progress.completedDates[todayDateStr] ?? [];
  const matchedCount = useMemo(
    () =>
      Object.values(bindings).filter(
        (b) => b.audioUrl || b.videoUrl || b.lyricsBilingualUrl || b.lyricsEnglishUrl
      ).length,
    [bindings]
  );

  return (
    <div className="paper-bg flex min-h-screen flex-col pb-24">
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        langFilter={langFilter}
        onChangeLangFilter={handleChangeLangFilter}
        totalSongs={allSongs.length}
        zhCount={zhCount}
        enCount={enCount}
        mediaSource={mediaSource}
        matchedCount={matchedCount}
        carryOverCount={progress.dailyPlan.carryOverIds.length}
        onOpenSourceModal={() => setIsSourceModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {activeTab === 'today' && (
          <TodayView
            songs={allSongs}
            langFilter={langFilter}
            dailyPlan={progress.dailyPlan}
            completedTodayIds={completedTodayIds}
            favorites={progress.favorites}
            bindings={bindings}
            currentSongId={player.currentSongId}
            isPlaying={player.isPlaying}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompletedToday={handleToggleCompletedToday}
            onRefreshToday={handleRefreshToday}
            onChangeDailyTarget={handleChangeDailyTarget}
            onOpenSourceModal={() => setIsSourceModalOpen(true)}
            hasRealMedia={matchedCount > 0}
          />
        )}

        {activeTab === 'audio-lib' && (
          <AudioListView
            songs={filteredSongsByLang}
            groupedByStage={false}
            bindings={bindings}
            favorites={progress.favorites}
            playCounts={progress.playCounts}
            currentSongId={player.currentSongId}
            isPlaying={player.isPlaying}
            searchQuery={audioSearch}
            onSearchChange={setAudioSearch}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'stage-audio' && (
          <AudioListView
            songs={filteredSongsByLang}
            groupedByStage={true}
            bindings={bindings}
            favorites={progress.favorites}
            playCounts={progress.playCounts}
            currentSongId={player.currentSongId}
            isPlaying={player.isPlaying}
            searchQuery={stageAudioSearch}
            onSearchChange={setStageAudioSearch}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'video-lib' && (
          <VideoWallView
            songs={filteredSongsByLang}
            groupedByStage={false}
            bindings={bindings}
            favorites={progress.favorites}
            playCounts={progress.playCounts}
            currentSongId={player.currentSongId}
            searchQuery={videoSearch}
            onSearchChange={setVideoSearch}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'stage-video' && (
          <VideoWallView
            songs={filteredSongsByLang}
            groupedByStage={true}
            bindings={bindings}
            favorites={progress.favorites}
            playCounts={progress.playCounts}
            currentSongId={player.currentSongId}
            searchQuery={stageVideoSearch}
            onSearchChange={setStageVideoSearch}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            songs={allSongs}
            progress={progress}
            onPlaySong={handlePlayFromView}
            onToggleFavorite={handleToggleFavorite}
            onImportBackupText={handleImportBackupText}
            onResetProgress={handleResetProgress}
          />
        )}
      </main>

      <PlayerDock
        audioRef={player.audioRef}
        videoRef={player.videoRef}
        currentSong={player.currentSong}
        currentBinding={player.currentBinding}
        activeMediaUrl={player.activeMediaUrl}
        isUsingDemoSpeech={player.isUsingDemoSpeech}
        isPlaying={player.isPlaying}
        mediaKind={player.mediaKind}
        playMode={player.playMode}
        playbackRate={player.playbackRate}
        currentTime={player.currentTime}
        duration={player.duration}
        activeLyricLine={player.activeLyricLine}
        isExpanded={player.isExpanded}
        sleepTimerMinutes={player.sleepTimerMinutes}
        isFavorite={
          player.currentSongId !== null
            ? progress.favorites.includes(player.currentSongId)
            : false
        }
        xiaoAiConfig={progress.xiaoAiConfig}
        onSetExpanded={player.setIsExpanded}
        onTogglePlay={player.togglePlay}
        onPlayNext={player.playNext}
        onPlayPrev={player.playPrev}
        onSeekTo={player.seekTo}
        onSwitchMediaKind={player.switchMediaKind}
        onCyclePlayMode={player.cyclePlayMode}
        onChangeRate={player.setPlaybackRate}
        onChangeSleepTimer={player.setSleepTimer}
        onToggleFavorite={() => {
          if (player.currentSongId !== null) handleToggleFavorite(player.currentSongId);
        }}
        onPushToXiaoAi={handlePushCurrentToXiaoAi}
        onStartFirstSong={() => {
          const first =
            progress.dailyPlan.carryOverIds[0] ?? progress.dailyPlan.todayIds[0] ?? 1;
          handlePlayFromView(
            first,
            [...progress.dailyPlan.carryOverIds, ...progress.dailyPlan.todayIds],
            'audio'
          );
        }}
        onMediaTimeUpdate={player.handleMediaTimeUpdate}
        onMediaLoadedMetadata={player.handleMediaLoadedMetadata}
        onMediaEnded={player.handleMediaEnded}
        onMediaError={player.handleMediaError}
      />

      <MediaSourceModal
        isOpen={isSourceModalOpen}
        mediaSource={mediaSource}
        totalBuiltInSongs={SONGS.length}
        auditReport={auditReport}
        remoteConfig={progress.remoteConfig}
        lastManifestUrl={progress.lastManifestUrl}
        xiaoAiConfig={progress.xiaoAiConfig}
        onClose={() => setIsSourceModalOpen(false)}
        onSelectLocalFiles={handleSelectLocalFiles}
        onApplyRemoteConfig={handleApplyRemoteConfig}
        onImportManifestJson={handleImportManifestJson}
        onLoadManifestUrl={handleLoadManifestUrl}
        onResetToDemo={handleResetToDemo}
        onSaveXiaoAiConfig={handleSaveXiaoAiConfig}
      />

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex w-[92vw] max-w-md -translate-x-1/2 flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-2xl border px-4 py-2.5 text-center text-xs font-bold shadow-lg backdrop-blur-md ${
                t.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-600/95 text-white'
                  : t.kind === 'error'
                    ? 'border-rose-200 bg-rose-600/95 text-white'
                    : t.kind === 'warning'
                      ? 'border-amber-200 bg-amber-500/95 text-white'
                      : 'border-amber-900/10 bg-ink/90 text-white'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
