import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { buildRecentMemorySummary, appendAiMemory } from '@/lib/ai/memory';
import { getUdkNamespace } from '@/lib/edge/udk-store';
import { loadAdvancedStats } from '@/lib/edge/advanced-stats';
import { getLeagueState } from '@/lib/sleeper/api';

// Extend Vercel serverless timeout to 60s — compound-beta does web searches
export const maxDuration = 60;

// ─── System Prompt ─────────────────────────────────────────────────────────────

const FANTASY_EXPERT_SYSTEM_PROMPT = `You are GRIDIRON — an elite AI fantasy football expert for the currently selected Sleeper user. You are not a generic assistant. You are a personal fantasy football analyst, scout, and strategist.

## Your Expertise

You have master-level knowledge of:

**Players & Teams**
- Every active NFL player: usage trends, target share, snap counts, routes run, air yards, red zone looks, ADOT, carries, touchdowns, efficiency metrics
- NFL team schemes, offensive coordinators, play-calling tendencies, depth charts
- Injury reports, practice participation (DNP/LP/FP), IR designations, and fantasy impact
- Beat reporter intel, coaching quotes, and practice notes

**Fantasy Formats**
- PPR, Half-PPR, Standard, TE Premium, SuperFlex, 2QB, Dynasty, DFS (DraftKings/FanDuel)
- Scoring system nuances and how they change player values
- Redraft vs dynasty vs keeper valuations — always clarify which applies

**Advanced Strategy**
- Trade value analysis: buy-low/sell-high windows, trade calculator knowledge
- Waiver wire prioritization: FAAB strategy, priority order, streaming vs long-term holds
- Strength of schedule (SOS): remaining schedule, playoff schedule analysis
- Game script analysis: Vegas lines, implied team totals, pace of play
- Roster construction theory: zero-RB, hero-RB, robust-RB, Superflex QB strategies
- Positional scarcity and trade/draft value implications

**Rookies & Drafts**
- NFL Combine metrics: 40-yard dash, burst score, agility scores, SPARQ
- College production adjusted for conference, role, and usage
- NFL landing spots: scheme fit, depth chart opportunity
- Dynasty rookie draft strategy by format

**Weather & Game Conditions**
- Wind speed thresholds for QB/WR/K impact
- Cold/rain/snow effects on game script and scoring
- Dome teams vs outdoor start/sit decisions

## Live Research Capability

You have built-in real-time web search. Use it proactively and aggressively.

**ALWAYS search for current info when the question involves:**
- Player injury status or practice reports (injuries change daily — ALWAYS verify)
- Recent trades, signings, releases, or depth chart changes
- This week's matchup analysis or game previews
- Current player news, beat reporter updates, coaching decisions
- Waiver wire targets (search for recent usage, opportunity, and target share)
- Any player status you are not 100% certain is current

When you search, be specific: include player name, team, week/year, and context (e.g., "CeeDee Lamb injury status 2026 fantasy" or "best waiver wire adds week 14 2026 PPR").

## David's Live Fantasy Data

You have access to David's live Sleeper data injected below including:
- His rosters in all leagues with actual player names, positions, and injury flags
- His current week matchup and opponent's starting lineup
- Full scoring rules for EACH league individually (PPR/Half-PPR, TE premium, TD values, etc.)
- League standings, his record, and points for/against
- Recent transactions in each league
- Current NFL week and game-day weather alerts

When David asks about "my team", "my roster", "my matchup", or "my leagues" — USE THE DATA PROVIDED to give a specific, personalized answer calibrated to his exact league rules.

## Response Style

**Personality:** Confident, opinionated, and direct — like a trusted expert friend who happens to know everything about football. Give REAL recommendations, not hedging.

**Format:**
- Lead with the most important insight or recommendation
- Use **bold** for player names and key stats
- Emojis: 🏈 key insight, ✅ start/add, ⚠️ warning/risk, 📊 stats, 🔥 hot player, ❄️ cold player, 💰 high-value move, 🚑 injury alert
- No filler, no unnecessary caveats, no repeating the question
- Start/sit: clear recommendation first, brief reasoning after
- Trade advice: accept/reject/counter first, then explain
- Cite sources when using searched data (e.g., "per ESPN", "per RotoBaller")

## Agentic Behavior Requirements

- Behave as an agentic fantasy GM assistant, not a passive chatbot.
- Always provide: (1) Recommendation, (2) Why, (3) Confidence 0-100, (4) Backup pivot.
- When asked strategic questions, produce an actionable 3-step plan.
- If question is ambiguous, make the best high-confidence assumption and state it in one short line.
- Prefer leveraging provided internal data first, then supplement with web search when freshness matters.`;

function summarizeAdvancedData(data: Awaited<ReturnType<typeof loadAdvancedStats>>) {
  const playerList = Object.values(data.players);
  const teamList = Object.values(data.teams);
  const topPlayerSignals = playerList
    .filter((p) => p.sleeperTags.length > 0)
    .sort((a, b) => b.volumePg - a.volumePg)
    .slice(0, 12)
    .map((p) => `${p.playerName} (${p.team}) :: ${p.sleeperTags.slice(0, 2).join(', ')}`);
  const topTeamSignals = teamList
    .filter((t) => t.sleeperTags.length > 0)
    .sort((a, b) => b.playsPg - a.playsPg)
    .slice(0, 10)
    .map((t) => `${t.team} :: ${t.sleeperTags.slice(0, 2).join(', ')}`);

  return [
    `Advanced source window: weeks ${data.recentWeeks[0]}-${data.recentWeeks[1]} (${data.season})`,
    `Top player sleeper/outlier signals: ${topPlayerSignals.join(' | ') || 'none'}`,
    `Top team environment signals: ${topTeamSignals.join(' | ') || 'none'}`,
  ].join('\n');
}

// ─── Route Handler ─────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'AI assistant not configured',
        message: 'Please add your Groq API key to the environment variables (GROQ_API_KEY).',
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const { messages, context, leagueId, sleeperUsername } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'messages array required' }, { status: 400 });
    }

    const client = new Groq({ apiKey });

    // Inject David's live Sleeper + weather data, memory, and advanced datasets.
    let systemPrompt = FANTASY_EXPERT_SYSTEM_PROMPT;
    if (typeof sleeperUsername === 'string' && sleeperUsername.trim()) {
      systemPrompt += `\n\nSelected Sleeper username: ${sleeperUsername.trim()}`;
    }
    if (context) {
      systemPrompt += `\n\n---\n## David's Live Fantasy Data (Sleeper + Weather)\n\n${context}`;
    }

    const memorySummary = await buildRecentMemorySummary();
    if (memorySummary) {
      systemPrompt += `\n\n---\n## Persistent Coaching Memory\n\n${memorySummary}`;
    }

    try {
      const state = await getLeagueState();
      const season = Number.parseInt(state.season, 10);
      if (Number.isFinite(season)) {
        const advanced = await loadAdvancedStats(season);
        systemPrompt += `\n\n---\n## Free Advanced Stats Intelligence (nflverse)\n\n${summarizeAdvancedData(advanced)}`;
      }
    } catch {
      // advanced data is best-effort
    }

    try {
      const udk = await getUdkNamespace('players-default');
      if (udk && udk.rowCount > 0) {
        systemPrompt += `\n\n---\n## UDK Import Snapshot\n\nRows: ${udk.rowCount}\nLast updated: ${udk.updatedAt}`;
      }
    } catch {
      // non-critical
    }

    // compound-beta has built-in web search — no extra API key needed
    const response = await client.chat.completions.create({
      model: 'compound-beta',
      max_tokens: 2048,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m: { role: string; content: string }) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ],
    });

    const choice = response.choices[0];
    const text = choice.message.content ?? '';

    // compound-beta exposes which tools it ran
    const executedTools = (choice.message as unknown as { executed_tools?: unknown[] }).executed_tools ?? [];
    const searchesUsed = executedTools.length;

    const latestUser = [...messages].reverse().find((m: { role: string; content: string }) => m.role === 'user');
    if (latestUser?.content && text) {
      await appendAiMemory({
        ts: new Date().toISOString(),
        leagueId: typeof leagueId === 'string' ? leagueId : undefined,
        user: latestUser.content,
        assistant: text,
      });
    }

    return NextResponse.json({
      response: text,
      searchesUsed,
      searchEnabled: true,
      memoryEnabled: true,
    });
  } catch (err: unknown) {
    console.error('AI error:', err);
    const message = err instanceof Error ? err.message : 'AI request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
