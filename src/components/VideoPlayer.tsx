import { useMemo, useState, type ReactNode } from 'react';
import type { StreamLink } from '@/data/streamUrls';
import { classifyStream } from '@/data/streamKinds';
import HlsPlayer from '@/components/HlsPlayer';
import { ShieldCheck, Radio, Play, RefreshCw, Eye } from 'lucide-react';
import {
  useHeartbeat,
  useLiveCounts,
  serverKey,
  viewersOf,
  MIN_VIEWERS_TO_SHOW,
} from '@/data/liveViewers';

interface VideoPlayerProps {
  /** Old single-link prop (still supported) */
  streamUrl?: string;
  /** New: several links for one match */
  streams?: StreamLink[];
  matchTitle: string;
  /** Optional, used for the poster before playing */
  homeName?: string;
  awayName?: string;
  /** Any element, e.g. <TeamLogo ... /> */
  homeLogo?: ReactNode;
  awayLogo?: ReactNode;
  timeLabel?: string;
  /** Called once when the visitor presses play (used to count views) */
  onPlay?: () => void;
  /** Match id: used to count how many people are watching right now */
  streamId?: string;
}

/** Turns YouTube watch/live/short links into embed links. Only http(s) is allowed. */
function normalizeUrl(raw?: string): string | null {
  const url = (raw || '').trim();
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  if (classifyStream(url) === 'blocked') return null; // cannot play inside the page

  const yt = url.match(
    /(?:youtube\.com\/(?:watch\?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (yt && yt[1]) {
    return 'https://youtube.com' + yt[1] + '?rel=0';
  }
  return url;
}

function withAutoplay(url: string): string {
  if (!/youtube\.com\/embed\//.test(url)) return url;
  return url.includes('?') ? url + '&autoplay=1' : url + '?autoplay=1';
}

export default function VideoPlayer({
  streamUrl,
  streams,
  matchTitle,
  homeName,
  awayName,
  homeLogo,
  awayLogo,
  timeLabel,
  onPlay,
  streamId,
}: VideoPlayerProps) {
  const links = useMemo(() => {
    const source: StreamLink[] =
      streams && streams.length > 0
        ? streams
        : streamUrl
          ? [{ name: 'لینکی ١', url: streamUrl }]
          : [];
    return source
      .map((s, i) => ({ name: s.name?.trim() || 'لینکی ' + (i + 1), url: normalizeUrl(s.url), idx: i }))
      .filter((s): s is { name: string; url: string; idx: number } => Boolean(s.url));
  }, [streams, streamUrl]);

  const [active, setActive] = useState(0);
  const [started, setStarted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // While a visitor is watching, count them as "watching now" (anonymous sign of life)
  const activeLink = links.length > 0 ? links[Math.min(active, links.length - 1)] : null;
  useHeartbeat(started && streamId && activeLink ? serverKey(streamId, activeLink.idx) : null);
  const liveCounts = useLiveCounts();
  const viewers = streamId ? viewersOf(liveCounts, streamId) : 0;

  const hasStream = links.length > 0;
  const current = links[Math.min(active, Math.max(links.length - 1, 0))];
  return (
    <div className="mb-3">
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent-400" />
          <span className="text-sm font-medium text-accent-400">
            ناوەندی پەخش و ڕووماڵی ڕاستەوخۆ
          </span>
        </div>
        {hasStream && (
          <div className="flex items-center gap-2">
            {viewers >= MIN_VIEWERS_TO_SHOW && (
              <span
                className="flex items-center gap-1 text-xs text-slatey-300 bg-bg-600/60 rounded-full px-2.5 py-0.5"
                title="ئێستا سەیری دەکەن"
              >
                <Eye className="w-3 h-3" />
                {viewers} بینەر
              </span>
            )}
            <span className="flex items-center gap-1.5 text-xs font-semibold text-live-400 bg-live-500/10 border border-live-500/20 px-2.5 py-0.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-live-500 animate-pulse" />
              پەخش بەردەستە
            </span>
          </div>
        )}
      </div>

      {/* 16:9 player */}
      <div
        className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-bg-900 shadow-2xl"
        style={{ aspectRatio: '16/9' }}
      >
        {hasStream && current && started ? (
          <>
            {classifyStream(current.url) === 'hls' ? (
              <HlsPlayer
                key={active + '-' + reloadKey}
                url={current.url}
                title={matchTitle + ' - ' + current.name}
              />
            ) : (
              <iframe
                key={active + '-' + reloadKey}
                src={withAutoplay(current.url)}
                title={matchTitle + ' - ' + current.name}
                className="absolute inset-0 w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ border: 0 }}
              />
            )}

                        {/* Derby Watermark Logo (Bottom Right) */}
            <div
              dir="ltr"
              className="absolute bottom-12 right-3 sm:bottom-14 sm:right-4 z-30 flex items-center gap-1.5 sm:gap-2 bg-black/65 backdrop-blur-sm border border-white/10 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg pointer-events-none select-none shadow-lg"
            >
              <svg
                viewBox="0 0 100 100"
                className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                fill="none"
                xmlns="http://w3.org"
              >
                <circle cx="50" cy="50" r="48" fill="#C6F432" />
                <path
                  d="M32 23H48C64.5685 23 78 35.0883 78 50C78 64.9117 64.5685 77 48 77H32V23Z"
                  fill="#0A0F1A"
                />
                <circle cx="47" cy="50" r="11.5" fill="#C6F432" />
                <polygon
                  points="47,42.5 54.1,47.7 51.4,56.1 42.6,56.1 39.9,47.7"
                  fill="#0A0F1A"
                />
              </svg>
              <span className="text-white font-bold text-xs sm:text-sm tracking-wide">
                Derby
              </span>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden bg-gradient-to-br from-bg-800 via-bg-900 to-bg-900">
            {/* Pitch lines */}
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

            <div className="relative z-10 flex flex-col items-center text-center gap-3 sm:gap-4 w-full max-w-lg">
              {/* Teams */}
              {homeName && awayName ? (
                <div className="flex items-center justify-center gap-4 sm:gap-8 w-full">
                  <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                    {homeLogo}
                    <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
                      {homeName}
                    </span>
                  </div>
                  <div className="flex flex-col items-center shrink-0">
                    <span className="text-slatey-400 text-xs font-bold">VS</span>
                    {timeLabel && (
                      <span className="text-white font-bold text-lg sm:text-2xl mt-1">{timeLabel}</span>
                    )}
                  </div>
                  <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                    {awayLogo}
                    <span className="text-white font-bold text-xs sm:text-sm truncate max-w-full">
                      {awayName}
                    </span>
                  </div>
                </div>
              ) : (
                <h3 className="text-white font-bold text-base sm:text-lg">{matchTitle}</h3>
              )}

              {hasStream ? (
                <button
                  onClick={() => {
                    setStarted(true);
                    onPlay?.();
                  }}
                  className="group flex items-center gap-3 px-6 py-3 rounded-full bg-accent-500 hover:bg-accent-400 font-bold text-sm sm:text-base accent-glow transition-colors"
                >
                  <Play className="w-5 h-5 fill-current" />
                  پەخش بکە
                </button>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-bg-600 border border-white/10 flex items-center justify-center">
                    <Radio className="w-6 h-6 text-slatey-300" />
                  </div>
                  <p className="text-slatey-300 text-xs sm:text-sm leading-relaxed max-w-sm">
                    هێشتا لینکی پەخش بۆ ئەم یارییە دانەنراوە. دوایی سەردانی بکەرەوە.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Link picker + refresh */}
      {hasStream && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {links.length > 1 &&
            links.map((l, i) => (
              <button
                key={l.name + '-' + i}
                onClick={() => {
                  setActive(i);
                  setReloadKey((k) => k + 1);
                }}
                className={
                  i === active
                    ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-accent-500'
                    : 'px-4 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors'
                }
              >
                {l.name}
                {streamId &&
                  (liveCounts[serverKey(streamId, l.idx)] || 0) > 0 &&
                  ' · ' + liveCounts[serverKey(streamId, l.idx)]}
              </button>
            ))}

          {started && (
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              تازەکردنەوە
            </button>
          )}
        </div>
      )}

      {hasStream && started && (
        <p className="mt-2 text-[11px] text-slatey-400">
          ئەگەر پەخشەکە وەستا، تازەی بکەرەوە
          {links.length > 1 ? ' یان لینکێکی تر هەڵبژێرە.' : '.'}
        </p>
      )}
    </div>
  );
}
