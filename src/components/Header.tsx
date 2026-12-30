import {
  CalendarCheck2,
  FolderCog,
  Heart,
  Layers,
  LayoutGrid,
  ListMusic,
  PlaySquare,
  Radio,
} from 'lucide-react';
import type { ActiveTab, LangFilter, MediaSourceType } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  langFilter: LangFilter;
  onChangeLangFilter: (filter: LangFilter) => void;
  totalSongs: number;
  zhCount: number;
  enCount: number;
  mediaSource: MediaSourceType;
  matchedCount: number;
  carryOverCount: number;
  onOpenSourceModal: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof CalendarCheck2 }[] = [
  { id: 'today', label: '今日要听', icon: CalendarCheck2 },
  { id: 'audio-lib', label: '曲库', icon: ListMusic },
  { id: 'video-lib', label: '视频库', icon: LayoutGrid },
  { id: 'stage-audio', label: '分级曲库', icon: Layers },
  { id: 'stage-video', label: '分级视频', icon: PlaySquare },
  { id: 'progress', label: '收藏与进度', icon: Heart },
];

const SOURCE_BADGE: Record<MediaSourceType, { label: string; dot: string }> = {
  demo: { label: '演示朗读模式', dot: 'bg-amber-400' },
  'local-folder': { label: '本地文件夹', dot: 'bg-emerald-500' },
  'remote-url': { label: '远程 URL 源', dot: 'bg-sky-500' },
  manifest: { label: 'JSON 清单源', dot: 'bg-indigo-500' },
};

export function Header({
  activeTab,
  onChangeTab,
  langFilter,
  onChangeLangFilter,
  totalSongs,
  zhCount,
  enCount,
  mediaSource,
  matchedCount,
  carryOverCount,
  onOpenSourceModal,
}: HeaderProps) {
  const badge = SOURCE_BADGE[mediaSource];
  const langOptions: { id: LangFilter; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: totalSongs },
    { id: 'zh', label: '中文', count: zhCount },
    { id: 'en', label: '英文', count: enCount },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-amber-900/10 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('today')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amberWarm to-coral text-white shadow-sm">
              <Radio className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                  儿歌听读台
                </h1>
                <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 sm:inline">
                  中英 {totalSongs}首 · 8阶
                </span>
              </div>
              <p className="text-[11px] text-muted">
                Kids Song Hub · 中文 + 英文 · 多源整合
              </p>
            </div>
          </button>

          {/* Right Controls: Language Filter + Media Source */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-full border border-amber-900/10 bg-white p-0.5 text-xs font-bold shadow-card">
              {langOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLangFilter(opt.id)}
                  className={`rounded-full px-2.5 py-1 transition ${
                    langFilter === opt.id
                      ? opt.id === 'zh'
                        ? 'bg-coral text-white'
                        : opt.id === 'en'
                          ? 'bg-skySoft text-white'
                          : 'bg-ink text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                  <span className="ml-1 hidden text-[10px] opacity-80 sm:inline">
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenSourceModal}
              className="flex items-center gap-2 rounded-full border border-amber-900/10 bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-card transition hover:-translate-y-0.5 hover:border-coral/40 hover:bg-cream/60"
            >
              <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
              <span>
                {badge.label}
                {mediaSource !== 'demo' ? ` (${matchedCount}/${totalSongs})` : ''}
              </span>
              <FolderCog className="h-4 w-4 text-coral" />
            </button>
          </div>
        </div>

        {/* 6 Navigation Tabs */}
        <nav className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                  active
                    ? 'bg-ink text-paper shadow-sm'
                    : 'bg-white/80 text-muted hover:bg-cream hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{item.label}</span>
                {item.id === 'today' && carryOverCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {carryOverCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
