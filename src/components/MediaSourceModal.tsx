import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Globe,
  Loader2,
  Speaker,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  MediaSourceType,
  RemoteMediaConfig,
  RemoteTestResult,
  ScanAuditReport,
  XiaoAiConfig,
} from '../types';
import { testRemoteMediaUrl } from '../utils/mediaMatcher';
import { isMixedContentBlocked, testXiaoAiConnection } from '../utils/xiaoai';

interface MediaSourceModalProps {
  isOpen: boolean;
  mediaSource: MediaSourceType;
  totalBuiltInSongs: number;
  auditReport: ScanAuditReport | null;
  remoteConfig: RemoteMediaConfig;
  lastManifestUrl: string;
  xiaoAiConfig: XiaoAiConfig;
  onClose: () => void;
  onSelectLocalFiles: (files: FileList) => void;
  onApplyRemoteConfig: (config: RemoteMediaConfig) => void;
  onImportManifestJson: (rawJson: string, fallbackBaseUrl?: string) => void;
  onLoadManifestUrl: (manifestUrl: string) => Promise<void>;
  onResetToDemo: () => void;
  onSaveXiaoAiConfig: (config: XiaoAiConfig) => void;
}

type ModalTab = 'local' | 'remote' | 'xiaoai';

export function MediaSourceModal({
  isOpen,
  mediaSource,
  totalBuiltInSongs,
  auditReport,
  remoteConfig,
  lastManifestUrl,
  xiaoAiConfig,
  onClose,
  onSelectLocalFiles,
  onApplyRemoteConfig,
  onImportManifestJson,
  onLoadManifestUrl,
  onResetToDemo,
  onSaveXiaoAiConfig,
}: MediaSourceModalProps) {
  const [tab, setTab] = useState<ModalTab>('local');
  const [localRemote, setLocalRemote] = useState<RemoteMediaConfig>(remoteConfig);
  const [manifestUrl, setManifestUrl] = useState(lastManifestUrl);
  const [testUrl, setTestUrl] = useState('');
  const [testingRemote, setTestingRemote] = useState(false);
  const [testResult, setTestResult] = useState<RemoteTestResult | null>(null);
  const [loadingManifest, setLoadingManifest] = useState(false);

  const [localXiaoAi, setLocalXiaoAi] = useState<XiaoAiConfig>(xiaoAiConfig);
  const [testingXiaoAi, setTestingXiaoAi] = useState(false);
  const [xiaoAiTestMsg, setXiaoAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleManifestFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportManifestJson(reader.result, localRemote.baseUrl);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleRunRemoteTest = async () => {
    const urlToTest =
      testUrl.trim() ||
      (localRemote.baseUrl.trim()
        ? `${localRemote.baseUrl.trim().replace(/\/+$/, '')}/${localRemote.audioPattern
            .replace(/\{code\}/g, '01')
            .replace(/\{id\}/g, '1')}`
        : '');
    if (!urlToTest) return;
    setTestingRemote(true);
    setTestResult(null);
    const result = await testRemoteMediaUrl(urlToTest);
    setTestResult(result);
    setTestingRemote(false);
  };

  const handleRunXiaoAiTest = async () => {
    setTestingXiaoAi(true);
    setXiaoAiTestMsg(null);
    const res = await testXiaoAiConnection(localXiaoAi);
    setXiaoAiTestMsg({ ok: res.ok, text: res.message });
    setTestingXiaoAi(false);
  };

  const mixedContentHint =
    localXiaoAi.serverUrl.trim() && isMixedContentBlocked(localXiaoAi.serverUrl.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-3 backdrop-blur-sm sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-paper shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-900/10 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-ink">素材源整合与小爱音箱联动</h2>
            <p className="text-xs text-muted">
              当前源：
              <strong className="ml-1 text-coral">
                {mediaSource === 'demo'
                  ? '演示朗读模式'
                  : mediaSource === 'local-folder'
                    ? '本地文件夹'
                    : mediaSource === 'remote-url'
                      ? '远程 Base URL'
                      : 'catalog.json 清单'}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted hover:bg-cream hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-1.5 border-b border-amber-900/10 bg-white/60 px-5 py-2.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              tab === 'local' ? 'bg-ink text-white' : 'text-muted hover:bg-cream hover:text-ink'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>本地/挂载盘</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('remote')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              tab === 'remote' ? 'bg-ink text-white' : 'text-muted hover:bg-cream hover:text-ink'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>NAS / 网盘远程源</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('xiaoai')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              tab === 'xiaoai' ? 'bg-ink text-white' : 'text-muted hover:bg-cream hover:text-ink'
            }`}
          >
            <Speaker className="h-3.5 w-3.5" />
            <span>小爱音箱</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === 'local' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
                <h3 className="text-sm font-extrabold text-ink">
                  一键选择儿歌文件夹（零上传 · 隐私安全）
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  直接选中电脑硬盘、移动硬盘或已挂载为本地盘符（SMB/WebDAV）的飞牛 NAS 儿歌目录。
                  程序会自动配对英文（<code>01–99</code>）、中文（<code>C01–C60</code>、<code>中文/</code>目录或歌名模糊匹配），
                  <strong>未匹配到的额外中文/英文音视频也会自动导入为自建曲目</strong>，文件不会上传到任何服务器。
                </p>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-full bg-coral px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-coral/90"
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>选择儿歌素材文件夹</span>
                  </button>
                  <input
                    ref={folderInputRef}
                    type="file"
                    multiple
                    // @ts-expect-error webkitdirectory is supported across Chromium/Safari/Firefox
                    webkitdirectory=""
                    directory=""
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onSelectLocalFiles(e.target.files);
                      }
                      e.target.value = '';
                    }}
                  />

                  {mediaSource !== 'demo' && (
                    <button
                      type="button"
                      onClick={onResetToDemo}
                      className="flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-white px-4 py-2 text-xs font-bold text-muted hover:bg-cream hover:text-ink"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>切回演示朗读</span>
                    </button>
                  )}
                </div>

                <p className="mt-3 text-[11px] text-muted">
                  提示：兼容 Google AI Studio 预览沙盒 iframe。每次刷新页面后需重新点选一次文件夹（浏览器安全机制）。
                </p>
              </div>

              {/* WorkBuddy-style Audit Report */}
              {auditReport && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>资源盘点报告 · {auditReport.sourceName}</span>
                    </div>
                    <span className="text-[11px] text-emerald-800/75">
                      共扫描 {auditReport.totalFilesScanned} 个媒体文件
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-xl bg-white/85 p-2.5 text-center">
                      <div className="text-lg font-extrabold text-ink">{auditReport.audioCount}</div>
                      <div className="text-[11px] text-muted">
                        音频{auditReport.audioSizeMB > 0 ? ` · ${auditReport.audioSizeMB}MB` : ''}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/85 p-2.5 text-center">
                      <div className="text-lg font-extrabold text-ink">{auditReport.videoCount}</div>
                      <div className="text-[11px] text-muted">
                        视频{auditReport.videoSizeMB > 0 ? ` · ${auditReport.videoSizeMB}MB` : ''}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/85 p-2.5 text-center">
                      <div className="text-lg font-extrabold text-ink">{auditReport.pdfCount}</div>
                      <div className="text-[11px] text-muted">
                        歌词PDF{auditReport.pdfSizeMB > 0 ? ` · ${auditReport.pdfSizeMB}MB` : ''}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/85 p-2.5 text-center">
                      <div className="text-lg font-extrabold text-emerald-700">
                        {auditReport.matchedTracksCount}/{totalBuiltInSongs}
                      </div>
                      <div className="text-[11px] text-muted">
                        已匹配曲目
                        {auditReport.customTracksCount ? ` (+${auditReport.customTracksCount}自建)` : ''}
                      </div>
                    </div>
                  </div>

                  {auditReport.unmatchedFiles.length > 0 && (
                    <details className="mt-3 rounded-xl bg-white/80 p-2.5 text-xs">
                      <summary className="cursor-pointer font-bold text-amber-800">
                        有 {auditReport.unmatchedFiles.length} 个文件未自动匹配（点击展开查看）
                      </summary>
                      <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-[11px] text-muted">
                        {auditReport.unmatchedFiles.map((name) => (
                          <li key={name} className="truncate">
                            • {name}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'remote' && (
            <div className="space-y-4">
              {/* Manifest Import */}
              <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
                <h3 className="text-sm font-extrabold text-ink">
                  方式 A：导入统一索引清单（catalog.json）
                </h3>
                <p className="mt-1 text-xs text-muted">
                  适合把<strong>网盘（OpenList/AList 聚合）+ 硬盘 + 飞牛 NAS</strong>整理到一个目录后，运行项目自带的{' '}
                  <code className="rounded bg-cream px-1 py-0.5 text-[11px]">
                    python scripts/scan_media.py
                  </code>{' '}
                  生成清单，自动处理中文、空格、<code>&amp;</code> 和全角问号编码。
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={manifestUrl}
                    onChange={(e) => setManifestUrl(e.target.value)}
                    placeholder="https://nas.example.com/kids/catalog.json"
                    className="flex-1 rounded-xl border border-amber-900/15 bg-paper px-3 py-2 text-xs text-ink focus:border-coral focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={loadingManifest || !manifestUrl.trim()}
                    onClick={async () => {
                      setLoadingManifest(true);
                      await onLoadManifestUrl(manifestUrl.trim());
                      setLoadingManifest(false);
                    }}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {loadingManifest && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>加载远程清单</span>
                  </button>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => manifestInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-paper px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-cream"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>上传本地 catalog.json</span>
                  </button>
                  <input
                    ref={manifestInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleManifestFile}
                  />
                </div>
              </div>

              {/* Base URL Template */}
              <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
                <h3 className="text-sm font-extrabold text-ink">
                  方式 B：统一 Base URL + 路径模板（Cloudflare R2 / NAS / OpenList）
                </h3>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-muted">Base URL（支持 HTTPS 直链）</label>
                    <input
                      type="text"
                      value={localRemote.baseUrl}
                      onChange={(e) =>
                        setLocalRemote((prev) => ({ ...prev, baseUrl: e.target.value }))
                      }
                      placeholder="https://media.yourdomain.com/kids-songs"
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-2 text-xs text-ink focus:border-coral focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted">音频模板（支持 {'{code}'}, {'{titleEn}'}）</label>
                    <input
                      type="text"
                      value={localRemote.audioPattern}
                      onChange={(e) =>
                        setLocalRemote((prev) => ({ ...prev, audioPattern: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted">视频模板</label>
                    <input
                      type="text"
                      value={localRemote.videoPattern}
                      onChange={(e) =>
                        setLocalRemote((prev) => ({ ...prev, videoPattern: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted">中英 PDF 模板</label>
                    <input
                      type="text"
                      value={localRemote.lyricsBiPattern}
                      onChange={(e) =>
                        setLocalRemote((prev) => ({ ...prev, lyricsBiPattern: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted">纯英 PDF 模板</label>
                    <input
                      type="text"
                      value={localRemote.lyricsEnPattern}
                      onChange={(e) =>
                        setLocalRemote((prev) => ({ ...prev, lyricsEnPattern: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={!localRemote.baseUrl.trim()}
                    onClick={() => onApplyRemoteConfig(localRemote)}
                    className="rounded-full bg-coral px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-coral/90 disabled:opacity-50"
                  >
                    应用远程模板（自动编码中文/空格）
                  </button>
                </div>
              </div>

              {/* Single-point URL Test (Article Section 02) */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <h3 className="text-sm font-extrabold text-amber-900">
                  单点链接实测（避坑：2 小时过期签名直链检测）
                </h3>
                <p className="mt-1 text-[11px] text-amber-800/85">
                  借鉴原文章经验：批量写入前先拿 1 个 MP3/PDF 链接实测连通性、CORS 和签名有效期。
                </p>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={testUrl}
                    onChange={(e) => setTestUrl(e.target.value)}
                    placeholder="留空则默认测 Base URL 的 01 号音频，或粘贴任意测试直链"
                    className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={testingRemote}
                    onClick={handleRunRemoteTest}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {testingRemote && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>立即实测</span>
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`mt-3 rounded-xl border p-3 text-xs ${
                      testResult.ok
                        ? 'border-emerald-200 bg-white text-emerald-900'
                        : 'border-rose-200 bg-white text-rose-800'
                    }`}
                  >
                    <div className="font-bold">
                      {testResult.ok
                        ? `✅ 链接可达（HTTP ${testResult.status}）· ${testResult.contentType}`
                        : '❌ 测试未通过'}
                      <span className="ml-2 font-normal text-muted">{testResult.testedAt}</span>
                    </div>
                    {testResult.error && <p className="mt-1">{testResult.error}</p>}
                    {testResult.expiryWarning && (
                      <p className="mt-1.5 flex items-start gap-1 font-semibold text-amber-800">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{testResult.expiryWarning}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'xiaoai' && (
            <div className="space-y-4">
              {/* Path 1: Bluetooth */}
              <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
                <h3 className="text-sm font-extrabold text-ink">路径 1：手机/平板蓝牙直连小爱（零配置）</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  直接喊“小爱同学，打开蓝牙”，手机连上小爱音箱后打开本网页即可播放。应用已内置{' '}
                  <strong>Media Session API</strong>，支持锁屏切歌与歌名显示。
                </p>
              </div>

              {/* Path 2: XiaoMusic */}
              <div className="rounded-2xl border border-amber-900/10 bg-white p-4 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-ink">
                    路径 2：NAS 部署 XiaoMusic（网页一键投送 + 语音点播）
                  </h3>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={localXiaoAi.enabled}
                      onChange={(e) =>
                        setLocalXiaoAi((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-coral"
                    />
                    <span>启用投送按钮</span>
                  </label>
                </div>
                <p className="mt-1 text-xs text-muted">
                  在飞牛 NAS（fnOS）上用 Docker 部署 <code>XiaoMusic</code>，并让它与本网页指向同一个儿歌目录（可用 OpenList 挂载网盘到 NAS），就能同时实现网页点播和对着小爱喊“播放歌曲 XXX”。
                </p>

                <div className="mt-3 space-y-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-muted">XiaoMusic 服务地址</label>
                    <input
                      type="text"
                      value={localXiaoAi.serverUrl}
                      onChange={(e) =>
                        setLocalXiaoAi((prev) => ({ ...prev, serverUrl: e.target.value }))
                      }
                      placeholder="https://xiaoai.yourdomain.com（推荐 HTTPS 反代）"
                      className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-2 text-xs text-ink focus:border-coral focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-bold text-muted">设备 ID (did，可选)</label>
                      <input
                        type="text"
                        value={localXiaoAi.deviceId}
                        onChange={(e) =>
                          setLocalXiaoAi((prev) => ({ ...prev, deviceId: e.target.value }))
                        }
                        placeholder="在 XiaoMusic 后台查看"
                        className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted">投送模式</label>
                      <select
                        value={localXiaoAi.mode}
                        onChange={(e) =>
                          setLocalXiaoAi((prev) => ({
                            ...prev,
                            mode: e.target.value === 'cmd' ? 'cmd' : 'playurl',
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-amber-900/15 bg-paper px-3 py-2 text-xs font-semibold"
                      >
                        <option value="playurl">优先直链播放（playurl）</option>
                        <option value="cmd">语音指令点播（cmd）</option>
                      </select>
                    </div>
                  </div>
                </div>

                {mixedContentHint && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      当前网页为 HTTPS，直接请求 HTTP 局域网地址会被浏览器拦截（Mixed Content）。建议给飞牛 NAS 上的 XiaoMusic 配一个 HTTPS 域名反代，或改用蓝牙直连。
                    </span>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSaveXiaoAiConfig(localXiaoAi)}
                    className="rounded-full bg-coral px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-coral/90"
                  >
                    保存小爱配置
                  </button>
                  <button
                    type="button"
                    disabled={testingXiaoAi}
                    onClick={handleRunXiaoAiTest}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-paper px-4 py-2 text-xs font-bold text-ink hover:bg-cream disabled:opacity-50"
                  >
                    {testingXiaoAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>测试连接</span>
                  </button>
                </div>

                {xiaoAiTestMsg && (
                  <div
                    className={`mt-3 rounded-xl border p-2.5 text-xs font-semibold ${
                      xiaoAiTestMsg.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {xiaoAiTestMsg.text}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
