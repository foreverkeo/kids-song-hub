import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MediaKind, PlayMode, Song, TrackMediaBinding } from '../types';
import { speechPlayer } from '../utils/speechPlayer';

const PLAY_MODE_ORDER: PlayMode[] = [
  'single-stop',
  'sequential',
  'list-loop',
  'single-loop',
  'shuffle',
];

export const PLAY_MODE_META: Record<PlayMode, { label: string; short: string }> = {
  'single-stop': { label: '单曲停止', short: '单曲' },
  sequential: { label: '顺序连播', short: '顺序' },
  'list-loop': { label: '列表循环', short: '循环' },
  'single-loop': { label: '单曲循环', short: '单循' },
  shuffle: { label: '随机播放', short: '随机' },
};

interface UsePlayerOptions {
  songs: Song[];
  bindings: Record<number, TrackMediaBinding>;
  onTrackCompleted: (songId: number) => void;
  onTrackStarted: (songId: number) => void;
  onNotify: (text: string, kind?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function usePlayer({
  songs,
  bindings,
  onTrackCompleted,
  onTrackStarted,
  onNotify,
}: UsePlayerOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [currentSongId, setCurrentSongId] = useState<number | null>(null);
  const [queue, setQueue] = useState<number[]>(() => songs.map((s) => s.id));
  const [isPlaying, setIsPlaying] = useState(false);
  const [mediaKind, setMediaKind] = useState<MediaKind>('audio');
  const [playMode, setPlayMode] = useState<PlayMode>('list-loop');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [activeLyricLine, setActiveLyricLine] = useState<number>(0);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number>(0);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);

  const completedThisPlayRef = useRef<number | null>(null);
  const pendingSeekTimeRef = useRef<number | null>(null);
  const shouldAutoPlayRef = useRef<boolean>(false);

  const songById = useMemo(() => {
    const map = new Map<number, Song>();
    songs.forEach((s) => map.set(s.id, s));
    return map;
  }, [songs]);

  const currentSong = currentSongId !== null ? songById.get(currentSongId) ?? null : null;
  const currentBinding = currentSongId !== null ? bindings[currentSongId] : undefined;

  const activeMediaUrl = useMemo(() => {
    if (!currentBinding) return '';
    if (mediaKind === 'video') {
      return currentBinding.videoUrl || currentBinding.audioUrl || '';
    }
    return currentBinding.audioUrl || currentBinding.videoUrl || '';
  }, [currentBinding, mediaKind]);

  const isUsingDemoSpeech = Boolean(currentSong && !activeMediaUrl);

  const stopAllElements = useCallback(() => {
    speechPlayer.stop();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  const getNextSongId = useCallback(
    (fromId: number | null, direction: 'next' | 'prev', isAutoEnd = false): number | null => {
      const list = queue.length > 0 ? queue : songs.map((s) => s.id);
      if (list.length === 0) return null;

      if (isAutoEnd && playMode === 'single-stop') {
        return null;
      }
      if (isAutoEnd && playMode === 'single-loop' && fromId !== null) {
        return fromId;
      }
      if (playMode === 'shuffle' && list.length > 1) {
        const pool = list.filter((id) => id !== fromId);
        return pool[Math.floor(Math.random() * pool.length)];
      }

      const idx = fromId !== null ? list.indexOf(fromId) : -1;
      if (direction === 'next') {
        if (idx < 0) return list[0];
        if (idx + 1 < list.length) return list[idx + 1];
        if (isAutoEnd && playMode === 'sequential') return null;
        return list[0];
      }
      if (idx <= 0) return list[list.length - 1];
      return list[idx - 1];
    },
    [playMode, queue, songs]
  );

  const playSong = useCallback(
    (songId: number, options?: { queue?: number[]; mediaKind?: MediaKind; expand?: boolean }) => {
      const song = songById.get(songId);
      if (!song) return;

      if (options?.queue && options.queue.length > 0) {
        setQueue(options.queue);
      }
      const nextKind = options?.mediaKind ?? mediaKind;
      if (options?.mediaKind && options.mediaKind !== mediaKind) {
        setMediaKind(options.mediaKind);
      }
      if (options?.expand) {
        setIsExpanded(true);
      }

      const binding = bindings[songId];
      const nextUrl =
        nextKind === 'video'
          ? binding?.videoUrl || binding?.audioUrl || ''
          : binding?.audioUrl || binding?.videoUrl || '';

      completedThisPlayRef.current = null;
      pendingSeekTimeRef.current = 0;
      setCurrentTime(0);
      setDuration(0);
      setActiveLyricLine(0);

      // Re-start even if clicking same song
      if (currentSongId === songId && nextKind === mediaKind) {
        stopAllElements();
        shouldAutoPlayRef.current = true;
        setIsPlaying(true);
        onTrackStarted(songId);
        if (!nextUrl) {
          speechPlayer.start(
            song.lyrics,
            playbackRate,
            {
              onLineChange: setActiveLyricLine,
              onProgress: (cur, dur) => {
                setCurrentTime(cur);
                setDuration(dur);
              },
              onEnd: () => {
                onTrackCompleted(songId);
                const nextId = getNextSongId(songId, 'next', true);
                if (nextId !== null) {
                  playSong(nextId);
                } else {
                  setIsPlaying(false);
                }
              },
            },
            0,
            song.lang
          );
        } else {
          const el = nextKind === 'video' && binding?.videoUrl ? videoRef.current : audioRef.current;
          if (el) {
            el.currentTime = 0;
            el.playbackRate = playbackRate;
            el.play().catch(() => {
              setIsPlaying(false);
              onNotify('浏览器阻止了自动播放，请再点一次播放按钮。', 'warning');
            });
          }
        }
        return;
      }

      stopAllElements();
      shouldAutoPlayRef.current = true;
      setCurrentSongId(songId);
      setIsPlaying(true);
      onTrackStarted(songId);
    },
    [
      bindings,
      currentSongId,
      getNextSongId,
      mediaKind,
      onNotify,
      onTrackCompleted,
      onTrackStarted,
      playbackRate,
      songById,
      stopAllElements,
    ]
  );

  // Ref for handleEnded to avoid stale closures inside speech/DOM effects
  const handleEndedRef = useRef<() => void>(() => {});
  handleEndedRef.current = () => {
    if (currentSongId !== null) {
      onTrackCompleted(currentSongId);
    }
    const nextId = getNextSongId(currentSongId, 'next', true);
    if (nextId === null) {
      setIsPlaying(false);
      return;
    }
    if (nextId === currentSongId) {
      completedThisPlayRef.current = null;
      setCurrentTime(0);
      setActiveLyricLine(0);
      if (isUsingDemoSpeech && currentSong) {
        speechPlayer.start(
          currentSong.lyrics,
          playbackRate,
          {
            onLineChange: setActiveLyricLine,
            onProgress: (cur, dur) => {
              setCurrentTime(cur);
              setDuration(dur);
            },
            onEnd: () => handleEndedRef.current(),
          },
          0,
          currentSong.lang
        );
      } else {
        const el =
          mediaKind === 'video' && currentBinding?.videoUrl
            ? videoRef.current
            : audioRef.current;
        if (el) {
          el.currentTime = 0;
          el.play().catch(() => setIsPlaying(false));
        }
      }
      return;
    }
    playSong(nextId);
  };

  // Start playback when currentSongId, mediaKind or activeMediaUrl changes
  useEffect(() => {
    if (!currentSong || !shouldAutoPlayRef.current) return;
    shouldAutoPlayRef.current = false;

    if (!activeMediaUrl) {
      if (audioRef.current) audioRef.current.pause();
      if (videoRef.current) videoRef.current.pause();
      speechPlayer.start(
        currentSong.lyrics,
        playbackRate,
        {
          onLineChange: setActiveLyricLine,
          onProgress: (cur, dur) => {
            setCurrentTime(cur);
            setDuration(dur);
          },
          onEnd: () => handleEndedRef.current(),
        },
        0,
        currentSong.lang
      );
      return;
    }

    speechPlayer.stop();
    const useVideoEl = mediaKind === 'video' && Boolean(currentBinding?.videoUrl);
    const el = useVideoEl ? videoRef.current : audioRef.current;
    const other = useVideoEl ? audioRef.current : videoRef.current;
    if (other) other.pause();
    if (!el) return;

    const targetTime = pendingSeekTimeRef.current;
    pendingSeekTimeRef.current = null;

    const startPlay = () => {
      if (typeof targetTime === 'number' && Number.isFinite(targetTime) && targetTime > 0) {
        try {
          el.currentTime = targetTime;
        } catch {
          // Ignore seek errors before metadata ready
        }
      }
      el.playbackRate = playbackRate;
      el.play().catch(() => {
        setIsPlaying(false);
        onNotify('未能自动播放，请点击播放按钮或检查素材链接是否有效。', 'warning');
      });
    };

    if (el.readyState >= 1) {
      startPlay();
    } else {
      const onMeta = () => {
        el.removeEventListener('loadedmetadata', onMeta);
        startPlay();
      };
      el.addEventListener('loadedmetadata', onMeta);
      return () => {
        el.removeEventListener('loadedmetadata', onMeta);
      };
    }
  }, [activeMediaUrl, currentBinding?.videoUrl, currentSong, mediaKind, onNotify, playbackRate]);

  // Sync playbackRate dynamically
  useEffect(() => {
    speechPlayer.setRate(playbackRate);
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      speechPlayer.stop();
    };
  }, []);

  // Sleep timer interval
  useEffect(() => {
    if (!sleepEndsAt) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= sleepEndsAt) {
        stopAllElements();
        setIsPlaying(false);
        setSleepTimerMinutes(0);
        setSleepEndsAt(null);
        onNotify('定时关闭时间已到，已自动暂停播放。', 'info');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onNotify, sleepEndsAt, stopAllElements]);

  const togglePlay = useCallback(() => {
    if (!currentSong) {
      if (songs.length > 0) {
        playSong(songs[0].id);
      }
      return;
    }

    if (isPlaying) {
      if (isUsingDemoSpeech) {
        speechPlayer.pause();
      } else {
        audioRef.current?.pause();
        videoRef.current?.pause();
      }
      setIsPlaying(false);
      return;
    }

    setIsPlaying(true);
    if (isUsingDemoSpeech) {
      speechPlayer.start(
        currentSong.lyrics,
        playbackRate,
        {
          onLineChange: setActiveLyricLine,
          onProgress: (cur, dur) => {
            setCurrentTime(cur);
            setDuration(dur);
          },
          onEnd: () => handleEndedRef.current(),
        },
        activeLyricLine,
        currentSong.lang
      );
      return;
    }

    const useVideoEl = mediaKind === 'video' && Boolean(currentBinding?.videoUrl);
    const el = useVideoEl ? videoRef.current : audioRef.current;
    if (el) {
      el.playbackRate = playbackRate;
      el.play().catch(() => {
        setIsPlaying(false);
        onNotify('播放失败，请检查音视频文件或网络链接。', 'error');
      });
    }
  }, [
    activeLyricLine,
    currentBinding?.videoUrl,
    currentSong,
    isPlaying,
    isUsingDemoSpeech,
    mediaKind,
    onNotify,
    playSong,
    playbackRate,
    songs,
  ]);

  const switchMediaKind = useCallback(
    (kind: MediaKind) => {
      if (kind === mediaKind) return;
      if (currentSong) {
        pendingSeekTimeRef.current = currentTime;
        shouldAutoPlayRef.current = isPlaying;
      }
      stopAllElements();
      setMediaKind(kind);
    },
    [currentSong, currentTime, isPlaying, mediaKind, stopAllElements]
  );

  const seekTo = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(time, duration || time));
      setCurrentTime(clamped);
      if (isUsingDemoSpeech && currentSong) {
        const lineIdx = Math.min(
          currentSong.lyrics.length - 1,
          Math.floor((clamped / Math.max(1, duration)) * currentSong.lyrics.length)
        );
        setActiveLyricLine(Math.max(0, lineIdx));
        if (isPlaying) {
          speechPlayer.start(
            currentSong.lyrics,
            playbackRate,
            {
              onLineChange: setActiveLyricLine,
              onProgress: (cur, dur) => {
                setCurrentTime(cur);
                setDuration(dur);
              },
              onEnd: () => handleEndedRef.current(),
            },
            Math.max(0, lineIdx),
            currentSong.lang
          );
        }
        return;
      }
      const useVideoEl = mediaKind === 'video' && Boolean(currentBinding?.videoUrl);
      const el = useVideoEl ? videoRef.current : audioRef.current;
      if (el && Number.isFinite(clamped)) {
        el.currentTime = clamped;
      }
    },
    [
      currentBinding?.videoUrl,
      currentSong,
      duration,
      isPlaying,
      isUsingDemoSpeech,
      mediaKind,
      playbackRate,
    ]
  );

  const playNext = useCallback(() => {
    const nextId = getNextSongId(currentSongId, 'next', false);
    if (nextId !== null) playSong(nextId);
  }, [currentSongId, getNextSongId, playSong]);

  const playPrev = useCallback(() => {
    const prevId = getNextSongId(currentSongId, 'prev', false);
    if (prevId !== null) playSong(prevId);
  }, [currentSongId, getNextSongId, playSong]);

  const cyclePlayMode = useCallback(() => {
    setPlayMode((prev) => {
      const idx = PLAY_MODE_ORDER.indexOf(prev);
      const next = PLAY_MODE_ORDER[(idx + 1) % PLAY_MODE_ORDER.length];
      onNotify(`播放模式：${PLAY_MODE_META[next].label}`, 'info');
      return next;
    });
  }, [onNotify]);

  const setSleepTimer = useCallback(
    (minutes: number) => {
      setSleepTimerMinutes(minutes);
      if (minutes <= 0) {
        setSleepEndsAt(null);
        onNotify('已关闭定时暂停。', 'info');
      } else {
        setSleepEndsAt(Date.now() + minutes * 60 * 1000);
        onNotify(`将在 ${minutes} 分钟后自动暂停播放。`, 'info');
      }
    },
    [onNotify]
  );

  // Media element event handlers
  const handleMediaTimeUpdate = useCallback(
    (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const el = e.currentTarget;
      const cur = el.currentTime || 0;
      const dur = el.duration || 0;
      setCurrentTime(cur);
      if (Number.isFinite(dur) && dur > 0) {
        setDuration(dur);
        if (currentSong && currentSong.lyrics.length > 0) {
          const idx = Math.min(
            currentSong.lyrics.length - 1,
            Math.floor((cur / dur) * currentSong.lyrics.length)
          );
          setActiveLyricLine(idx);
        }
        if (
          currentSongId !== null &&
          dur > 5 &&
          cur / dur >= 0.8 &&
          completedThisPlayRef.current !== currentSongId
        ) {
          completedThisPlayRef.current = currentSongId;
          onTrackCompleted(currentSongId);
        }
      }
    },
    [currentSong, currentSongId, onTrackCompleted]
  );

  const handleMediaLoadedMetadata = useCallback((e: React.SyntheticEvent<HTMLMediaElement>) => {
    const dur = e.currentTarget.duration;
    if (Number.isFinite(dur) && dur > 0) {
      setDuration(dur);
    }
  }, []);

  const handleMediaEnded = useCallback(() => {
    handleEndedRef.current();
  }, []);

  const handleMediaError = useCallback(() => {
    if (!activeMediaUrl) return;
    setIsPlaying(false);
    onNotify('当前音视频资源加载失败，可切换为演示朗读或重新配置素材源。', 'error');
  }, [activeMediaUrl, onNotify]);

  // Sync Media Session API for Bluetooth / XiaoAi speaker & lock-screen controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentSong) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${currentSong.code} ${currentSong.titleZh}`,
        artist: currentSong.titleEn,
        album: '儿歌听读台 · Kids Song Hub',
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
    } catch {
      // Ignore unsupported Media Session handlers
    }
  }, [currentSong, playNext, playPrev, togglePlay]);

  return {
    audioRef,
    videoRef,
    currentSong,
    currentSongId,
    currentBinding,
    activeMediaUrl,
    isUsingDemoSpeech,
    queue,
    isPlaying,
    mediaKind,
    playMode,
    playbackRate,
    currentTime,
    duration,
    activeLyricLine,
    isExpanded,
    sleepTimerMinutes,
    sleepEndsAt,
    setIsExpanded,
    setPlaybackRate,
    setSleepTimer,
    playSong,
    togglePlay,
    playNext,
    playPrev,
    seekTo,
    switchMediaKind,
    cyclePlayMode,
    handleMediaTimeUpdate,
    handleMediaLoadedMetadata,
    handleMediaEnded,
    handleMediaError,
  };
}
