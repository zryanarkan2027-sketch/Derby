import type { Match, MatchStatus, LeagueId, GoalScorer, MatchStats } from '@/data/matches';
import { iraqiFallbackMatches, APP_TIME_ZONE } from '@/data/matches';

// Matches are fetched through our Supabase edge function, which calls ESPN
// once and caches the result, so all visitors share the same cached response.
const MATCHES_FN_URL = 'https://oojnshatzltixdbvkheg.supabase.co/functions/v1/matches';
const FETCH_TIMEOUT_MS = 15_000;

// `apiCode` is the standard competition code (football-data.org style);
// `code` is the matching ESPN league slug (must match LEAGUE_CODES in the edge function).
const LEAGUES: { apiCode: string; code: string; id: LeagueId; name: string }[] = [
  { apiCode: 'PL', code: 'eng.1', id: 'premier_league', name: 'Premier League' },
  { apiCode: 'PD', code: 'esp.1', id: 'la_liga', name: 'La Liga' },
  { apiCode: 'CL', code: 'uefa.champions', id: 'champions_league', name: 'Champions League' },
  { apiCode: 'SA', code: 'ita.1', id: 'serie_a', name: 'Serie A' },
  { apiCode: 'BL1', code: 'ger.1', id: 'bundesliga', name: 'Bundesliga' },
  { apiCode: 'FL1', code: 'fra.1', id: 'ligue_1', name: 'Ligue 1' },
  { apiCode: 'WC', code: 'fifa.world', id: 'international', name: 'FIFA World Cup' },
  { apiCode: 'UNL', code: 'uefa.nations', id: 'international', name: 'UEFA Nations League' },
];

const kickoffTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

interface ESPNTeam {
  id: string;
  abbreviation: string;
  displayName: string;
  shortDisplayName: string;
  name: string;
  color?: string;
  logo?: string;
}

interface ESPNCompetitor {
  id: string;
  homeAway: 'home' | 'away';
  score: string;
  winner?: boolean;
  team: ESPNTeam;
  statistics?: Array<{ name: string; abbreviation: string; displayValue: string }>;
}

interface ESPNDetail {
  type: { id: string; text: string };
  clock: { value: number; displayValue: string };
  team: { id: string };
  scoreValue: number;
  scoringPlay: boolean;
  penaltyKick: boolean;
  ownGoal: boolean;
  yellowCard: boolean;
  redCard: boolean;
  athletesInvolved?: Array<{ displayName: string; shortName: string }>;
}

interface ESPNCompetition {
  competitors: ESPNCompetitor[];
  details?: ESPNDetail[];
  venue?: { fullName?: string; displayName?: string };
  status: {
    clock: number;
    displayClock: string;
    period: number;
    type: {
      id: string;
      name: string;
      state: string;
      completed: boolean;
      description: string;
      detail: string;
      shortDetail: string;
    };
  };
}

interface ESPNEvent {
  id: string;
  date: string;
  name: string;
  shortName: string;
  competitions: ESPNCompetition[];
  status: ESPNCompetition['status'];
  venue?: { displayName: string };
}

interface MatchesFunctionResponse {
  leagues?: { code: string; events: ESPNEvent[] }[];
  stale?: boolean;
  fetchedAt?: string;
  error?: string;
}

function stateToStatus(state: string): MatchStatus {
  switch (state) {
    case 'in':
      return 'live';
    case 'post':
      return 'finished';
    default:
      return 'upcoming';
  }
}

function extractMinute(displayClock: string): number | undefined {
  const match = displayClock.match(/(\d+)'/);
  if (match) return parseInt(match[1], 10);
  const num = parseInt(displayClock.replace(/[^0-9]/g, ''), 10);
  return isNaN(num) ? undefined : num;
}

function formatKickoffTime(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--:--';
  return kickoffTimeFormatter.format(d);
}

function normalizeColor(color?: string): string {
  if (!color) return '#1e293b';
  if (color.length === 6) return `#${color}`;
  return color;
}

function extractStats(competition: ESPNCompetition): MatchStats | undefined {
  const home = competition.competitors.find((c) => c.homeAway === 'home');
  const away = competition.competitors.find((c) => c.homeAway === 'away');
  if (!home?.statistics || !away?.statistics) return undefined;

  const getStat = (stats: typeof home.statistics, abbr: string): number => {
    const s = stats?.find((st) => st.abbreviation === abbr);
    return s ? parseFloat(s.displayValue) || 0 : 0;
  };

  return {
    possession: [getStat(home.statistics, 'PP'), getStat(away.statistics, 'PP')],
    shots: [getStat(home.statistics, 'SHOT'), getStat(away.statistics, 'SHOT')],
    shotsOnTarget: [getStat(home.statistics, 'SOG'), getStat(away.statistics, 'SOG')],
    corners: [getStat(home.statistics, 'CW'), getStat(away.statistics, 'CW')],
    fouls: [getStat(home.statistics, 'FC'), getStat(away.statistics, 'FC')],
    yellowCards: [0, 0],
    redCards: [0, 0],
    offsides: [0, 0],
  };
}

function extractGoals(competition: ESPNCompetition): GoalScorer[] | undefined {
  if (!competition.details) return undefined;
  const homeId = competition.competitors.find((c) => c.homeAway === 'home')?.id;
  const awayId = competition.competitors.find((c) => c.homeAway === 'away')?.id;

  const goals: GoalScorer[] = [];
  for (const d of competition.details) {
    if (!d.scoringPlay) continue;
    const athlete = d.athletesInvolved?.[0];
    if (!athlete) continue;
    const minuteMatch = d.clock.displayValue.match(/(\d+)/);
    const minute = minuteMatch ? parseInt(minuteMatch[1], 10) : 0;
    goals.push({
      name: athlete.displayName,
      minute,
      team: d.team.id === homeId ? 'home' : d.team.id === awayId ? 'away' : 'home',
      penalty: d.penaltyKick,
    });
  }
  return goals.length > 0 ? goals : undefined;
}

/** Counts yellow and red cards per side from the match details. */
function extractCards(competition: ESPNCompetition): {
  yellow: [number, number];
  red: [number, number];
} {
  const result = { yellow: [0, 0] as [number, number], red: [0, 0] as [number, number] };
  if (!competition.details) return result;
  const homeId = competition.competitors.find((c) => c.homeAway === 'home')?.id;
  const awayId = competition.competitors.find((c) => c.homeAway === 'away')?.id;

  for (const d of competition.details) {
    const side = d.team.id === homeId ? 0 : d.team.id === awayId ? 1 : -1;
    if (side === -1) continue;
    if (d.yellowCard) result.yellow[side]++;
    if (d.redCard) result.red[side]++;
  }
  return result;
}

function transformEvent(event: ESPNEvent, leagueId: LeagueId, leagueName: string): Match | null {
  const comp = event.competitions?.[0];
  if (!comp) return null;

  const homeComp = comp.competitors.find((c) => c.homeAway === 'home');
  const awayComp = comp.competitors.find((c) => c.homeAway === 'away');

  if (!homeComp || !awayComp) {
    return {
      id: `${leagueId}-${event.id}`,
      leagueId,
      leagueName,
      homeTeam: { name: 'TBD', shortName: 'TBD', logoColor: '#1e293b', logoText: '?' },
      awayTeam: { name: 'TBD', shortName: 'TBD', logoColor: '#1e293b', logoText: '?' },
      status: 'upcoming',
      kickoffTime: formatKickoffTime(event.date),
      kickoffDate: event.date,
    };
  }

  const status = stateToStatus(comp.status.type.state);
  const homeTeam = homeComp.team;
  const awayTeam = awayComp.team;
  const venue = comp.venue?.fullName || comp.venue?.displayName || event.venue?.displayName;

  const baseStats = extractStats(comp);
  const goals = extractGoals(comp);
  const cards = extractCards(comp);

  const stats: MatchStats | undefined = baseStats
    ? { ...baseStats, yellowCards: cards.yellow, redCards: cards.red }
    : undefined;

  return {
    id: `${leagueId}-${event.id}`,
    leagueId,
    leagueName,
    homeTeam: {
      name: homeTeam.displayName,
      shortName: homeTeam.abbreviation || homeTeam.shortDisplayName,
      logoColor: normalizeColor(homeTeam.color),
      logoText: homeTeam.abbreviation || homeTeam.shortDisplayName.substring(0, 3).toUpperCase(),
      crest: homeTeam.logo,
    },
    awayTeam: {
      name: awayTeam.displayName,
      shortName: awayTeam.abbreviation || awayTeam.shortDisplayName,
      logoColor: normalizeColor(awayTeam.color),
      logoText: awayTeam.abbreviation || awayTeam.shortDisplayName.substring(0, 3).toUpperCase(),
      crest: awayTeam.logo,
    },
    status,
    kickoffTime: formatKickoffTime(event.date),
    kickoffDate: event.date,
    liveMinute: status === 'live' ? extractMinute(comp.status.displayClock) : undefined,
    homeScore: status === 'upcoming' ? undefined : parseInt(homeComp.score, 10) || 0,
    awayScore: status === 'upcoming' ? undefined : parseInt(awayComp.score, 10) || 0,
    streamUrl: '',
    venue,
    goals,
    stats,
  };
}

export async function fetchMatches(): Promise<{
  matches: Match[];
  usingFallback: boolean;
  error: string | null;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const resp = await fetch(MATCHES_FN_URL, { signal: controller.signal });
    if (!resp.ok) throw new Error(`matches ${resp.status}`);

    const json: MatchesFunctionResponse = await resp.json();
    if (!json.leagues) throw new Error(json.error || 'invalid response');

    const seenIds = new Set<string>();
    const allMatches: Match[] = [];

    for (const { code, events } of json.leagues) {
      const league = LEAGUES.find((l) => l.code === code);
      if (!league) continue;
      for (const event of events) {
        const id = `${league.id}-${event.id}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const match = transformEvent(event, league.id, league.name);
        if (match) allMatches.push(match);
      }
    }

    return {
      matches: [...allMatches, ...iraqiFallbackMatches],
      usingFallback: false,
      error: json.stale ? 'ڕەنگە داتاکان کۆن بن' : null,
    };
  } catch {
    // Never show fake sample matches to real visitors.
    return {
      matches: [...iraqiFallbackMatches],
      usingFallback: false,
      error: 'ئێستا ناتوانین ئەنجامەکان بهێنین، تکایە دواتر هەوڵ بدەرەوە',
    };
  } finally {
    clearTimeout(timer);
  }
}
