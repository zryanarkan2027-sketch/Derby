export type LeagueId =
  | 'iraq_stars'
  | 'premier_league'
  | 'la_liga'
  | 'champions_league'
  | 'serie_a'
  | 'bundesliga'
  | 'ligue_1'
  | 'international';

export type LeagueFilter = LeagueId | 'all';

export const leagues: { id: LeagueFilter; name: string; nameKu: string; apiCode?: string }[] = Array.of(
  { id: 'all', name: 'All', nameKu: 'هەموو' },
  { id: 'iraq_stars', name: 'Iraq Stars League', nameKu: 'خولی عێراق' },
  { id: 'premier_league', name: 'Premier League', nameKu: 'پریمەرلیگ', apiCode: 'PL' },
  { id: 'la_liga', name: 'La Liga', nameKu: 'لالیگا', apiCode: 'PD' },
  { id: 'champions_league', name: 'Champions League', nameKu: 'چامپیۆنزلیگ', apiCode: 'CL' },
  { id: 'serie_a', name: 'Serie A', nameKu: 'سێریا ئەی', apiCode: 'SA' },
  { id: 'bundesliga', name: 'Bundesliga', nameKu: 'بۆندسلیگا', apiCode: 'BL1' },
  { id: 'ligue_1', name: 'Ligue 1', nameKu: 'خولی فەڕەنسا', apiCode: 'FL1' },
  { id: 'international', name: 'International', nameKu: 'نێودەوڵەتی' }
);

export const APP_TIME_ZONE = 'Asia/Baghdad';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Returns the calendar date (YYYY-MM-DD) of the given instant in Asia/Baghdad. */
export function getBaghdadDateKey(date: Date | string = new Date()): string {
  return dateKeyFormatter.format(typeof date === 'string' ? new Date(date) : date);
}

export function isTodayInBaghdad(isoDate: string, now: Date = new Date()): boolean {
  if (!isoDate) return false;
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return false;
  return getBaghdadDateKey(d) === getBaghdadDateKey(now);
}

export function isYesterdayInBaghdad(isoDate: string, now: Date = new Date()): boolean {
  if (!isoDate) return false;
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return false;
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getBaghdadDateKey(d) === getBaghdadDateKey(yesterday);
}

export type MatchStatus = 'live' | 'upcoming' | 'finished';

export interface TeamInfo {
  name: string;
  shortName: string;
  logoColor: string;
  logoText: string;
  crest?: string;
}

export interface GoalScorer {
  name: string;
  minute: number;
  team: 'home' | 'away';
  penalty?: boolean;
}

export interface MatchStats {
  possession: Array<number>;
  shots: Array<number>;
  shotsOnTarget: Array<number>;
  corners: Array<number>;
  fouls: Array<number>;
  yellowCards: Array<number>;
  redCards: Array<number>;
  offsides: Array<number>;
}

export interface Match {
  id: string;
  leagueId: LeagueId;
  leagueName: string;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  status: MatchStatus;
  kickoffTime: string;
  kickoffDate: string;
  liveMinute?: number;
  homeScore?: number;
  awayScore?: number;
  streamUrl?: string;
  venue?: string;
  goals?: GoalScorer[];
  stats?: MatchStats;
  lineups?: {
    home: string[];
    away: string[];
  };
}

export const iraqiFallbackMatches: Match[] = [];

export const allFallbackMatches: Match[] = [];
);

export const allFallbackMatches: Match[] = Array.of(...iraqiFallbackMatches);
