import type { Song, TrackMediaBinding, XiaoAiConfig } from '../types';

export interface XiaoAiResult {
  ok: boolean;
  message: string;
  requestUrl?: string;
}

export function isMixedContentBlocked(serverUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(serverUrl);
    return window.location.protocol === 'https:' && parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildXiaoAiRequestUrl(
  config: XiaoAiConfig,
  song: Song,
  binding?: TrackMediaBinding
): { ok: true; url: string; modeUsed: 'playurl' | 'cmd' } | { ok: false; error: string } {
  const base = config.serverUrl.trim().replace(/\/+$/, '');
  if (!base) {
    return { ok: false, error: '请先在「素材源与小爱」中填写 XiaoMusic 服务地址。' };
  }
  const did = config.deviceId.trim();
  const canPlayDirectUrl =
    config.mode === 'playurl' &&
    Boolean(binding?.audioUrl) &&
    /^https?:\/\//i.test(binding?.audioUrl || '');

  if (canPlayDirectUrl && binding?.audioUrl) {
    const params = new URLSearchParams();
    if (did) params.set('did', did);
    params.set('url', binding.audioUrl);
    return {
      ok: true,
      url: `${base}/playurl?${params.toString()}`,
      modeUsed: 'playurl',
    };
  }

  // Fallback to XiaoMusic voice command mode (matches local song name in NAS folder)
  const songName = song.lang === 'zh' ? song.titleZh : song.titleEn;
  const params = new URLSearchParams();
  if (did) params.set('did', did);
  params.set('cmd', `播放歌曲 ${songName}`);
  return {
    ok: true,
    url: `${base}/cmd?${params.toString()}`,
    modeUsed: 'cmd',
  };
}

export async function pushSongToXiaoAi(
  config: XiaoAiConfig,
  song: Song,
  binding?: TrackMediaBinding
): Promise<XiaoAiResult> {
  const built = buildXiaoAiRequestUrl(config, song, binding);
  if (!built.ok) {
    return { ok: false, message: built.error };
  }

  if (isMixedContentBlocked(config.serverUrl)) {
    return {
      ok: false,
      requestUrl: built.url,
      message:
        '当前页面是 HTTPS，浏览器会拦截对局域网 HTTP XiaoMusic 的请求。请给 XiaoMusic 配置 HTTPS 反代（如 Cloudflare Tunnel / Caddy），或直接使用手机蓝牙连接小爱音箱播放，也可复制下方指令手动打开。',
    };
  }

  try {
    const res = await fetch(built.url, { method: 'GET', mode: 'cors' });
    if (res.ok) {
      const cmdSongName = song.lang === 'zh' ? song.titleZh : song.titleEn;
      return {
        ok: true,
        requestUrl: built.url,
        message:
          built.modeUsed === 'playurl'
            ? `已通过直链投送《${song.titleZh}》到小爱音箱`
            : `已发送语音指令「播放歌曲 ${cmdSongName}」到小爱音箱`,
      };
    }
    return {
      ok: false,
      requestUrl: built.url,
      message: `XiaoMusic 返回状态 ${res.status}，请检查设备 ID (did) 和服务配置。`,
    };
  } catch {
    return {
      ok: false,
      requestUrl: built.url,
      message:
        '无法连接到 XiaoMusic（可能是 CORS 跨域未开启、局域网不可达或地址填写有误）。',
    };
  }
}

export async function testXiaoAiConnection(config: XiaoAiConfig): Promise<XiaoAiResult> {
  const base = config.serverUrl.trim().replace(/\/+$/, '');
  if (!base) {
    return { ok: false, message: '请先填写 XiaoMusic 服务地址，例如 https://xiaoai.yourdomain.com' };
  }
  if (isMixedContentBlocked(base)) {
    return {
      ok: false,
      message:
        '检测到 Mixed Content 限制：HTTPS 网页无法直接请求 HTTP 局域网地址。建议给飞牛 NAS 上的 XiaoMusic 配置 HTTPS 反代，或在本地 HTTP 环境下打开使用。',
    };
  }
  const testUrl = `${base}/getversion`;
  try {
    const res = await fetch(testUrl, { method: 'GET', mode: 'cors' });
    if (res.ok) {
      const text = await res.text();
      return {
        ok: true,
        requestUrl: testUrl,
        message: `XiaoMusic 连接成功！响应：${text.slice(0, 80)}`,
      };
    }
    return {
      ok: false,
      requestUrl: testUrl,
      message: `服务有响应但状态码为 ${res.status}，请确认地址正确。`,
    };
  } catch {
    return {
      ok: false,
      requestUrl: testUrl,
      message: '连接失败：请确认 XiaoMusic 已运行、允许跨域且网络可达。',
    };
  }
}
