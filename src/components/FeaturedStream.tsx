import { useCallback, useEffect, useRef, useState } from 'react';
import { Tv, Play, RefreshCw, Eye, Clock, CheckCircle2 } from 'lucide-react';
import { incrementClickCount } from '@/data/streamUrls';
import { classifyStream } from '@/data/streamKinds';
import type { Match } from '@/data/matches';
import HlsPlayer from '@/components/HlsPlayer';
import MatchPoll from '@/components/MatchPoll';
import ShareMatchButton from '@/components/ShareMatchButton';
import TeamLogo from '@/components/TeamLogo';
import {
  useHeartbeat,
  useLiveCounts,
  serverKey,
  viewersOf,
  MIN_VIEWERS_TO_SHOW,
} from '@/data/liveViewers';

export interface FeaturedServer {
  name: string;
  url: string;
}

export interface FeaturedItem {
  id: string;
  title: string;
  servers: FeaturedServer[];
}

function withAutoplay(url: string): string {
  if (!/youtube\.com\/embed\//.test(url)) return url;
  return url.includes('?') ? url + '&autoplay=1' : url + '?autoplay=1';
}

function parseFeaturedTeams(title: string): { home: string; away: string; hasVs: boolean } {
  const cleaned = title
    .replace(/پەخشی ڕاستەوخۆی یاری|پەخشی ڕاستەوخۆی|پەخشی ڕاستەوخۆ|یاری/g, '')
    .replace(/\d{1,2}:\d{2}\s*(?:am|pm|د\.ن|پ\.ن|شەو|ئێوارە|بەیانی)?/gi, '')
    .trim();

  const parts = cleaned.split(/\s+(?:vs\.?|VS\.?|-|–|—|بەرامبەر)\s+/);
  if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
    return {
      home: parts[0].trim(),
      away: parts[1].trim(),
      hasVs: true,
    };
  }
  return {
    home: 'بردنەوەی یانەی یەکەم',
    away: 'بردنەوەی یانەی دووەم',
    hasVs: false,
  };
}

function isFeaturedTimeFinished(title?: string): boolean {
  if (!title) return false;
  const normalized = title.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
  const match = normalized.match(/(\d{1,2}):(\d{2})/);
  if (!match) return false;

  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);

  if ((/pm|د\.ن|شەو|ئێوارە/i.test(normalized)) && hour < 12) {
    hour += 12;
  } else if ((/am|پ\.ن|بەیانی/i.test(normalized)) && hour === 12) {
    hour = 0;
  }

  const erbilNowStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Baghdad' });
  const now = new Date(erbilNowStr);
  const nowHour = now.getHours();

  if (hour >= 20 && nowHour >= 1 && nowHour <= 6) {
    return true;
  }

  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  const elapsedMinutes = (now.getTime() - target.getTime()) / (1000 * 60);

  if (elapsedMinutes > 125 && elapsedMinutes < 600) {
    return true;
  }

  return false;
}

function getSecondsUntilFeatured(title?: string): number {
  if (!title || isFeaturedTimeFinished(title)) return 0;

  const normalized = title.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
  const match = normalized.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;

  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);

  if ((/pm|د\.ن|شەو|ئێوارە/i.test(normalized)) && hour < 12) {
    hour += 12;
  } else if ((/am|پ\.ن|بەیانی/i.test(normalized)) && hour === 12) {
    hour = 0;
  }

  const erbilNowStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Baghdad' });
  const now = new Date(erbilNowStr);

  const target = new Date(now);
  target.setHours(hour, minute - 5, 0, 0);

  if (target.getTime() <= now.getTime() && now.getHours() >= 18 && hour <= 5) {
    target.setDate(target.getDate() + 1);
  }

  const diffSeconds = Math.floor((target.getTime() - now.getTime()) / 1000);

  if (diffSeconds > 0 && diffSeconds <= 82800) {
    return diffSeconds;
  }
  return 0;
}

function Playback({
  url,
  title,
  onError,
}: {
  url: string;
  title: string;
  onError?: () => void;
}) {
  if (classifyStream(url) === 'hls') {
    return <HlsPlayer url={url.trim()} title={title} onError={onError} />;
  }
  return (
    <>
      <iframe
        src={withAutoplay(url.trim())}
        title={title}
        className="w-full h-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <img
        src="/icon-192.png"
        alt="Derby"
        className="absolute bottom-14 right-8 sm:bottom-16 sm:right-14 z-30 w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none select-none drop-shadow-md"
      />
    </>
  );
}
export default function FeaturedStreams({
  items,
  matches = [],
}: {
  items: FeaturedItem[] | null;
  matches?: Match[];
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [serverIdx, setServerIdx] = useState(0);
  const [started, setStarted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const failoverTimerRef = useRef<number | null>(null);

  const channels = (items ?? [])
    .map((i) => ({
      ...i,
      servers: i.servers
        .map((s, idx) => ({ ...s, idx }))
        .filter((s) => classifyStream(s.url) !== 'blocked'),
    }))
    .filter((i) => i.servers.length > 0);

  const currentChannel =
    channels.length > 0 ? (channels.find((c) => c.id === activeId) ?? channels[0]) : null;
  const currentTitle = currentChannel?.title;
  const serverCount = currentChannel?.servers.length ?? 0;

  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    getSecondsUntilFeatured(currentTitle)
  );

  const handleStreamError = useCallback(() => {
    if (serverCount <= 1) return;
    if (failoverTimerRef.current) window.clearTimeout(failoverTimerRef.current);
    failoverTimerRef.current = window.setTimeout(() => {
      setServerIdx((prev) => (prev + 1) % serverCount);
      setReloadKey((k) => k + 1);
    }, 4000);
  }, [serverCount]);

  useEffect(() => {
    return () => {
      if (failoverTimerRef.current) window.clearTimeout(failoverTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSecondsLeft(getSecondsUntilFeatured(currentTitle));
    const timer = setInterval(() => {
      const rem = getSecondsUntilFeatured(currentTitle);
      setSecondsLeft(rem);
    }, 1000);
    return () => clearInterval(timer);
  }, [currentTitle]);

  const heartbeatServer = currentChannel
    ? currentChannel.servers[Math.min(serverIdx, currentChannel.servers.length - 1)]
    : null;

  useHeartbeat(
    started && secondsLeft === 0 && currentChannel && heartbeatServer
      ? serverKey(currentChannel.id, heartbeatServer.idx)
      : null
  );
  const liveCounts = useLiveCounts();

  if (items === null) {
    return <div className="glass-card mb-6 aspect-video max-h-[460px] animate-pulse" />;
  }
  if (channels.length === 0) return null;

  const current = channels.find((c) => c.id === activeId) ?? channels[0];
  const safeIdx = Math.min(serverIdx, current.servers.length - 1);
  const server = current.servers[safeIdx];
  const viewers = viewersOf(liveCounts, current.id);
  const hasScheduledTime = /\d{1,2}:\d{2}/.test(current.title);
  const teams = parseFeaturedTeams(current.title);

  // Match by team names OR by exact kickoff time if only one match was at that hour
  const timeMatch = current.title.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()).match(/(\d{1,2}:\d{2})/);
  const matchedGame =
    matches.find((m) => {
      if (!teams.hasVs) return false;
      const h = m.homeTeam.name.toLowerCase();
      const a = m.awayTeam.name.toLowerCase();
      const t1 = teams.home.toLowerCase();
      const t2 = teams.away.toLowerCase();
      return (
        (h.includes(t1) || t1.includes(h) || a.includes(t1) || t1.includes(a)) &&
        (h.includes(t2) || t2.includes(h) || a.includes(t2) || t2.includes(a))
      );
    }) ??
    (timeMatch
      ? matches.find((m) => m.kickoffTime === timeMatch[1] && m.status === 'finished')
      : undefined);

  const isFinished =
    (matchedGame && matchedGame.status === 'finished') ||
    (hasScheduledTime && isFeaturedTimeFinished(current.title));

  const isWaitingForKickoff = !isFinished && secondsLeft > 0;

  const hours = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;
  const formattedCountdown =
    hours > 0
      ? String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0')
      : String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');

  const play = () => {
    incrementClickCount(current.id);
    setStarted(true);
  };

  const selectChannel = (id: string) => {
    if (id === current.id) return;
    setActiveId(id);
    setServerIdx(0);
    const nextChannel = channels.find((c) => c.id === id);
    if (started && nextChannel && getSecondsUntilFeatured(nextChannel.title) === 0) {
      incrementClickCount(id);
    }
  };

  const selectServer = (index: number) => {
    setServerIdx(index);
    setReloadKey((k) => k + 1);
  };

  return (
    <div className="glass-card overflow-hidden border border-white/10 mb-6">
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-bg-800/80 border-b border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          {!isFinished && (
            <span className="w-2.5 h-2.5 rounded-full bg-live-500 animate-pulse shrink-0" />
          )}
          <Tv className="w-4 h-4 text-accent-400 shrink-0" />
          <span className="text-sm font-bold text-white truncate" dir="auto">
            {current.title}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isFinished && viewers >= MIN_VIEWERS_TO_SHOW && (
            <span
              className="flex items-center gap-1 text-[11px] text-slatey-300 bg-bg-600/60 rounded-full px-2.5 py-0.5"
              title="ئێستا سەیری دەکەن"
            >
              <Eye className="w-3 h-3" />
              {viewers} بینەر
            </span>
          )}
          {isFinished ? (
            <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-bg-600 text-slatey-300 border border-white/10">
              <CheckCircle2 className="w-3 h-3 text-[#C6F432]" />
              کۆتایی هات
            </span>
          ) : isWaitingForKickoff ? (
            <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-accent-500/15 text-accent-400">
              <Clock className="w-3 h-3" />
              ئامادەکراوە
            </span>
          ) : (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-live-500/15 text-live-400">
              LIVE
            </span>
          )}
        </div>
      </div>

      {channels.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-white/5 bg-bg-800/40">
          {channels.map((c) => (
            <button
              key={c.id}
              onClick={() => selectChannel(c.id)}
              aria-pressed={c.id === current.id}
              dir="auto"
              className={
                c.id === current.id
                  ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-accent-500'
                  : 'px-4 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors'
              }
            >
              {c.title}
              {viewersOf(liveCounts, c.id) > 0 && ' · ' + viewersOf(liveCounts, c.id)}
            </button>
          ))}
        </div>
      )}

      <div className="relative w-full aspect-video max-h-[460px] bg-black">
        {isFinished ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 sm:gap-4 p-4 bg-gradient-to-br from-bg-800 via-bg-900 to-bg-900">
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
              viewBox="0 0 800 450"
              fill="none"
              xmlns="http://w3.org"
              preserveAspectRatio="xMidYMid slice"
            >
              <rect x="30" y="25" width="740" height="400" rx="8" stroke="#C6F432" strokeWidth="3" />
              <line x1="400" y1="25" x2="400" y2="425" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="65" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="6" fill="#C6F432" />
              <rect x="30" y="115" width="110" height="220" stroke="#C6F432" strokeWidth="3" />
              <rect x="660" y="115" width="110" height="220" stroke="#C6F432" strokeWidth="3" />
            </svg>

            <img
              src="/icon-192.png"
              alt="Derby"
              className="absolute top-3 right-3 sm:top-4 sm:right-4 w-7 h-7 sm:w-9 sm:h-9 object-contain opacity-90"
            />

            <div className="relative z-10 flex flex-col items-center gap-3 text-center w-full max-w-lg px-2">
              {matchedGame ? (
                <div className="flex items-center justify-center gap-4 sm:gap-8 w-full">
                  <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                    <TeamLogo team={matchedGame.homeTeam} size={56} />
                    <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
                      {matchedGame.homeTeam.name}
                    </span>
                  </div>

                  <div className="flex flex-col items-center shrink-0">
                    <span className="text-[11px] font-bold text-[#C6F432] bg-[#C6F432]/10 border border-[#C6F432]/30 px-2.5 py-0.5 rounded-full mb-1">
                      کۆتایی هات
                    </span>
                    <span className="text-white font-extrabold text-3xl sm:text-5xl tracking-wider">
                      {matchedGame.homeScore ?? 0} - {matchedGame.awayScore ?? 0}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                    <TeamLogo team={matchedGame.awayTeam} size={56} />
                    <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
                      {matchedGame.awayTeam.name}
                    </span>
                  </div>
                </div>
              ) : teams.hasVs ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  <span className="text-[11px] font-bold text-[#C6F432] bg-[#C6F432]/10 border border-[#C6F432]/30 px-2.5 py-0.5 rounded-full">
                    کۆتایی هات
                  </span>
                  <div className="flex items-center justify-center gap-4 sm:gap-8 w-full">
                    <span className="text-white font-bold text-sm sm:text-xl flex-1 text-center truncate">
                      {teams.home}
                    </span>
                    <span className="text-[#C6F432] font-extrabold text-xl sm:text-2xl shrink-0">
                      VS
                    </span>
                    <span className="text-white font-bold text-sm sm:text-xl flex-1 text-center truncate">
                      {teams.away}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-white font-bold text-base sm:text-xl">{current.title}</p>
              )}

              <p className="text-slatey-400 text-xs sm:text-sm">
                پەخشی ڕاستەوخۆی ئەم یارییە کۆتایی هاتووە
              </p>
            </div>
          </div>
        ) : isWaitingForKickoff ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 bg-gradient-to-br from-bg-800 via-bg-900 to-bg-900">
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
              viewBox="0 0 800 450"
              fill="none"
              xmlns="http://w3.org"
              preserveAspectRatio="xMidYMid slice"
            >
              <rect x="30" y="25" width="740" height="400" rx="8" stroke="#C6F432" strokeWidth="3" />
              <line x1="400" y1="25" x2="400" y2="425" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="65" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="6" fill="#C6F432" />
            </svg>

            <div className="relative z-10 flex flex-col items-center gap-3 text-center max-w-md px-2">
              <img src="/icon-192.png" alt="Derby" className="w-12 h-12 sm:w-14 sm:h-14 object-contain" />
              <p className="text-white font-bold text-base sm:text-lg" dir="auto">
                {current.title}
              </p>
              <div className="flex flex-col items-center gap-1.5 bg-black/50 border border-accent-500/30 backdrop-blur-md px-5 py-2.5 rounded-2xl shadow-lg">
                <span className="text-accent-400 text-xs sm:text-sm font-bold">
                  {hours > 0
                    ? hours + ' کاتژمێر و ' + mins + ' خولەک ماوە بۆ دەستپێکردنی پەخشەکە'
                    : mins > 0
                      ? mins + ' خولەک ماوە بۆ دەستپێکردنی پەخشەکە'
                      : 'کەمتر لە خولەکێک ماوە بۆ پەخشەکە'}
                </span>
                <span dir="ltr" className="text-white font-mono font-extrabold text-2xl sm:text-3xl tracking-wider">
                  {formattedCountdown}
                </span>
                <span className="text-slatey-400 text-[11px]">
                  پەخشەکە ٥ خولەک پێش یاری بە شێوەی خۆکار دەکرێتەوە
                </span>
              </div>
            </div>
          </div>
        ) : started || hasScheduledTime ? (
          <Playback
            key={current.id + '-' + safeIdx + '-' + reloadKey}
            url={server.url}
            title={current.title + ' - ' + (server.name || 'سێرڤەری ' + (safeIdx + 1))}
            onError={handleStreamError}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 bg-gradient-to-br from-bg-800 via-bg-900 to-bg-900">
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
              viewBox="0 0 800 450"
              fill="none"
              xmlns="http://w3.org"
              preserveAspectRatio="xMidYMid slice"
            >
              <rect x="30" y="25" width="740" height="400" rx="8" stroke="#C6F432" strokeWidth="3" />
              <line x1="400" y1="25" x2="400" y2="425" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="65" stroke="#C6F432" strokeWidth="3" />
              <circle cx="400" cy="225" r="6" fill="#C6F432" />
            </svg>

            <div className="relative z-10 flex flex-col items-center gap-3 text-center max-w-full">
              <p className="text-white font-bold text-base sm:text-lg truncate max-w-full" dir="auto">
                {current.title}
              </p>
              <button
                onClick={play}
                className="flex items-center gap-3 px-6 py-3 rounded-full bg-accent-500 hover:bg-accent-400 font-bold text-sm sm:text-base accent-glow transition-colors"
              >
                <Play className="w-5 h-5 fill-current" />
                پەخش بکە
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Share Match Button */}
      <div className="px-4 pt-3 pb-2 flex justify-end bg-bg-800/40">
        <ShareMatchButton title={current.title} />
      </div>

      {!isFinished && !isWaitingForKickoff && (current.servers.length > 1 || started || hasScheduledTime) && (
        <div className="px-4 py-3 border-t border-white/5 bg-bg-800/40">
          <div className="flex flex-wrap items-center gap-2">
            {current.servers.length > 1 &&
              current.servers.map((s, i) => (
                <button
                  key={s.url + '-' + i}
                  onClick={() => selectServer(i)}
                  aria-pressed={i === safeIdx}
                  dir="auto"
                  className={
                    i === safeIdx
                      ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-accent-500'
                      : 'px-4 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors'
                  }
                >
                  {s.name || 'سێرڤەری ' + (i + 1)}
                  {(liveCounts[serverKey(current.id, s.idx)] || 0) > 0 &&
                    ' · ' + liveCounts[serverKey(current.id, s.idx)]}
                </button>
              ))}
            {(started || hasScheduledTime) && (
              <button
                onClick={() => setReloadKey((k) => k + 1)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                تازەکردنەوە
              </button>
            )}
          </div>
          {(started || hasScheduledTime) && (
            <p className="mt-2 text-[11px] text-slatey-400">
              ئەگەر پەخشەکە وەستا، تازەی بکەرەوە
              {current.servers.length > 1 ? ' یان سێرڤەرێکی تر هەڵبژێرە.' : '.'}
            </p>
          )}
        </div>
      )}

      {/* Match Prediction Poll (Automatically hidden when finished) */}
      {!isFinished && hasScheduledTime && (
        <div className="px-4 pt-3 pb-1 border-t border-white/5 bg-bg-800/40">
          <MatchPoll
            matchId={current.id}
            homeName={teams.home}
            awayName={teams.away}
          />
        </div>
      )}
    </div>
  );
}
