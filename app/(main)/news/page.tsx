'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { RefreshCw, ExternalLink, Zap, Star, Twitter } from 'lucide-react';

interface NewsItem {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  source: string;
  sourceColor: string;
  sourceType: 'news' | 'tweet' | 'podcast';
  author?: string;
  handle?: string;
  isFantasy?: boolean;
}

type FilterType = 'all' | 'fantasy' | 'insiders' | 'teams' | 'ffballers';

const INSIDER_HANDLES = ['AdamSchefter','RapSheet','MikeGarafolo','TomPelissero','JordanRaanan','DiannaNFL'];
const FF_HANDLES      = ['TheFFBallers','AndyHolloway','MikeWright_FF','JasonMoore_FF'];
const TEAM_HANDLES    = ['Chiefs','Ravens','Bills','Eagles','49ers','Lions','Texans','Packers','Cowboys','Broncos','Vikings','Bengals','Rams','Chargers','Steelers','Patriots','Saints','Seahawks','Giants','Jets','Bears','Falcons'];

function timeAgo(dateStr: string): string {
  try {
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (isNaN(diff)) return '';
    if (diff < 60)    return 'just now';
    if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  } catch { return ''; }
}

function NewsCard({ item, isNew }: { item: NewsItem; isNew: boolean }) {
  const isTweet = item.sourceType === 'tweet';

  return (
    <a href={item.link} target="_blank" rel="noopener noreferrer" className="block group">
      <Card className={`bg-[#111827] border transition-all duration-200 group-hover:border-white/20 group-hover:bg-[#1a2236] h-full flex flex-col ${
        isNew ? 'border-blue-500/40 shadow-blue-900/20 shadow-md' : 'border-white/10'
      }`}>
        <CardContent className="p-4 flex flex-col gap-2 h-full">

          {/* Header row */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Source badge */}
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
              style={{
                backgroundColor: item.sourceColor + '22',
                borderColor: item.sourceColor + '55',
                color: item.sourceColor === '#FFB612' ? '#c89a00' : item.sourceColor,
              }}
            >
              {isTweet ? (
                <span className="flex items-center gap-1">
                  <Twitter className="w-2.5 h-2.5 inline" />
                  {item.source}
                </span>
              ) : item.source}
            </span>

            {/* Fantasy badge */}
            {item.isFantasy && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 border border-green-500/30">
                <Star className="w-2.5 h-2.5" />Fantasy
              </span>
            )}

            {/* New badge */}
            {isNew && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 animate-pulse">
                <Zap className="w-2.5 h-2.5" />New
              </span>
            )}

            <span className="text-white/30 text-xs ml-auto shrink-0">{timeAgo(item.pubDate)}</span>
          </div>

          {/* Title / tweet text */}
          <p className={`font-medium leading-snug group-hover:text-blue-300 transition-colors flex-1 line-clamp-4 ${
            isTweet ? 'text-white/80 text-xs' : 'text-white text-sm'
          }`}>
            {item.title}
          </p>

          {/* Description (news only) */}
          {!isTweet && item.description && (
            <p className="text-white/40 text-xs leading-relaxed line-clamp-2">{item.description}</p>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-1 mt-auto">
            {item.author && !isTweet && (
              <span className="text-white/30 text-xs truncate">{item.author}</span>
            )}
            <ExternalLink className="w-3 h-3 text-white/20 group-hover:text-white/50 transition-colors ml-auto shrink-0" />
          </div>
        </CardContent>
      </Card>
    </a>
  );
}

function Skeleton4() {
  return (
    <Card className="bg-[#111827] border border-white/10">
      <CardContent className="p-4 space-y-3">
        <div className="flex gap-2"><Skeleton className="h-4 w-20 rounded-full bg-white/10" /><Skeleton className="h-4 w-10 rounded-full bg-white/10 ml-auto" /></div>
        <Skeleton className="h-4 w-full bg-white/10" />
        <Skeleton className="h-4 w-4/5 bg-white/10" />
        <Skeleton className="h-3 w-3/5 bg-white/10" />
      </CardContent>
    </Card>
  );
}

const FILTERS: { key: FilterType; label: string; emoji: string }[] = [
  { key: 'all',       label: 'All',            emoji: '🏈' },
  { key: 'insiders',  label: 'Insiders',        emoji: '📡' },
  { key: 'ffballers', label: 'FF Footballers',  emoji: '🎙️' },
  { key: 'teams',     label: 'NFL Teams',       emoji: '🏟️' },
  { key: 'fantasy',   label: 'Fantasy',         emoji: '⭐' },
];

export default function NewsPage() {
  const [items, setItems]         = useState<NewsItem[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<Date | null>(null);
  const [newIds, setNewIds]       = useState<Set<string>>(new Set());
  const [filter, setFilter]       = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [countdown, setCountdown] = useState(60);

  const fetchNews = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const res = await fetch('/api/news', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: NewsItem[] = await res.json();

      setItems(prev => {
        const prevIds = new Set(prev.map(i => i.id));
        const fresh   = new Set(data.filter(i => !prevIds.has(i.id)).map(i => i.id));
        if (fresh.size > 0) {
          setNewIds(fresh);
          setTimeout(() => setNewIds(new Set()), 30000);
        }
        return data;
      });

      setLastFetch(new Date());
      setError(null);
      setCountdown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load news');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchNews(); }, [fetchNews]);
  useEffect(() => {
    const iv = setInterval(() => fetchNews(), 60000);
    return () => clearInterval(iv);
  }, [fetchNews]);
  useEffect(() => {
    const tick = setInterval(() => setCountdown(c => c <= 1 ? 60 : c - 1), 1000);
    return () => clearInterval(tick);
  }, []);

  const displayed = items.filter(item => {
    if (filter === 'all') return true;
    if (filter === 'fantasy') return item.isFantasy;
    if (filter === 'insiders') return item.handle && INSIDER_HANDLES.includes(item.handle);
    if (filter === 'ffballers') return item.handle && FF_HANDLES.includes(item.handle);
    if (filter === 'teams') return item.handle && TEAM_HANDLES.includes(item.handle);
    return true;
  });

  const counts: Record<FilterType, number> = {
    all:       items.length,
    insiders:  items.filter(i => i.handle && INSIDER_HANDLES.includes(i.handle)).length,
    ffballers: items.filter(i => i.handle && FF_HANDLES.includes(i.handle)).length,
    teams:     items.filter(i => i.handle && TEAM_HANDLES.includes(i.handle)).length,
    fantasy:   items.filter(i => i.isFantasy).length,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2">
            NFL News
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" title="Live" />
          </h1>
          <p className="text-white/50 text-sm">
            ESPN · CBS · NFL.com · PFT · NFL Insiders · Fantasy Footballers · All 32 Teams
          </p>
        </div>
        <button
          onClick={() => fetchNews(true)}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs transition-all shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              filter === f.key
                ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                : 'bg-white/5 text-white/50 border-white/10 hover:text-white hover:bg-white/10'
            }`}
          >
            <span>{f.emoji}</span>
            {f.label}
            {!loading && counts[f.key] > 0 && (
              <span className="opacity-50 text-[10px]">({counts[f.key]})</span>
            )}
          </button>
        ))}

        {lastFetch && !loading && (
          <div className="ml-auto flex items-center gap-2 text-xs text-white/25 self-center">
            <span>{timeAgo(lastFetch.toISOString())}</span>
            <span>·</span>
            <span>↻ {countdown}s</span>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm">
          Failed to load: {error}
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {loading
          ? Array.from({ length: 16 }).map((_, i) => <Skeleton4 key={i} />)
          : displayed.length > 0
          ? displayed.map(item => <NewsCard key={item.id} item={item} isNew={newIds.has(item.id)} />)
          : !error && (
              <div className="col-span-full text-center py-16">
                <p className="text-white/30 text-lg">No items in this category</p>
                <button onClick={() => setFilter('all')} className="text-blue-400 text-sm mt-2 hover:underline">Show all</button>
              </div>
            )}
      </div>
    </div>
  );
}
