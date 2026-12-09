import { useState, useEffect, useCallback, useMemo } from 'react';
import { type Match, getBaghdadDateKey } from '@/data/matches';
import { fetchMatches } from '@/data/api';
import {
  getAllStreamData,
  setStreamData,
  setOnlySelected,
  setMatchesVisible,
  convertToEmbedUrl,
  StreamError,
  type StreamData,
} from '@/data/streamUrls';
import { signIn, signOut, getAccessToken } from '@/data/adminAuth';
import Logo from '@/components/Logo';
import { useLiveCounts } from '@/data/liveViewers';
import { FEATURED_SLOTS, isFeaturedId, cleanChannelName, cleanServerName } from '@/data/featured';
import { classifyStream, describeBlocked } from '@/data/streamKinds';
import {
  Lock, Save, Search, Loader2, CheckCircle, ArrowRight,
  AlertCircle, MousePointerClick, Youtube, LogOut, Plus, Trash2, Link2, Eye, EyeOff,
} from 'lucide-react';

interface LinkRow {
  name: string;
  url: string;
}

interface EditState {
  channelName: string;
  streams: LinkRow[];
  affiliates: LinkRow[];
}

type ListKind = 'streams' | 'affiliates';
type DayTab = 'today' | 'tomorrow' | 'yesterday' | 'all';

const MAX_LINKS = 6;
const EMPTY_LINK: LinkRow = { name: '', url: '' };
const DAY_MS = 24 * 60 * 60 * 1000;

const DAY_TABS: { id: DayTab; label: string }[] = [
  { id: 'today', label: 'ئەمڕۆ' },
  { id: 'tomorrow', label: 'سبەی' },
  { id: 'yesterday', label: 'دوێنێ' },
  { id: 'all', label: 'هەموو' },
];

function safeDayKey(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return getBaghdadDateKey(d);
  } catch {
    return '';
  }
}

export default function AdminPanel() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dayTab, setDayTab] = useState<DayTab>('today');
  const [leagueFilter, setLeagueFilter] = useState<string>('all');
  const [planDay, setPlanDay] = useState<'today' | 'tomorrow'>('today');
  const [hideFinished, setHideFinished] = useState(true);
  const [onlyNoLink, setOnlyNoLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const live = useLiveCounts(); // people watching right now, per stream
  const [streamDataMap, setStreamDataMap] = useState<Record<string, StreamData>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState>({
    channelName: '',
    streams: [{ ...EMPTY_LINK }],
    affiliates: [{ ...EMPTY_LINK }],
  });
  const [savedId, setSavedId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Restore an existing session on page load
  useEffect(() => {
    getAccessToken().then((token) => {
      if (token) setAuthenticated(true);
      setCheckingSession(false);
    });
  }, []);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await fetchMatches();
      setMatches(result.matches);
      const data = await getAllStreamData();
      setStreamDataMap(data);
    } catch (err) {
      setLoadError(
        err instanceof StreamError
          ? `Database Error (${err.status}): ${err.message}`
          : 'Failed to load links'
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadMatches();
    }
  }, [authenticated, loadMatches]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      await signIn(emailInput, passwordInput);
      setPasswordInput('');
      setAuthenticated(true);
    } catch {
      setLoginError('Invalid email or password');
      setPasswordInput('');
    }
    setLoggingIn(false);
  };

  const handleLogout = () => {
    signOut();
    setAuthenticated(false);
    setMatches([]);
    setStreamDataMap({});
  };

  // ---------- link editing ----------
  const updateRow = (kind: ListKind, index: number, field: keyof LinkRow, value: string) => {
    setEditState((s) => ({
      ...s,
      [kind]: s[kind].map((l, i) => (i === index ? { ...l, [field]: value } : l)),
    }));
  };

  const addRow = (kind: ListKind, max: number) => {
    setEditState((s) =>
      s[kind].length >= max ? s : { ...s, [kind]: [...s[kind], { ...EMPTY_LINK }] }
    );
  };

  const removeRow = (kind: ListKind, index: number) => {
    setEditState((s) => ({
      ...s,
      [kind]: s[kind].length <= 1 ? [{ ...EMPTY_LINK }] : s[kind].filter((_, i) => i !== index),
    }));
  };

  const startEdit = (matchId: string) => {
    const existing = streamDataMap[matchId];
    const featuredSlot = isFeaturedId(matchId);
    const existingStreams = existing?.streams ?? [];

    let channelName = '';
    let streams: LinkRow[];
    if (featuredSlot) {
      // New rows keep the channel name in platform_name; older rows kept it in the first link's name
      channelName =
        cleanChannelName(existing?.platform_name) || cleanChannelName(existingStreams[0]?.name);
      streams =
        existingStreams.length > 0
          ? existingStreams.map((s) => ({ name: cleanServerName(s.name, channelName), url: s.url }))
          : [{ ...EMPTY_LINK }];
    } else {
      streams =
        existingStreams.length > 0
          ? existingStreams.map((s) => ({ name: s.name, url: s.url }))
          : [{ ...EMPTY_LINK }];
    }

    const affiliates: LinkRow[] =
      existing?.affiliates && existing.affiliates.length > 0
        ? existing.affiliates.map((s) => ({ name: s.name, url: s.url }))
        : [{ ...EMPTY_LINK }];
    setEditingId(matchId);
    setEditState({ channelName, streams, affiliates });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditState({ channelName: '', streams: [{ ...EMPTY_LINK }], affiliates: [{ ...EMPTY_LINK }] });
  };

  const handleSave = async (matchId: string) => {
    setSaving(true);
    setSaveError(null);

    const isFeatured = isFeaturedId(matchId);

    const streams = editState.streams
      .map((l) => ({ name: l.name.trim(), url: convertToEmbedUrl(l.url) }))
      .filter((l) => l.url.length > 0)
      .map((l, i) => ({ name: l.name || (isFeatured ? '' : `لینکی ${i + 1}`), url: l.url }));

    const affiliates = isFeatured
      ? []
      : editState.affiliates
          .map((l) => ({ name: l.name.trim(), url: l.url.trim() }))
          .filter((l) => l.url.length > 0)
          .map((l) => ({ name: l.name || 'پلاتفۆرمی فەرمی', url: l.url }));

    const blocked = streams.find((l) => classifyStream(l.url) === 'blocked');
    if (blocked) {
      setSaveError(describeBlocked(blocked.url));
      setSaving(false);
      return;
    }

    if ([...streams, ...affiliates].some((l) => !/^https?:\/\//i.test(l.url))) {
      setSaveError('Every link must start with https://');
      setSaving(false);
      return;
    }

    const prevData = streamDataMap[matchId];
    const hadLinks = (prevData?.streams?.length || 0) > 0 || (prevData?.affiliates?.length || 0) > 0;
    // first time links are added to a match: show it on the public page automatically
    const makeVisible = !isFeatured && !hadLinks && (streams.length > 0 || affiliates.length > 0);

    try {
      await setStreamData(matchId, {
        streams,
        affiliates,
        channelName: isFeatured ? editState.channelName.trim() : undefined,
        visible: makeVisible ? true : undefined,
      });
      setStreamDataMap((prev) => ({
        ...prev,
        [matchId]: {
          stream_url: streams[0]?.url ?? '',
          streams,
          affiliate_url: affiliates[0]?.url ?? '',
          platform_name: isFeatured ? editState.channelName.trim() : (affiliates[0]?.name ?? ''),
          affiliates,
          click_count: prev[matchId]?.click_count || 0,
          views: prev[matchId]?.views || 0,
          visible: makeVisible ? true : !!prev[matchId]?.visible,
        },
      }));
      setEditingId(null);
      setSavedId(matchId);
      setTimeout(() => setSavedId(null), 2000);
    } catch (err) {
      setSaveError(
        err instanceof StreamError
          ? `Save Error (${err.status}): ${err.message}`
          : 'Failed to save link'
      );
    }
    setSaving(false);
  };

  // ---------- which matches the public page shows ----------
  const onlySelected = !!streamDataMap['__SETTINGS__']?.visible;

  const blankRow = (visible: boolean): StreamData => ({
    stream_url: '',
    affiliate_url: '',
    platform_name: '',
    click_count: 0,
    streams: [],
    affiliates: [],
    views: 0,
    visible,
  });

  const applyVisible = async (ids: string[], visible: boolean) => {
    if (ids.length === 0) return;
    setSaveError(null);
    try {
      await setMatchesVisible(ids, visible, new Set(Object.keys(streamDataMap)));
      setStreamDataMap((prev) => {
        const next = { ...prev };
        for (const id of ids) next[id] = { ...(next[id] ?? blankRow(visible)), visible };
        return next;
      });
    } catch (err) {
      setSaveError(
        err instanceof StreamError
          ? `Error (${err.status}): ${err.message}. Did you run add_visible.sql in Supabase?`
          : 'Failed to update'
      );
    }
  };

  const toggleOnlySelected = async () => {
    setSaveError(null);
    const next = !onlySelected;
    try {
      await setOnlySelected(next);
      setStreamDataMap((prev) => ({
        ...prev,
        __SETTINGS__: { ...(prev['__SETTINGS__'] ?? blankRow(next)), platform_name: 'SETTINGS', visible: next },
      }));
    } catch (err) {
      setSaveError(
        err instanceof StreamError
          ? `Error (${err.status}): ${err.message}. Did you run add_visible.sql in Supabase?`
          : 'Failed to update'
      );
    }
  };

  const goHome = () => {
    window.location.href = '/';
  };

  // ---------- statistics ----------
  const stats = useMemo(() => {
    const now = new Date();
    const key = (offsetDays: number) => getBaghdadDateKey(new Date(now.getTime() - offsetDays * DAY_MS));

    const visitorsByDay = new Map<string, number>();
    let linkClicks = 0;
    let streamViews = 0;
    for (const [id, data] of Object.entries(streamDataMap)) {
      if (id.startsWith('__DAY_')) {
        visitorsByDay.set(id.slice(6, -2), data.click_count || 0);
      } else if (!id.startsWith('__')) {
        linkClicks += data.click_count || 0;
        streamViews += data.views || 0;
      }
    }

    const last7 = Array.from({ length: 7 }, (_, i) => {
      const k = key(6 - i);
      return { key: k, label: k.slice(5), n: visitorsByDay.get(k) || 0 };
    });

    let total = 0;
    visitorsByDay.forEach((n) => (total += n));

    return {
      today: visitorsByDay.get(key(0)) || 0,
      week: last7.reduce((sum, d) => sum + d.n, 0),
      total,
      last7,
      maxDay: Math.max(1, ...last7.map((d) => d.n)),
      linkClicks,
      streamViews,
      featuredViews: FEATURED_SLOTS.reduce(
        (sum, slot) => sum + (streamDataMap[slot.id]?.click_count || 0),
        0
      ),
    };
  }, [streamDataMap]);

  // ---------- match list (day + league + search) ----------
  const dayKeys = useMemo(() => {
    const now = new Date();
    return {
      today: getBaghdadDateKey(now),
      tomorrow: getBaghdadDateKey(new Date(now.getTime() + DAY_MS)),
      yesterday: getBaghdadDateKey(new Date(now.getTime() - DAY_MS)),
    };
  }, []);

  const matchesForDay = useMemo(() => {
    const list = matches.filter((m) => {
      if (dayTab === 'all') return true;
      return safeDayKey(m.kickoffDate) === dayKeys[dayTab];
    });
    return list.sort((a, b) => a.kickoffDate.localeCompare(b.kickoffDate));
  }, [matches, dayTab, dayKeys]);

  const dayCounts = useMemo(() => {
    const counts: Record<DayTab, number> = { today: 0, tomorrow: 0, yesterday: 0, all: matches.length };
    for (const m of matches) {
      const k = safeDayKey(m.kickoffDate);
      if (k === dayKeys.today) counts.today++;
      else if (k === dayKeys.tomorrow) counts.tomorrow++;
      else if (k === dayKeys.yesterday) counts.yesterday++;
    }
    return counts;
  }, [matches, dayKeys]);

  const leagueChips = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of matchesForDay) map.set(m.leagueName, (map.get(m.leagueName) || 0) + 1);
    return Array.from(map.entries());
  }, [matchesForDay]);

  const activeLeague = leagueChips.some(([name]) => name === leagueFilter) ? leagueFilter : 'all';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matchesForDay.filter((m) => {
      if (activeLeague !== 'all' && m.leagueName !== activeLeague) return false;
      if (!q) return true;
      return (
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.leagueName.toLowerCase().includes(q)
      );
    });
  }, [matchesForDay, activeLeague, searchQuery]);

  // ---------- daily planner: every match of today / tomorrow ----------
  const plan = useMemo(() => {
    const key = planDay === 'today' ? dayKeys.today : dayKeys.tomorrow;
    const hasLink = (id: string) =>
      (streamDataMap[id]?.streams?.length || 0) > 0 || (streamDataMap[id]?.affiliates?.length || 0) > 0;

    const all = matches
      .filter((m) => safeDayKey(m.kickoffDate) === key)
      .sort((a, b) => a.kickoffDate.localeCompare(b.kickoffDate));
    const notFinished = all.filter((m) => m.status !== 'finished');

    const shown = all.filter(
      (m) => (!hideFinished || m.status !== 'finished') && (!onlyNoLink || !hasLink(m.id))
    );
    const groups = new Map<string, Match[]>();
    for (const m of shown) groups.set(m.leagueName, [...(groups.get(m.leagueName) || []), m]);

    return {
      key,
      upcoming: notFinished.length,
      withLinks: all.filter((m) => hasLink(m.id)).length,
      needLinks: notFinished.filter((m) => streamDataMap[m.id]?.visible && !hasLink(m.id)).length,
      groups: Array.from(groups.entries()),
      copyList: notFinished,
      hasLink,
    };
  }, [matches, planDay, hideFinished, onlyNoLink, dayKeys, streamDataMap]);

  const copyPlan = async () => {
    const lines: string[] = [
      `📅 ${planDay === 'today' ? 'یارییەکانی ئەمڕۆ' : 'یارییەکانی سبەی'} (${plan.key})`,
    ];
    let lastLeague = '';
    for (const m of plan.copyList) {
      if (m.leagueName !== lastLeague) {
        lines.push('', `🏆 ${m.leagueName}`);
        lastLeague = m.leagueName;
      }
      lines.push(`${m.kickoffTime}  ${m.homeTeam.name} - ${m.awayTeam.name}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSaveError('Copy failed. Select the list and copy it by hand.');
    }
  };

  // "Add link" in the planner: jump to the match in the main list and open its editor
  const goToMatch = (m: Match) => {
    const key = safeDayKey(m.kickoffDate);
    setDayTab(key === dayKeys.tomorrow ? 'tomorrow' : key === dayKeys.yesterday ? 'yesterday' : 'today');
    setLeagueFilter('all');
    setSearchQuery('');
    startEdit(m.id);
    window.setTimeout(() => {
      document.getElementById(`match-${m.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
  };

  // ---------- small UI helpers ----------
  // showNames: show the name field. allowMulti: show add / remove buttons.
  const renderLinksEditor = (
    kind: ListKind,
    max: number,
    showNames: boolean,
    allowMulti: boolean,
    serverNames = false
  ) => (
    <div className="space-y-2">
      {editState[kind].map((link, i) => (
        <div key={i} className="flex items-center gap-2">
          {showNames && (
            <input
              type="text"
              value={link.name}
              onChange={(e) => updateRow(kind, i, 'name', e.target.value)}
              placeholder={
                kind === 'streams'
                  ? serverNames
                    ? `ناوی سێرڤەر (سێرڤەری ${i + 1})`
                    : allowMulti
                      ? `ناو (لینکی ${i + 1})`
                      : 'Channel name (e.g. Real Madrid TV)'
                  : 'ناو (DAZN, beIN...)'
              }
              className={`${
                allowMulti ? 'w-28 sm:w-40' : 'w-40 sm:w-56'
              } shrink-0 bg-bg-600 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slatey-400`}
            />
          )}
          <input
            type="text"
            value={link.url}
            onChange={(e) => updateRow(kind, i, 'url', e.target.value)}
            placeholder={kind === 'streams' ? 'https://youtube.com/...' : 'https://...'}
            className="flex-1 min-w-0 bg-bg-600 border border-white/5 rounded-lg px-4 py-2 text-sm text-white"
            dir="ltr"
          />
          {allowMulti && (
            <button
              type="button"
              onClick={() => removeRow(kind, i)}
              aria-label="Remove link"
              className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg bg-bg-600 hover:bg-live-500/20 text-slatey-300 hover:text-live-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
      {allowMulti && editState[kind].length < max && (
        <button
          type="button"
          onClick={() => addRow(kind, max)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-600 hover:bg-bg-500 text-xs text-slatey-300 hover:text-white transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add another link
        </button>
      )}
    </div>
  );

  const matchStatusBadge = (status: string) => {
    if (status === 'live')
      return <span className="px-2 py-0.5 rounded-full bg-live-500/15 text-live-400 text-[10px] font-bold">LIVE</span>;
    if (status === 'finished')
      return <span className="px-2 py-0.5 rounded-full bg-slatey-600/30 text-slatey-400 text-[10px] font-bold">FT</span>;
    return <span className="px-2 py-0.5 rounded-full bg-accent-500/10 text-accent-400 text-[10px] font-bold">UPCOMING</span>;
  };

  const chipClass = (active: boolean) =>
    active
      ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-accent-500 whitespace-nowrap'
      : 'px-4 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors whitespace-nowrap';

  // ---------- screens ----------
  if (checkingSession) {
    return (
      <div className="min-h-screen bg-bg-900 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-accent-400 animate-spin" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-bg-900 flex items-center justify-center px-4">
        <div className="glass-card p-8 w-full max-w-sm">
          <div className="flex flex-col items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center accent-glow">
              <Lock className="w-7 h-7 text-white" />
            </div>
            <div className="text-center">
              <h1 className="text-xl font-bold text-white">Derby Admin</h1>
              <p className="text-xs text-slatey-400 mt-1">Sign in</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="email"
              autoComplete="username"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setLoginError(null);
              }}
              placeholder="Email"
              autoFocus
              dir="ltr"
              className="w-full bg-bg-600 border border-white/5 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slatey-600 focus:outline-none focus:border-accent-500/50 transition-colors"
            />
            <input
              type="password"
              autoComplete="current-password"
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setLoginError(null);
              }}
              placeholder="Password"
              dir="ltr"
              className={`w-full bg-bg-600 border rounded-xl px-4 py-3 text-sm text-white placeholder:text-slatey-600 focus:outline-none transition-colors ${
                loginError ? 'border-live-500' : 'border-white/5 focus:border-accent-500/50'
              }`}
            />
            {loginError && (
              <p className="text-xs text-live-400 text-center">{loginError}</p>
            )}
            <button
              type="submit"
              disabled={loggingIn || !emailInput || !passwordInput}
              className="w-full py-3 rounded-xl bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-white font-bold text-sm transition-colors"
            >
              {loggingIn ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <button
            onClick={goHome}
            className="mt-4 w-full flex items-center justify-center gap-1.5 text-xs text-slatey-400 hover:text-white transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            Back Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-900">
      <div className="sticky top-0 z-50 bg-bg-800/95 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Logo height={32} />
              <span className="text-accent-400 text-[11px] font-medium border-r border-white/10 pr-3">Admin Panel</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-xs text-slatey-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
              <button
                onClick={goHome}
                className="flex items-center gap-1.5 text-xs text-slatey-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
                Back
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <h2 className="text-lg font-bold text-white mb-1">Stream Links Management</h2>
        <p className="text-xs text-slatey-400 mb-4">
          Add stream links and official affiliate links for matches
        </p>

        {/* Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
          <div className="glass-card p-4 border border-live-500/30 text-center col-span-2 sm:col-span-3">
            <p className="text-xs text-slatey-400 mb-1 flex items-center justify-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-live-500 animate-pulse" />
              Watching now (live)
            </p>
            <p className="text-3xl font-bold text-white">
              {Object.values(live).reduce((sum, n) => sum + n, 0)}
            </p>
          </div>
          <div className="glass-card p-4 border border-accent-500/20 text-center">
            <p className="text-xs text-slatey-400 mb-1">Visitors today</p>
            <p className="text-2xl font-bold text-accent-400">{stats.today}</p>
          </div>
          <div className="glass-card p-4 border border-accent-500/20 text-center">
            <p className="text-xs text-slatey-400 mb-1">Visitors, last 7 days</p>
            <p className="text-2xl font-bold text-accent-400">{stats.week}</p>
          </div>
          <div className="glass-card p-4 border border-white/10 text-center">
            <p className="text-xs text-slatey-400 mb-1">Visitors, total</p>
            <p className="text-2xl font-bold text-white">{stats.total}</p>
          </div>
          <div className="glass-card p-4 border border-white/10 text-center">
            <p className="text-xs text-slatey-400 mb-1">Featured stream views</p>
            <p className="text-2xl font-bold text-white">{stats.featuredViews}</p>
          </div>
          <div className="glass-card p-4 border border-white/10 text-center">
            <p className="text-xs text-slatey-400 mb-1">Match stream views</p>
            <p className="text-2xl font-bold text-white">{stats.streamViews}</p>
          </div>
          <div className="glass-card p-4 border border-white/10 text-center">
            <p className="text-xs text-slatey-400 mb-1">Affiliate button clicks</p>
            <p className="text-2xl font-bold text-white">{stats.linkClicks}</p>
          </div>
        </div>

        <div className="glass-card p-4 mb-2">
          <div className="flex items-end justify-between gap-2" dir="ltr">
            {stats.last7.map((d) => (
              <div key={d.key} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] text-slatey-300">{d.n}</span>
                <div
                  className="w-full max-w-[36px] rounded-t bg-accent-500/70"
                  style={{ height: `${Math.max(4, (d.n / stats.maxDay) * 48)}px` }}
                />
                <span className="text-[9px] text-slatey-400">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
        <p dir="ltr" className="text-[11px] text-slatey-400 mb-5">
          A visitor is counted once per day (Baghdad time). The admin, bots and automated browsers are not counted.
          Counting started when the new version went live.
        </p>

        {(loadError || saveError) && (
          <div className="mb-4 flex items-start gap-2 text-xs text-live-400 bg-live-500/10 rounded-lg px-3 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p>{loadError || saveError}</p>
              <button
                onClick={() => { setLoadError(null); setSaveError(null); }}
                className="text-slatey-400 hover:text-white mt-1 underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Featured channels (shown at the top of the home page) */}
        <div className="space-y-3 mb-5">
          {FEATURED_SLOTS.map((slot, idx) => {
            const d = streamDataMap[slot.id];
            const servers = d?.streams ?? [];
            const channelName =
              cleanChannelName(d?.platform_name) ||
              cleanChannelName(servers[0]?.name) ||
              slot.fallbackTitle;
            const firstUrl = servers[0]?.url || d?.stream_url || '';
            const hasLink = !!firstUrl;
            const playableCount = servers.filter((s) => classifyStream(s.url) !== 'blocked').length;
            const unplayable = hasLink && playableCount === 0;
            const editingThis = editingId === slot.id;
            return (
              <div key={slot.id} className="glass-card p-4 border border-live-500/30">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="px-2 py-0.5 rounded-full bg-live-500/15 text-live-400 text-[10px] font-bold">
                      FEATURED {idx + 1}
                    </span>
                    <span className="text-sm font-bold text-white truncate" dir="auto">{channelName}</span>
                    <span className="flex items-center gap-1 text-[10px] text-slatey-400 bg-bg-600/50 rounded-full px-2 py-0.5">
                      <Eye className="w-3 h-3" />
                      Views: {d?.click_count || 0}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-live-400 bg-live-500/10 rounded-full px-2 py-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-live-500 animate-pulse" />
                      Watching now: {live[slot.id] || 0}
                    </span>
                    {!hasLink && <span className="text-[10px] text-slatey-400">No link set</span>}
                    {servers.length > 1 && (
                      <span className="text-[10px] text-slatey-400">Servers: {servers.length}</span>
                    )}
                    {unplayable && (
                      <span className="text-[10px] text-live-400">
                        Not playable - hidden on the site (check the link / allowed hosts)
                      </span>
                    )}
                  </div>
                  {!editingThis && (
                    <button
                      onClick={() => startEdit(slot.id)}
                      className="px-3 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs text-white font-medium shrink-0"
                    >
                      {savedId === slot.id ? 'Saved' : hasLink ? 'Update Link' : 'Add Link'}
                    </button>
                  )}
                </div>
                {editingThis && (
                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      value={editState.channelName}
                      onChange={(e) => setEditState((s) => ({ ...s, channelName: e.target.value }))}
                      placeholder="Channel name (e.g. Real Madrid TV)"
                      dir="auto"
                      className="w-full bg-bg-600 border border-white/5 rounded-lg px-4 py-2 text-sm text-white placeholder:text-slatey-400"
                    />
                    <label className="block text-xs text-slatey-400">
                      Servers (if one stops, visitors can switch to another)
                    </label>
                    {renderLinksEditor('streams', MAX_LINKS, true, true, true)}
                    <p className="text-[11px] text-slatey-400" dir="ltr">
                      Works: YouTube links, embed links, and .m3u8 links from allowed hosts (see src/data/streamHosts.ts).
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSave(slot.id)}
                        disabled={saving}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white text-xs font-medium"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="px-3 py-1.5 rounded-lg bg-bg-600 hover:bg-bg-500 text-slatey-300 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Daily planner: every match of the day, to prepare the links */}
        <div className="glass-card p-4 mb-4 border border-accent-500/20">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">Daily planner</p>
              <p className="text-[11px] text-slatey-400" dir="ltr">
                {plan.upcoming} upcoming / live · {plan.withLinks} with links · {plan.needLinks} on site without a link
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => setPlanDay('today')} className={chipClass(planDay === 'today')}>
                ئەمڕۆ
              </button>
              <button onClick={() => setPlanDay('tomorrow')} className={chipClass(planDay === 'tomorrow')}>
                سبەی
              </button>
              <button
                onClick={copyPlan}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors"
              >
                {copied ? 'Copied ✓' : 'Copy list'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <button onClick={() => setHideFinished((v) => !v)} className={chipClass(hideFinished)}>
              Hide finished
            </button>
            <button onClick={() => setOnlyNoLink((v) => !v)} className={chipClass(onlyNoLink)}>
              Only without a link
            </button>
          </div>

          {plan.groups.length === 0 ? (
            <p className="text-xs text-slatey-400">
              No matches to show for this day{hideFinished || onlyNoLink ? ' (try turning a filter off)' : ''}.
            </p>
          ) : (
            plan.groups.map(([league, list]) => (
              <div key={league} className="mb-3 last:mb-0">
                <p className="text-[11px] font-bold text-accent-400 mb-1" dir="ltr">
                  {league}
                </p>
                <div className="space-y-1">
                  {list.map((m) => {
                    const linked = plan.hasLink(m.id);
                    const shown = !!streamDataMap[m.id]?.visible;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 bg-bg-600/40 rounded-lg px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] text-slatey-300 shrink-0" dir="ltr">
                            {m.kickoffTime}
                          </span>
                          {matchStatusBadge(m.status)}
                          <span className="text-xs text-white truncate" dir="ltr">
                            {m.homeTeam.name} vs {m.awayTeam.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={linked ? 'text-[10px] text-accent-400' : 'text-[10px] text-warning-400'}>
                            {linked ? 'Link ready' : 'No link'}
                          </span>
                          <button
                            onClick={() => applyVisible([m.id], !shown)}
                            aria-pressed={shown}
                            title={shown ? 'Shown on the public page' : 'Hidden from the public page'}
                            className={
                              shown
                                ? 'w-7 h-7 flex items-center justify-center rounded-lg bg-accent-500/15 text-accent-400 hover:bg-accent-500/25 transition-colors'
                                : 'w-7 h-7 flex items-center justify-center rounded-lg bg-bg-600 text-slatey-400 hover:bg-bg-500 hover:text-white transition-colors'
                            }
                          >
                            {shown ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => goToMatch(m)}
                            className="px-2.5 py-1 rounded-lg bg-bg-600 hover:bg-bg-500 text-[11px] text-white"
                          >
                            {linked ? 'Edit' : 'Add link'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* What the public page shows */}
        <div className="glass-card p-4 mb-4 border border-accent-500/20">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">Public page</p>
              <p className="text-[11px] text-slatey-400" dir="ltr">
                {onlySelected
                  ? 'Visitors see only the matches marked "On site".'
                  : 'Visitors see ALL matches. Turn on "Only selected" to show just your chosen matches.'}
              </p>
            </div>
            <button
              onClick={toggleOnlySelected}
              aria-pressed={onlySelected}
              className={
                onlySelected
                  ? 'px-4 py-2 rounded-lg text-xs font-bold bg-accent-500'
                  : 'px-4 py-2 rounded-lg text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors'
              }
            >
              {onlySelected ? 'Only selected: ON' : 'Only selected: OFF'}
            </button>
          </div>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="text-[11px] text-slatey-400">
              On site: {matches.filter((m) => streamDataMap[m.id]?.visible).length}
            </span>
            <button
              onClick={() => applyVisible(filtered.map((m) => m.id), true)}
              className="px-3 py-1.5 rounded-lg bg-bg-600 hover:bg-bg-500 text-xs text-slatey-300 hover:text-white transition-colors"
            >
              Show all in this list
            </button>
            <button
              onClick={() => applyVisible(filtered.map((m) => m.id), false)}
              className="px-3 py-1.5 rounded-lg bg-bg-600 hover:bg-bg-500 text-xs text-slatey-300 hover:text-white transition-colors"
            >
              Hide all in this list
            </button>
          </div>
        </div>

        {/* Day tabs */}
        <div className="flex items-center gap-2 mb-3 overflow-x-auto no-scrollbar">
          {DAY_TABS.map((t) => (
            <button key={t.id} onClick={() => setDayTab(t.id)} className={chipClass(dayTab === t.id)}>
              {t.label} ({dayCounts[t.id]})
            </button>
          ))}
        </div>

        {/* League chips (only leagues that have matches on the selected day) */}
        {leagueChips.length > 1 && (
          <div className="flex items-center gap-2 mb-3 overflow-x-auto no-scrollbar">
            <button onClick={() => setLeagueFilter('all')} className={chipClass(activeLeague === 'all')}>
              All leagues ({matchesForDay.length})
            </button>
            {leagueChips.map(([name, count]) => (
              <button key={name} onClick={() => setLeagueFilter(name)} className={chipClass(activeLeague === name)}>
                {name} ({count})
              </button>
            ))}
          </div>
        )}

        <div className="relative mb-4">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slatey-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search matches..."
            className="w-full bg-bg-600 border border-white/5 rounded-lg pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-slatey-400 focus:outline-none focus:border-accent-500/50 transition-colors"
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 text-accent-400 animate-spin" />
            <p className="text-slatey-400 text-sm">Loading matches...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <p className="text-slatey-400">
              No matches {dayTab === 'all' ? '' : 'for this day'}.
              {dayTab !== 'all' && ' Try another day above.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((match) => {
              const data = streamDataMap[match.id];
              const streamCount = data?.streams?.length || 0;
              const affiliateList = data?.affiliates || [];
              const hasAny = streamCount > 0 || affiliateList.length > 0;
              const clickCount = data?.click_count || 0;
              const isShown = !!data?.visible;
              const isEditing = editingId === match.id;
              const justSaved = savedId === match.id;
              return (
                <div
                  key={match.id}
                  id={`match-${match.id}`}
                  className={`glass-card p-4 ${onlySelected && !isShown ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {matchStatusBadge(match.status)}
                      <span className="text-xs text-slatey-400 shrink-0">{match.leagueName}</span>
                      <span className="text-sm text-white truncate">
                        {match.homeTeam.name} vs {match.awayTeam.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-slatey-400" dir="ltr">{match.kickoffTime}</span>
                      <span className="flex items-center gap-1 text-[10px] text-slatey-400 bg-bg-600/50 rounded-full px-2 py-0.5">
                        <Eye className="w-3 h-3" />
                        Views: {data?.views || 0}
                      </span>
                      {(live[match.id] || 0) > 0 && (
                        <span className="flex items-center gap-1 text-[10px] text-live-400 bg-live-500/10 rounded-full px-2 py-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-live-500 animate-pulse" />
                          Watching: {live[match.id]}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-[10px] text-slatey-400 bg-bg-600/50 rounded-full px-2 py-0.5">
                        <MousePointerClick className="w-3 h-3" />
                        Link clicks: {clickCount}
                      </span>
                      {hasAny && !isEditing && (
                        <span className="flex items-center gap-1 text-[10px] text-accent-400">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Active
                        </span>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-4">
                      <div>
                        <label className="flex items-center gap-1.5 text-xs text-slatey-400 mb-1.5">
                          <Youtube className="w-3.5 h-3.5 text-live-400" />
                          Stream links (first one opens by default)
                        </label>
                        {renderLinksEditor('streams', MAX_LINKS, true, true)}
                        <p className="text-[11px] text-slatey-400 mt-1" dir="ltr">
                          Works: YouTube links, embed links, and .m3u8 links from allowed hosts (see src/data/streamHosts.ts).
                        </p>
                      </div>

                      <div>
                        <label className="flex items-center gap-1.5 text-xs text-slatey-400 mb-1.5">
                          <Link2 className="w-3.5 h-3.5 text-accent-400" />
                          Affiliate links (each one becomes a watch button)
                        </label>
                        {renderLinksEditor('affiliates', MAX_LINKS, true, true)}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => handleSave(match.id)}
                          disabled={saving}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-white text-sm font-medium"
                        >
                          <Save className="w-4 h-4" />
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="px-3 py-2 rounded-lg bg-bg-600 hover:bg-bg-500 text-slatey-300 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-2 text-xs text-slatey-400">
                        {streamCount > 0 && (
                          <span className="bg-bg-600/60 px-2 py-1 rounded text-live-400">
                            Stream ×{streamCount}
                          </span>
                        )}
                        {affiliateList.map((a, i) => (
                          <span key={`${a.url}-${i}`} className="bg-bg-600/60 px-2 py-1 rounded text-accent-400">
                            {a.name || 'Affiliate'}
                          </span>
                        ))}
                        {!hasAny && <span>No link set</span>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => applyVisible([match.id], !isShown)}
                          aria-pressed={isShown}
                          title={isShown ? 'Shown on the public page' : 'Hidden from the public page'}
                          className={
                            isShown
                              ? 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500/15 text-accent-400 hover:bg-accent-500/25 text-xs font-medium transition-colors'
                              : 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-600 text-slatey-400 hover:bg-bg-500 hover:text-white text-xs transition-colors'
                          }
                        >
                          {isShown ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          {isShown ? 'On site' : 'Hidden'}
                        </button>
                        <button
                          onClick={() => startEdit(match.id)}
                          className="px-3 py-1.5 rounded-lg bg-bg-600 hover:bg-bg-500 text-xs text-white"
                        >
                          {justSaved ? 'Saved' : hasAny ? 'Edit' : 'Add Link'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
