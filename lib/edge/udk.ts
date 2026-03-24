export interface UdkRow {
  rank?: number;
  playerName: string;
  normalizedName: string;
  team?: string;
  position?: string;
  tier?: string;
}

export interface ParsedUdkCsv {
  headers: string[];
  rows: UdkRow[];
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePlayerName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result.map((value) => value.replace(/^"|"$/g, '').trim());
}

function indexFor(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.findIndex((h) => h.includes(candidate));
    if (idx >= 0) return idx;
  }
  return -1;
}

export function parseUdkCsv(raw: string): ParsedUdkCsv {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };

  const headersRaw = splitCsvLine(lines[0]);
  const headers = headersRaw.map(normalizeHeader);
  const rankIdx = indexFor(headers, ['rank', '#']);
  const nameIdx = indexFor(headers, ['player', 'name']);
  const teamIdx = indexFor(headers, ['team']);
  const positionIdx = indexFor(headers, ['pos', 'position']);
  const tierIdx = indexFor(headers, ['tier']);

  if (nameIdx < 0) return { headers, rows: [] };

  const rows: UdkRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const playerName = cols[nameIdx]?.trim();
    if (!playerName) continue;
    const rankRaw = rankIdx >= 0 ? cols[rankIdx] : '';
    const parsedRank = Number.parseInt(rankRaw, 10);
    rows.push({
      rank: Number.isFinite(parsedRank) ? parsedRank : undefined,
      playerName,
      normalizedName: normalizePlayerName(playerName),
      team: teamIdx >= 0 ? cols[teamIdx]?.trim() : undefined,
      position: positionIdx >= 0 ? cols[positionIdx]?.trim() : undefined,
      tier: tierIdx >= 0 ? cols[tierIdx]?.trim() : undefined,
    });
  }

  return { headers, rows };
}

export function normalizeNameForMatching(name: string): string {
  return normalizePlayerName(name);
}
