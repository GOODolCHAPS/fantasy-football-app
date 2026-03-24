'use client';

import { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Send, Sparkles, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import MessageRenderer from '@/components/ai/MessageRenderer';
import { cn } from '@/lib/utils';
import type { SleeperLeague } from '@/lib/sleeper/types';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';

// ── Types ──────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  searchesUsed?: number;
  memoryUsed?: boolean;
}

interface UserLeaguesResponse {
  leagues: SleeperLeague[];
  currentWeek: number;
}

interface GmBriefing {
  week: number;
  season: number;
  topPlayers: Array<{ player: string; tags: string[]; fpPg: number }>;
  topTeams: Array<{ team: string; tags: string[] }>;
  freshness: {
    advancedStatsWeeks: string;
    udkUpdatedAt: string | null;
    udkRows: number;
  };
  priorities: string[];
}

// ── Constants ──────────────────────────────────────────────────────────────

const SUGGESTED_PROMPTS = [
  'Analyze my roster and tell me my biggest weaknesses',
  'Who should I start and sit this week?',
  'What are the best waiver wire adds right now?',
  'How am I looking in my current matchup?',
  'Which of my players are injury risks I should monitor?',
  'Give me a full trade strategy for this week',
  'Which games have weather concerns I should know about?',
  'Who are the best dynasty rookie targets right now?',
];

const NO_API_KEY_MESSAGE =
  "AI Expert not configured yet. David needs to add his Groq API key to enable this feature. Go to console.groq.com to get a free key.";

// ── Helpers ────────────────────────────────────────────────────────────────

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 11);
}

// ── Typing indicator ───────────────────────────────────────────────────────

function TypingIndicator({ isResearching }: { isResearching: boolean }) {
  return (
    <div className="flex items-end gap-2 px-4 py-2">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-base">
        🏈
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-[#111827] px-4 py-3 ring-1 ring-white/10">
          <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:300ms]" />
        </div>
        {isResearching && (
          <div className="flex items-center gap-1.5 pl-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-[10px] text-amber-400 font-medium">Researching live NFL news...</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Message bubble ─────────────────────────────────────────────────────────

interface MessageBubbleProps {
  message: ChatMessage;
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1 px-4 py-1">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-blue-600 px-4 py-3 text-sm text-white">
          {message.content}
        </div>
        <span className="pr-1 text-[11px] text-slate-500">{formatTime(message.timestamp)}</span>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2 px-4 py-1">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-base">
        🏈
      </div>
      <div className="flex max-w-[85%] flex-col gap-1">
        <div className="rounded-2xl rounded-bl-sm bg-[#111827] px-4 py-3 ring-1 ring-white/10">
          <MessageRenderer content={message.content} />
        </div>
        <div className="flex items-center gap-2 pl-1">
          <span className="text-[11px] text-slate-500">{formatTime(message.timestamp)}</span>
          {message.searchesUsed && message.searchesUsed > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400 ring-1 ring-amber-500/20">
              🔍 {message.searchesUsed} search{message.searchesUsed > 1 ? 'es' : ''}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── Main page inner (uses useSearchParams — must be in Suspense) ────────────

function AssistantPageInner() {
  const searchParams = useSearchParams();
  const promptFromUrl = searchParams.get('prompt');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResearching, setIsResearching] = useState(false);
  const [leagues, setLeagues] = useState<SleeperLeague[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('');
  const [leaguesLoading, setLeaguesLoading] = useState(true);
  const [leagueSelectOpen, setLeagueSelectOpen] = useState(false);
  const [liveContext, setLiveContext] = useState<string>('');
  const [contextLoading, setContextLoading] = useState(false);
  const { username: sleeperUsername, setUsername: setSleeperUsername } = useSleeperUsername();
  const [usernameInput, setUsernameInput] = useState(sleeperUsername);
  const [briefing, setBriefing] = useState<GmBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const promptSentRef = useRef(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const leagueSelectRef = useRef<HTMLDivElement>(null);

  // Keep input synced with global username
  useEffect(() => {
    setUsernameInput(sleeperUsername);
  }, [sleeperUsername]);

  // Fetch leagues for context selector
  useEffect(() => {
    async function fetchLeagues() {
      try {
        setUsernameError(null);
        const res = await fetch(`/api/sleeper/user?username=${encodeURIComponent(sleeperUsername)}`);
        if (!res.ok) throw new Error('Failed to fetch');
        const data: UserLeaguesResponse = await res.json();
        setLeagues(data.leagues ?? []);
        setSelectedLeagueId('');
      } catch {
        setLeagues([]);
        setUsernameError('Could not load that Sleeper username. Try a public profile username.');
        // silently fail — context selector just won't show leagues
      } finally {
        setLeaguesLoading(false);
      }
    }
    if (sleeperUsername.trim()) {
      setLeaguesLoading(true);
      fetchLeagues();
    }
  }, [sleeperUsername]);

  // Fetch live context whenever selected league changes
  useEffect(() => {
    async function fetchContext() {
      setContextLoading(true);
      try {
        const url = selectedLeagueId
          ? `/api/ai/context?league_id=${selectedLeagueId}&username=${encodeURIComponent(sleeperUsername)}`
          : `/api/ai/context?username=${encodeURIComponent(sleeperUsername)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('context fetch failed');
        const data = await res.json();
        setLiveContext(data.context ?? '');
      } catch {
        setLiveContext('');
      } finally {
        setContextLoading(false);
      }
    }
    fetchContext();
  }, [selectedLeagueId, sleeperUsername]);

  useEffect(() => {
    async function loadBriefing() {
      setBriefingLoading(true);
      try {
        const res = await fetch('/api/ai/briefing', { cache: 'no-store' });
        if (!res.ok) throw new Error('briefing failed');
        const data: GmBriefing = await res.json();
        setBriefing(data);
      } catch {
        setBriefing(null);
      } finally {
        setBriefingLoading(false);
      }
    }
    loadBriefing();
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Close league dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (leagueSelectRef.current && !leagueSelectRef.current.contains(e.target as Node)) {
        setLeagueSelectOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedLeague = leagues.find((l) => l.league_id === selectedLeagueId);

  const buildContext = useCallback((): string => {
    return liveContext;
  }, [liveContext]);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: content.trim(),
      timestamp: new Date(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);
    // Delay to show researching state (searches take a moment to kick in)
    const researchTimer = setTimeout(() => setIsResearching(true), 1200);

    try {
      const controller = new AbortController();
      const fetchTimeout = setTimeout(() => controller.abort(), 58000); // 58s client timeout
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: updatedMessages.map((m) => ({ role: m.role, content: m.content })),
          context: buildContext(),
          leagueId: selectedLeagueId || undefined,
          sleeperUsername,
        }),
      });

      clearTimeout(fetchTimeout);
      if (res.status === 503) {
        const assistantMessage: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: NO_API_KEY_MESSAGE,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
        return;
      }

      if (!res.ok) {
        throw new Error(`API error ${res.status}`);
      }

      const data = await res.json();
      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: data.response ?? 'Sorry, I could not generate a response.',
        timestamp: new Date(),
        searchesUsed: data.searchesUsed ?? 0,
        memoryUsed: data.memoryEnabled ?? false,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      const errorMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: 'Something went wrong. Please try again.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      clearTimeout(researchTimer);
      setIsLoading(false);
      setIsResearching(false);
      // Refocus input after response
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [messages, isLoading, buildContext, selectedLeagueId, sleeperUsername]);

  // Auto-send a prompt passed via URL query param (e.g. from Lineup page)
  useEffect(() => {
    if (promptFromUrl && !promptSentRef.current && !isLoading) {
      promptSentRef.current = true;
      sendMessage(promptFromUrl);
    }
  }, [promptFromUrl, isLoading, sendMessage]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  const isEmpty = messages.length === 0;

  return (
    /*
     * The (main) layout wraps content in a padded div with max-w-7xl.
     * To achieve a true full-height chat UI we break out of that padding
     * by using negative margins, then re-establish our own layout.
     */
    <div className="-m-4 md:-m-6 lg:-m-8 flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden lg:h-dvh">
      {/* ── Header ── */}
      <header className="shrink-0 border-b border-white/10 bg-[#0d1320]/95 backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/20">
              <Sparkles size={18} className="text-blue-400" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white">GRIDIRON — AI Fantasy Expert</h1>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                {contextLoading ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-yellow-400 animate-pulse" />
                    Loading live data...
                  </span>
                ) : liveContext ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                    Live data loaded · Powered by Groq
                  </span>
                ) : (
                  <span>Powered by Groq / Llama 3.3</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
              <input
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="Sleeper username"
                className="w-28 bg-transparent text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                onClick={() => {
                  const next = usernameInput.trim().toLowerCase();
                  if (!next) return;
                  setSleeperUsername(next);
                }}
                className="rounded bg-blue-600 px-2 py-0.5 text-[10px] text-white hover:bg-blue-500"
              >
                Load
              </button>
            </div>

            {/* League context selector */}
            <div className="relative" ref={leagueSelectRef}>
              <button
                onClick={() => setLeagueSelectOpen((o) => !o)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                  selectedLeague
                    ? 'border-blue-500/40 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-300'
                )}
              >
                {leaguesLoading ? (
                  <Skeleton className="h-3 w-20" />
                ) : (
                  <>
                    <span className="max-w-[120px] truncate">
                      {selectedLeague ? selectedLeague.name : 'No league'}
                    </span>
                    <ChevronDown
                      size={12}
                      className={cn('transition-transform', leagueSelectOpen && 'rotate-180')}
                    />
                  </>
                )}
              </button>

              {leagueSelectOpen && !leaguesLoading && (
                <div className="absolute right-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-xl border border-white/10 bg-[#111827] shadow-xl">
                  <button
                    onClick={() => { setSelectedLeagueId(''); setLeagueSelectOpen(false); }}
                    className={cn(
                      'flex w-full items-center px-3 py-2 text-left text-xs transition-colors hover:bg-white/5',
                      !selectedLeagueId ? 'text-blue-400' : 'text-slate-400'
                    )}
                  >
                    No league context
                  </button>
                  {leagues.length > 0 && <div className="my-1 border-t border-white/5" />}
                  {leagues.map((league) => (
                    <button
                      key={league.league_id}
                      onClick={() => { setSelectedLeagueId(league.league_id); setLeagueSelectOpen(false); }}
                      className={cn(
                        'flex w-full flex-col gap-0.5 px-3 py-2 text-left text-xs transition-colors hover:bg-white/5',
                        selectedLeagueId === league.league_id ? 'text-blue-400' : 'text-slate-300'
                      )}
                    >
                      <span className="truncate font-medium">{league.name}</span>
                      <span className="text-[10px] text-slate-500">
                        {league.settings.type === 2 ? 'Dynasty' : 'Redraft'} · {league.total_rosters} teams
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {usernameError && (
          <div className="px-4 pb-2 text-[11px] text-red-400">{usernameError}</div>
        )}
      </header>

      {/* ── Messages area ── */}
      <div className="flex-1 overflow-y-auto py-2">
        {isEmpty ? (
          /* Empty state with suggested prompts */
          <div className="flex h-full flex-col items-center justify-center gap-6 px-4">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 text-3xl ring-1 ring-blue-500/20">
                🏈
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Ask the AI Fantasy Expert</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Get personalized advice for your leagues
                </p>
              </div>
            </div>

            <div className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-white/10 bg-[#111827] px-3 py-2.5 text-left text-xs text-slate-300 transition-all hover:border-blue-500/30 hover:bg-blue-500/10 hover:text-white active:scale-[0.98]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#111827] p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">Daily GM Briefing</h3>
                <button
                  onClick={() => sendMessage(`Run a weekly plan for Sleeper user ${sleeperUsername}${selectedLeague ? ` in league ${selectedLeague.name}` : ''}. Include lineup priorities, waiver targets, trade angle, and contingency pivots.`)}
                  className="rounded-md bg-indigo-600 px-2 py-1 text-[10px] text-white hover:bg-indigo-500"
                >
                  Run Weekly Plan
                </button>
              </div>
              {briefingLoading ? (
                <p className="mt-2 text-[11px] text-slate-500">Loading briefing...</p>
              ) : briefing ? (
                <div className="mt-2 space-y-2">
                  <p className="text-[11px] text-slate-400">
                    Week {briefing.week} · {briefing.season} · Advanced weeks {briefing.freshness.advancedStatsWeeks}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Top sleeper signals: {briefing.topPlayers.slice(0, 2).map((p) => p.player).join(' | ') || 'N/A'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    UDK rows: {briefing.freshness.udkRows} · Last UDK sync: {briefing.freshness.udkUpdatedAt ? new Date(briefing.freshness.udkUpdatedAt).toLocaleString() : 'Never'}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-500">Briefing unavailable.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-1 pb-2">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            {isLoading && <TypingIndicator isResearching={isResearching} />}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* ── Input bar ── */}
      <div className="shrink-0 border-t border-white/10 bg-[#0d1320]/95 p-3 backdrop-blur-sm">
        {/* Selected league context pill */}
        {selectedLeague && (
          <div className="mb-2 flex items-center gap-1.5">
            <span className="text-[10px] text-slate-500">Context:</span>
            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-400 ring-1 ring-blue-500/20">
              {selectedLeague.name}
            </span>
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your fantasy team..."
            rows={1}
            disabled={isLoading}
            className={cn(
              'flex-1 resize-none rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600',
              'max-h-32 min-h-[42px] focus:outline-none focus:ring-2 focus:ring-blue-500/50',
              'disabled:cursor-not-allowed disabled:opacity-50',
              'scrollbar-thin scrollbar-thumb-white/10'
            )}
            style={{ fieldSizing: 'content' } as React.CSSProperties}
          />
          <Button
            onClick={() => sendMessage(input)}
            disabled={isLoading || !input.trim()}
            size="icon"
            className="h-[42px] w-[42px] shrink-0 rounded-xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
          >
            <Send size={16} />
          </Button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-slate-600">
          Enter to send · Shift+Enter for newline
        </p>
      </div>
    </div>
  );
}

// ── Default export wrapped in Suspense for useSearchParams ─────────────────

export default function AssistantPage() {
  return (
    <Suspense fallback={
      <div className="flex h-dvh items-center justify-center bg-[#0a0e1a]">
        <div className="flex gap-2">
          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:300ms]" />
        </div>
      </div>
    }>
      <AssistantPageInner />
    </Suspense>
  );
}
