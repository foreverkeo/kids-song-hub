import { useEffect, useRef, useState } from 'react';
import { Film, Play } from 'lucide-react';
import type { Song, StageInfo } from '../types';

interface VideoThumbProps {
  song: Song;
  stage: StageInfo;
  videoUrl?: string;
  isCurrent: boolean;
}

/**
 * Lazy first-frame video cover using IntersectionObserver so the browser
 * never tries to preload 2.3GB of videos all at once (matches Article Section 04).
 */
export function VideoThumb({ song, stage, videoUrl, isCurrent }: VideoThumbProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setVideoReady(false);
    setVideoFailed(false);
  }, [videoUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || isVisible) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  const showVideoFrame = Boolean(videoUrl && isVisible && !videoFailed);
  const frameSrc = videoUrl ? `${videoUrl}#t=0.5` : '';

  return (
    <div
      ref={containerRef}
      className={`relative aspect-video w-full overflow-hidden rounded-t-2xl bg-gradient-to-br ${stage.cardGradient}`}
    >
      {/* Illustrated picture-book fallback cover */}
      <div
        className={`flex h-full w-full flex-col items-center justify-center p-3 text-center transition-opacity duration-300 ${
          videoReady ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="text-4xl drop-shadow-sm">{stage.emoji}</span>
        <span className="mt-1.5 line-clamp-1 text-xs font-bold text-ink/80">
          {song.titleEn}
        </span>
      </div>

      {/* Lazy-mounted video element for real first-frame cover */}
      {showVideoFrame && (
        <video
          src={frameSrc}
          preload="metadata"
          muted
          playsInline
          onLoadedData={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Top badges */}
      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
        <span className="rounded-lg bg-ink/75 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
          {song.code}
        </span>
        {videoUrl && !videoFailed ? (
          <span className="flex items-center gap-1 rounded-lg bg-emerald-600/85 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
            <Film className="h-3 w-3" />
            视频
          </span>
        ) : (
          <span className="rounded-lg bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-muted backdrop-blur-sm">
            朗读卡
          </span>
        )}
      </div>

      <span className="absolute bottom-2 right-2 rounded-md bg-ink/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
        {song.durationHint}
      </span>

      {/* Center hover play badge */}
      <div
        className={`absolute inset-0 flex items-center justify-center bg-ink/10 transition ${
          isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-coral text-white shadow-lg">
          <Play className="ml-0.5 h-5 w-5 fill-current" />
        </span>
      </div>
    </div>
  );
}
