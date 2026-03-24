import { NextResponse } from 'next/server';

export const revalidate = 60;

const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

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

// ─── RSS News Sources ─────────────────────────────────────────────────────────
const NEWS_FEEDS = [
  { url: 'https://www.espn.com/espn/rss/nfl/news',         source: 'ESPN',       sourceColor: '#E8000D' },
  { url: 'https://www.cbssports.com/rss/headlines/nfl/',   source: 'CBS Sports', sourceColor: '#004B87' },
  { url: 'https://www.nfl.com/rss/rsslanding?searchString=news', source: 'NFL.com', sourceColor: '#013369' },
  { url: 'https://profootballtalk.nbcsports.com/feed/',    source: 'PFT',        sourceColor: '#FF6B00' },
];

// ─── X / Twitter via Nitter ───────────────────────────────────────────────────
const X_ACCOUNTS = [
  // NFL Insiders
  { handle: 'AdamSchefter',   name: 'Adam Schefter',       sourceColor: '#1DA1F2', category: 'Insider' },
  { handle: 'RapSheet',       name: 'Ian Rapoport',        sourceColor: '#1DA1F2', category: 'Insider' },
  { handle: 'MikeGarafolo',   name: 'Mike Garafolo',       sourceColor: '#1DA1F2', category: 'Insider' },
  { handle: 'TomPelissero',   name: 'Tom Pelissero',       sourceColor: '#1DA1F2', category: 'Insider' },
  { handle: 'JordanRaanan',   name: 'Jordan Raanan',       sourceColor: '#1DA1F2', category: 'Insider' },
  { handle: 'DiannaNFL',      name: 'Dianna Russini',      sourceColor: '#1DA1F2', category: 'Insider' },
  // Fantasy Footballers
  { handle: 'TheFFBallers',   name: 'Fantasy Footballers', sourceColor: '#8B5CF6', category: 'Fantasy' },
  { handle: 'AndyHolloway',   name: 'Andy Holloway',       sourceColor: '#8B5CF6', category: 'Fantasy' },
  { handle: 'MikeWright_FF',  name: 'Mike Wright',         sourceColor: '#8B5CF6', category: 'Fantasy' },
  { handle: 'JasonMoore_FF',  name: 'Jason Moore',         sourceColor: '#8B5CF6', category: 'Fantasy' },
  // NFL Teams
  { handle: 'Chiefs',         name: 'Kansas City Chiefs',  sourceColor: '#E31837', category: 'Team' },
  { handle: 'Ravens',         name: 'Baltimore Ravens',    sourceColor: '#241773', category: 'Team' },
  { handle: 'Bills',          name: 'Buffalo Bills',       sourceColor: '#00338D', category: 'Team' },
  { handle: 'Eagles',         name: 'Philadelphia Eagles', sourceColor: '#004C54', category: 'Team' },
  { handle: '49ers',          name: 'San Francisco 49ers', sourceColor: '#AA0000', category: 'Team' },
  { handle: 'Lions',          name: 'Detroit Lions',       sourceColor: '#0076B6', category: 'Team' },
  { handle: 'Texans',         name: 'Houston Texans',      sourceColor: '#03202F', category: 'Team' },
  { handle: 'Packers',        name: 'Green Bay Packers',   sourceColor: '#203731', category: 'Team' },
  { handle: 'Cowboys',        name: 'Dallas Cowboys',      sourceColor: '#003594', category: 'Team' },
  { handle: 'Broncos',        name: 'Denver Broncos',      sourceColor: '#FB4F14', category: 'Team' },
  { handle: 'Vikings',        name: 'Minnesota Vikings',   sourceColor: '#4F2683', category: 'Team' },
  { handle: 'Bengals',        name: 'Cincinnati Bengals',  sourceColor: '#FB4F14', category: 'Team' },
  { handle: 'Rams',           name: 'LA Rams',             sourceColor: '#003594', category: 'Team' },
  { handle: 'Chargers',       name: 'LA Chargers',         sourceColor: '#0080C6', category: 'Team' },
  { handle: 'Steelers',       name: 'Pittsburgh Steelers', sourceColor: '#FFB612', category: 'Team' },
  { handle: 'Patriots',       name: 'New England Patriots',sourceColor: '#002244', category: 'Team' },
  { handle: 'Saints',         name: 'New Orleans Saints',  sourceColor: '#D3BC8D', category: 'Team' },
  { handle: 'Seahawks',       name: 'Seattle Seahawks',    sourceColor: '#002244', category: 'Team' },
  { handle: 'Giants',         name: 'New York Giants',     sourceColor: '#0B2265', category: 'Team' },
  { handle: 'Jets',           name: 'New York Jets',       sourceColor: '#125740', category: 'Team' },
  { handle: 'Bears',          name: 'Chicago Bears',       sourceColor: '#0B162A', category: 'Team' },
  { handle: 'Falcons',        name: 'Atlanta Falcons',     sourceColor: '#A71930', category: 'Team' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function extractText(str: string): string {
  return str
    .replace(/<!\[CDATA\[/g, '').replace(/\]\]>/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .trim();
}

const FANTASY_KEYWORDS = ['fantasy', 'waiver', 'lineup', 'start', 'sit', 'trade value', 'pickup', 'must-add', 'sleeper', 'breakout'];

function isFantasyItem(title: string, desc: string): boolean {
  const text = (title + ' ' + desc).toLowerCase();
  return FANTASY_KEYWORDS.some(k => text.includes(k));
}

function parseRSSItems(xml: string, source: string, sourceColor: string, sourceType: 'news' | 'tweet' = 'news'): NewsItem[] {
  const items: NewsItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleMatch  = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch   = block.match(/<link>([\s\S]*?)<\/link>/) || block.match(/<link[^>]*href="([^"]+)"/);
    const descMatch   = block.match(/<description>([\s\S]*?)<\/description>/);
    const pubMatch    = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const guidMatch   = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/);
    const authorMatch = block.match(/<dc:creator>([\s\S]*?)<\/dc:creator>/);

    if (!titleMatch || !linkMatch) continue;

    const title = extractText(titleMatch[1]);
    const link  = extractText(linkMatch[1]);
    if (!title || title.length < 5) continue;

    // For tweets, rewrite nitter links to x.com
    const cleanLink = sourceType === 'tweet'
      ? link.replace('https://nitter.net/', 'https://x.com/')
      : link;

    const description = descMatch ? extractText(descMatch[1]).substring(0, 240) : '';
    const pubDate = pubMatch ? pubMatch[1].trim() : new Date().toISOString();
    const guid    = guidMatch ? extractText(guidMatch[1]) : link;
    const author  = authorMatch ? extractText(authorMatch[1]) : undefined;

    items.push({
      id: `${source}-${guid}`,
      title,
      description,
      link: cleanLink,
      pubDate,
      source,
      sourceColor,
      sourceType,
      author,
      isFantasy: isFantasyItem(title, description),
    });
  }
  return items;
}

async function fetchRSS(url: string, source: string, sourceColor: string, sourceType: 'news' | 'tweet' = 'news'): Promise<NewsItem[]> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA },
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRSSItems(xml, source, sourceColor, sourceType);
  } catch {
    return [];
  }
}

// ─── Route Handler ────────────────────────────────────────────────────────────
export async function GET() {
  try {
    const newsFetches = NEWS_FEEDS.map(f => fetchRSS(f.url, f.source, f.sourceColor, 'news'));

    // Only fetch top insiders + fantasy accounts + a few teams to keep it snappy
    const tweetFetches = X_ACCOUNTS.map(a =>
      fetchRSS(
        `https://nitter.net/${a.handle}/rss`,
        a.name,
        a.sourceColor,
        'tweet'
      ).then(items => items.map(i => ({ ...i, handle: a.handle, source: `@${a.handle}` })))
    );

    const results = await Promise.allSettled([...newsFetches, ...tweetFetches]);

    const allItems: NewsItem[] = [];
    const seen = new Set<string>();

    for (const result of results) {
      if (result.status === 'fulfilled') {
        for (const item of result.value) {
          const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 50);
          if (!seen.has(key) && item.title.length > 5) {
            seen.add(key);
            allItems.push(item);
          }
        }
      }
    }

    allItems.sort((a, b) => {
      const da = new Date(a.pubDate).getTime();
      const db = new Date(b.pubDate).getTime();
      return isNaN(db) || isNaN(da) ? 0 : db - da;
    });

    return NextResponse.json(allItems.slice(0, 120), {
      headers: { 'Cache-Control': 's-maxage=60, stale-while-revalidate=30' },
    });
  } catch (err) {
    console.error('News fetch error:', err);
    return NextResponse.json([], { status: 500 });
  }
}
