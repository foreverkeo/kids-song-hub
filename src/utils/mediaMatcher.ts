import type {
  MediaManifest,
  RemoteMediaConfig,
  RemoteTestResult,
  ScanAuditReport,
  Song,
  SongLang,
  TrackMediaBinding,
} from '../types';

const AUDIO_EXTS = new Set(['mp3', 'm4a', 'wav', 'ogg', 'aac', 'flac']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v']);
const LYRICS_EXTS = new Set(['pdf', 'txt', 'lrc']);
const CJK_RE = /[\u4e00-\u9fff]/;

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(0, idx) : filename;
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\s\-_'"’‘“”()（）[\]【】!?！？,.，。&]/g, '');
}

function pathIndicatesChinese(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return (
    lower.includes('中文') ||
    lower.includes('国语') ||
    lower.includes('汉语') ||
    lower.includes('chinese') ||
    /(?:^|[\\/])(cn|zh)(?:[\\/]|$)/.test(lower)
  );
}

export function detectSongLangFromText(text: string): SongLang {
  return CJK_RE.test(text) ? 'zh' : 'en';
}

/**
 * Safely encodes each segment of a relative path so Chinese characters, spaces,
 * `&`, and full-width `？` resolve reliably across static servers & NAS WebDAV.
 */
export function encodeRelativePath(relativePath: string): string {
  return relativePath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((seg) => seg.length > 0 && seg !== '.')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function resolveMediaUrl(baseUrl: string, pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const encodedPath = encodeRelativePath(trimmed);
  if (!cleanBase) return encodedPath;
  return `${cleanBase}/${encodedPath}`;
}

function isBilingualLyricsFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return (
    lower.includes('中英') ||
    lower.includes('双语') ||
    lower.includes('bilingual') ||
    lower.includes('拼音') ||
    lower.includes('_cn') ||
    lower.includes('-cn') ||
    lower.includes('_zh') ||
    lower.includes('-zh') ||
    lower.includes('双语版')
  );
}

function isEnglishOnlyLyricsFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return (
    lower.includes('纯英') ||
    lower.includes('全英') ||
    lower.includes('纯汉字') ||
    lower.includes('english') ||
    lower.includes('en-only') ||
    lower.includes('_en') ||
    lower.includes('-en')
  );
}

function matchTrackId(fileName: string, relPath: string, songs: Song[]): number | null {
  const byId = new Set(songs.map((s) => s.id));
  const stem = stripExtension(fileName).trim();
  const isZhFolder = pathIndicatesChinese(relPath);

  // 1. Explicit Chinese prefix: C01..C60 / CN01..CN60 / ZH01..ZH60 -> id 100 + n
  const cnMatch = stem.match(/^(?:c|cn|zh)[\s_-]*0*(\d{1,3})(?:[\s._\-—–]|$)/i);
  if (cnMatch) {
    const cnId = 100 + Number.parseInt(cnMatch[1], 10);
    if (byId.has(cnId)) return cnId;
  }

  // 2. Leading track number e.g. "01 Hello.mp3", "101 找朋友.mp3", "Track 05 ..."
  const leadingMatch = stem.match(/^(?:track[\s_-]*)?(\d{1,3})(?:[\s._\-—–]|$)/i);
  if (leadingMatch) {
    const num = Number.parseInt(leadingMatch[1], 10);
    // Explicit 101..160 matches Chinese catalog directly
    if (num >= 101 && byId.has(num)) return num;
    // 01..60 inside a Chinese directory maps to 100 + num
    if (isZhFolder && num >= 1 && num <= 99 && byId.has(100 + num)) {
      return 100 + num;
    }
    if (byId.has(num)) return num;
  }

  // 3. Bracketed track number e.g. "[C01] 找朋友" or "[01] Hello"
  const bracketCn = relPath.match(/[\[(【](?:c|cn|zh)0*(\d{1,3})[\])】]/i);
  if (bracketCn) {
    const cnId = 100 + Number.parseInt(bracketCn[1], 10);
    if (byId.has(cnId)) return cnId;
  }
  const bracketMatch = relPath.match(/[\[(【](\d{1,3})[\])】]/);
  if (bracketMatch) {
    const num = Number.parseInt(bracketMatch[1], 10);
    if (isZhFolder && num >= 1 && num <= 99 && byId.has(100 + num)) {
      return 100 + num;
    }
    if (byId.has(num)) return num;
  }

  // 4. Normalized Chinese or English title matching (works for unnumbered "两只老虎.mp3")
  const normStem = normalizeTitle(stem);
  if (normStem.length >= 2) {
    for (const song of songs) {
      if (
        normalizeTitle(song.titleZh) === normStem ||
        normalizeTitle(song.titleEn) === normStem
      ) {
        return song.id;
      }
    }
    const sortedSongs = [...songs].sort(
      (a, b) => Math.max(b.titleEn.length, b.titleZh.length) - Math.max(a.titleEn.length, a.titleZh.length)
    );
    for (const song of sortedSongs) {
      const nEn = normalizeTitle(song.titleEn);
      const nZh = normalizeTitle(song.titleZh);
      if (
        (nZh.length >= 2 && normStem.includes(nZh)) ||
        (nEn.length >= 4 && normStem.includes(nEn))
      ) {
        return song.id;
      }
    }
  }

  return null;
}

function buildCustomSongFromFile(
  id: number,
  customIndex: number,
  stem: string,
  relPath: string
): Song {
  const cleanTitle = stem.replace(/^[_\-\s]+|[_\-\s]+$/g, '').trim() || `自建曲目 ${customIndex}`;
  const lang: SongLang =
    pathIndicatesChinese(relPath) || detectSongLangFromText(cleanTitle) === 'zh' ? 'zh' : 'en';
  return {
    id,
    code: `X${String(customIndex).padStart(2, '0')}`,
    lang,
    titleZh: cleanTitle,
    titleEn: lang === 'zh' ? 'Custom Chinese Track' : cleanTitle,
    stageId: 'greetings',
    durationHint: '--:--',
    isCustom: true,
    lyrics: [
      {
        zh: `已自动导入自建${lang === 'zh' ? '中文' : '英文'}曲目：《${cleanTitle}》`,
        en: lang === 'zh' ? 'Auto-imported from local folder or NAS manifest.' : cleanTitle,
      },
    ],
  };
}

export function revokeBindingsBlobUrls(bindings: Record<number, TrackMediaBinding>): void {
  const seen = new Set<string>();
  Object.values(bindings).forEach((b) => {
    const urls = [b.audioUrl, b.videoUrl, b.lyricsBilingualUrl, b.lyricsEnglishUrl];
    urls.forEach((url) => {
      if (url && url.startsWith('blob:') && !seen.has(url)) {
        seen.add(url);
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke errors
        }
      }
    });
  });
}

export function matchLocalFiles(
  fileList: FileList | File[],
  songs: Song[]
): {
  bindings: Record<number, TrackMediaBinding>;
  customSongs: Song[];
  audit: ScanAuditReport;
} {
  const files = Array.from(fileList);
  const bindings: Record<number, TrackMediaBinding> = {};
  const customSongs: Song[] = [];
  const customByStem = new Map<string, number>();
  const unmatchedFiles: string[] = [];

  let nextCustomId = 1001;
  let audioCount = 0;
  let audioBytes = 0;
  let videoCount = 0;
  let videoBytes = 0;
  let pdfCount = 0;
  let pdfBytes = 0;

  let rootFolderName = '本地文件夹';
  if (files.length > 0) {
    const rel = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath;
    if (rel && rel.includes('/')) {
      rootFolderName = rel.split('/')[0];
    }
  }

  const ensureBinding = (id: number): TrackMediaBinding => {
    if (!bindings[id]) {
      bindings[id] = { isBlobUrl: true };
    }
    return bindings[id];
  };

  const sortedFiles = [...files].sort((a, b) => {
    const ra = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
    const rb = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
    return ra.localeCompare(rb, 'zh-CN');
  });

  for (const file of sortedFiles) {
    const ext = getExtension(file.name);
    const isAudio = AUDIO_EXTS.has(ext);
    const isVideo = VIDEO_EXTS.has(ext);
    const isLyrics = LYRICS_EXTS.has(ext);
    if (!isAudio && !isVideo && !isLyrics) continue;

    const relPath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;

    if (isAudio) {
      audioCount += 1;
      audioBytes += file.size;
    } else if (isVideo) {
      videoCount += 1;
      videoBytes += file.size;
    } else if (isLyrics) {
      pdfCount += 1;
      pdfBytes += file.size;
    }

    let trackId = matchTrackId(file.name, relPath, songs);

    // Auto-import unmatched audio/video files as custom tracks (great for extra Chinese songs!)
    if (trackId === null && (isAudio || isVideo)) {
      const stem = stripExtension(file.name).trim();
      const stemKey = normalizeTitle(stem);
      if (stemKey && customByStem.has(stemKey)) {
        trackId = customByStem.get(stemKey)!;
      } else {
        trackId = nextCustomId;
        nextCustomId += 1;
        const customSong = buildCustomSongFromFile(
          trackId,
          customSongs.length + 1,
          stem,
          relPath
        );
        customSongs.push(customSong);
        if (stemKey) customByStem.set(stemKey, trackId);
      }
    }

    if (trackId === null) {
      unmatchedFiles.push(relPath);
      continue;
    }

    const binding = ensureBinding(trackId);
    const blobUrl = URL.createObjectURL(file);

    if (isAudio) {
      if (!binding.audioUrl) {
        binding.audioUrl = blobUrl;
        binding.audioFileName = file.name;
      } else {
        URL.revokeObjectURL(blobUrl);
      }
    } else if (isVideo) {
      if (!binding.videoUrl) {
        binding.videoUrl = blobUrl;
        binding.videoFileName = file.name;
      } else {
        URL.revokeObjectURL(blobUrl);
      }
    } else if (isLyrics) {
      if (isEnglishOnlyLyricsFile(relPath)) {
        if (!binding.lyricsEnglishUrl) {
          binding.lyricsEnglishUrl = blobUrl;
          binding.lyricsEnglishName = file.name;
        } else {
          URL.revokeObjectURL(blobUrl);
        }
      } else if (isBilingualLyricsFile(relPath)) {
        if (!binding.lyricsBilingualUrl) {
          binding.lyricsBilingualUrl = blobUrl;
          binding.lyricsBilingualName = file.name;
        } else {
          URL.revokeObjectURL(blobUrl);
        }
      } else if (!binding.lyricsBilingualUrl) {
        binding.lyricsBilingualUrl = blobUrl;
        binding.lyricsBilingualName = file.name;
      } else if (!binding.lyricsEnglishUrl) {
        binding.lyricsEnglishUrl = blobUrl;
        binding.lyricsEnglishName = file.name;
      } else {
        URL.revokeObjectURL(blobUrl);
      }
    }
  }

  const missingAudioTracks: number[] = [];
  const missingVideoTracks: number[] = [];
  let matchedTracksCount = 0;
  let completeFourTypeCount = 0;

  for (const song of songs) {
    const b = bindings[song.id];
    const hasAny =
      b && (b.audioUrl || b.videoUrl || b.lyricsBilingualUrl || b.lyricsEnglishUrl);
    if (hasAny) matchedTracksCount += 1;
    if (!b?.audioUrl) missingAudioTracks.push(song.id);
    if (!b?.videoUrl) missingVideoTracks.push(song.id);
    if (b?.audioUrl && b?.videoUrl && b?.lyricsBilingualUrl && b?.lyricsEnglishUrl) {
      completeFourTypeCount += 1;
    }
  }

  const toMB = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

  return {
    bindings,
    customSongs,
    audit: {
      sourceName: rootFolderName,
      scannedAt: new Date().toISOString(),
      totalFilesScanned: audioCount + videoCount + pdfCount,
      audioCount,
      audioSizeMB: toMB(audioBytes),
      videoCount,
      videoSizeMB: toMB(videoBytes),
      pdfCount,
      pdfSizeMB: toMB(pdfBytes),
      matchedTracksCount,
      completeFourTypeCount,
      customTracksCount: customSongs.length,
      missingAudioTracks,
      missingVideoTracks,
      unmatchedFiles: unmatchedFiles.slice(0, 60),
    },
  };
}

function applyPattern(pattern: string, song: Song): string {
  return pattern
    .replace(/\{code\}/g, song.code)
    .replace(/\{id\}/g, String(song.id))
    .replace(/\{lang\}/g, song.lang)
    .replace(/\{titleEn\}/g, song.titleEn)
    .replace(/\{titleZh\}/g, song.titleZh);
}

export function buildRemoteBindings(
  config: RemoteMediaConfig,
  songs: Song[]
): Record<number, TrackMediaBinding> {
  const baseUrl = config.baseUrl.trim();
  if (!baseUrl) return {};

  const bindings: Record<number, TrackMediaBinding> = {};
  for (const song of songs) {
    const binding: TrackMediaBinding = { isBlobUrl: false };
    if (config.audioPattern.trim()) {
      binding.audioUrl = resolveMediaUrl(baseUrl, applyPattern(config.audioPattern, song));
      binding.audioFileName = applyPattern(config.audioPattern, song).split('/').pop();
    }
    if (config.videoPattern.trim()) {
      binding.videoUrl = resolveMediaUrl(baseUrl, applyPattern(config.videoPattern, song));
      binding.videoFileName = applyPattern(config.videoPattern, song).split('/').pop();
    }
    if (config.lyricsBiPattern.trim()) {
      binding.lyricsBilingualUrl = resolveMediaUrl(
        baseUrl,
        applyPattern(config.lyricsBiPattern, song)
      );
      binding.lyricsBilingualName = applyPattern(config.lyricsBiPattern, song).split('/').pop();
    }
    if (config.lyricsEnPattern.trim()) {
      binding.lyricsEnglishUrl = resolveMediaUrl(
        baseUrl,
        applyPattern(config.lyricsEnPattern, song)
      );
      binding.lyricsEnglishName = applyPattern(config.lyricsEnPattern, song).split('/').pop();
    }
    bindings[song.id] = binding;
  }
  return bindings;
}

export function applyManifestBindings(
  rawJson: string | MediaManifest,
  songs: Song[],
  fallbackBaseUrl = ''
):
  | {
      ok: true;
      bindings: Record<number, TrackMediaBinding>;
      customSongs: Song[];
      audit: ScanAuditReport;
      baseUrl: string;
    }
  | { ok: false; error: string } {
  try {
    const manifest: MediaManifest =
      typeof rawJson === 'string' ? (JSON.parse(rawJson) as MediaManifest) : rawJson;

    if (!manifest || !Array.isArray(manifest.tracks)) {
      return {
        ok: false,
        error: '清单格式不正确：缺少 tracks 数组。请使用 scripts/scan_media.py 生成的 catalog.json。',
      };
    }

    const baseUrl = (manifest.baseUrl || fallbackBaseUrl || '').trim();
    const validIds = new Set(songs.map((s) => s.id));
    const bindings: Record<number, TrackMediaBinding> = {};
    const customSongs: Song[] = [];
    const seenCustomIds = new Set<number>();

    let audioCount = 0;
    let videoCount = 0;
    let pdfCount = 0;

    for (const entry of manifest.tracks) {
      let id: number | null = null;
      if (typeof entry.id === 'number' && validIds.has(entry.id)) {
        id = entry.id;
      } else if (typeof entry.code === 'string') {
        const cn = entry.code.match(/^(?:c|cn|zh)0*(\d{1,3})$/i);
        if (cn) {
          const cnId = 100 + Number.parseInt(cn[1], 10);
          if (validIds.has(cnId)) id = cnId;
        } else {
          const parsed = Number.parseInt(entry.code, 10);
          if (validIds.has(parsed)) id = parsed;
        }
      }

      // Support custom tracks (e.g. id >= 1001 from scan_media.py)
      if (id === null && (entry.audio || entry.video)) {
        const candidateId =
          typeof entry.id === 'number' && entry.id >= 1000
            ? entry.id
            : 1001 + customSongs.length;
        if (!seenCustomIds.has(candidateId)) {
          seenCustomIds.add(candidateId);
          id = candidateId;
          const rawTitle = entry.titleZh || entry.titleEn || entry.code || `自建曲目 ${customSongs.length + 1}`;
          const lang: SongLang =
            entry.lang === 'zh' || entry.lang === 'en'
              ? entry.lang
              : detectSongLangFromText(rawTitle);
          customSongs.push({
            id: candidateId,
            code: entry.code || `X${String(customSongs.length + 1).padStart(2, '0')}`,
            lang,
            titleZh: entry.titleZh || rawTitle,
            titleEn: entry.titleEn || (lang === 'zh' ? 'Custom Chinese Track' : rawTitle),
            stageId: entry.stageId || 'greetings',
            durationHint: entry.durationHint || '--:--',
            isCustom: true,
            lyrics: [
              {
                zh: `已从清单导入${lang === 'zh' ? '中文' : '英文'}曲目：《${rawTitle}》`,
                en: lang === 'zh' ? 'Loaded from catalog.json manifest.' : rawTitle,
              },
            ],
          });
        }
      }

      if (id === null) continue;

      const b: TrackMediaBinding = { isBlobUrl: false };
      if (entry.audio) {
        b.audioUrl = resolveMediaUrl(baseUrl, entry.audio);
        b.audioFileName = entry.audio.split('/').pop();
        audioCount += 1;
      }
      if (entry.video) {
        b.videoUrl = resolveMediaUrl(baseUrl, entry.video);
        b.videoFileName = entry.video.split('/').pop();
        videoCount += 1;
      }
      if (entry.lyricsBilingual) {
        b.lyricsBilingualUrl = resolveMediaUrl(baseUrl, entry.lyricsBilingual);
        b.lyricsBilingualName = entry.lyricsBilingual.split('/').pop();
        pdfCount += 1;
      }
      if (entry.lyricsEnglish) {
        b.lyricsEnglishUrl = resolveMediaUrl(baseUrl, entry.lyricsEnglish);
        b.lyricsEnglishName = entry.lyricsEnglish.split('/').pop();
        pdfCount += 1;
      }
      bindings[id] = b;
    }

    const missingAudioTracks: number[] = [];
    const missingVideoTracks: number[] = [];
    let matchedTracksCount = 0;
    let completeFourTypeCount = 0;

    for (const song of songs) {
      const b = bindings[song.id];
      if (b && (b.audioUrl || b.videoUrl || b.lyricsBilingualUrl || b.lyricsEnglishUrl)) {
        matchedTracksCount += 1;
      }
      if (!b?.audioUrl) missingAudioTracks.push(song.id);
      if (!b?.videoUrl) missingVideoTracks.push(song.id);
      if (b?.audioUrl && b?.videoUrl && b?.lyricsBilingualUrl && b?.lyricsEnglishUrl) {
        completeFourTypeCount += 1;
      }
    }

    return {
      ok: true,
      bindings,
      customSongs,
      baseUrl,
      audit: {
        sourceName: baseUrl ? `清单源 (${baseUrl})` : 'catalog.json 清单',
        scannedAt: manifest.generatedAt || new Date().toISOString(),
        totalFilesScanned: audioCount + videoCount + pdfCount,
        audioCount,
        audioSizeMB: 0,
        videoCount,
        videoSizeMB: 0,
        pdfCount,
        pdfSizeMB: 0,
        matchedTracksCount,
        completeFourTypeCount,
        customTracksCount: customSongs.length,
        missingAudioTracks,
        missingVideoTracks,
        unmatchedFiles: [],
      },
    };
  } catch {
    return { ok: false, error: '无法解析 catalog.json，请确认文件内容是合法 JSON。' };
  }
}

function detectExpiryWarning(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const params = parsed.searchParams;
    const keys = Array.from(params.keys()).map((k) => k.toLowerCase());

    const hasAmzExpires = keys.includes('x-amz-expires');
    const hasExpires = keys.includes('expires');
    const hasAuthKey = keys.includes('auth_key');
    const hasSign = keys.includes('sign') || keys.includes('signature') || keys.includes('sig');
    const hasOss = keys.includes('ossaccesskeyid');

    if (hasAmzExpires) {
      const sec = Number(params.get('X-Amz-Expires') || params.get('x-amz-expires'));
      if (sec > 0 && sec <= 86400) {
        return `检测到临时签名参数 X-Amz-Expires=${sec} 秒（约 ${Math.round(sec / 60)} 分钟后失效），建议改用固定直链或 OpenList/R2 自定义域名！`;
      }
    }

    if (hasExpires) {
      const exp = Number(params.get('Expires') || params.get('expires'));
      if (Number.isFinite(exp) && exp > 1_000_000_000) {
        const diffMin = Math.round((exp * 1000 - Date.now()) / 60000);
        if (diffMin <= 0) {
          return '检测到该签名链接已过期（Expires 时间戳已过）！';
        }
        if (diffMin <= 24 * 60) {
          return `检测到临时签名链接将在约 ${diffMin} 分钟后失效（类似文章踩坑一：2 小时过期），不适合直接写死！`;
        }
      }
    }

    if (hasAuthKey || hasOss || (hasSign && (hasExpires || hasAmzExpires))) {
      return 'URL 含有签名参数，可能属于有时效的临时直链，请确认有效期。';
    }

    if (window.location.protocol === 'https:' && parsed.protocol === 'http:') {
      return '当前页面为 HTTPS，而媒体链接是 HTTP，浏览器可能因混合内容策略拦截播放。';
    }

    return undefined;
  } catch {
    return 'URL 格式不完整，请包含 https:// 或 http://。';
  }
}

/**
 * Single-point connectivity & expiry test inspired by Article Section 02.
 */
export async function testRemoteMediaUrl(url: string): Promise<RemoteTestResult> {
  const trimmed = url.trim();
  const testedAt = new Date().toLocaleTimeString('zh-CN');
  const expiryWarning = detectExpiryWarning(trimmed);

  try {
    let res = await fetch(trimmed, { method: 'HEAD', mode: 'cors' });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(trimmed, {
        method: 'GET',
        mode: 'cors',
        headers: { Range: 'bytes=0-1' },
      });
    }
    const contentType = res.headers.get('content-type') || '未知';
    const contentLength = res.headers.get('content-length') || undefined;
    return {
      url: trimmed,
      ok: res.ok || res.status === 206,
      status: res.status,
      statusText: res.statusText || (res.status === 206 ? 'Partial Content' : ''),
      contentType,
      contentLength,
      expiryWarning,
      testedAt,
    };
  } catch {
    return {
      url: trimmed,
      ok: false,
      expiryWarning,
      error:
        '请求被拦截或不可达（可能是 CORS 跨域限制、Mixed Content 混合内容、NAS 未开启公网/局域网 TLS 或链接已失效）。',
      testedAt,
    };
  }
}
