import { useState } from 'react';
import { Tv, Play, RefreshCw, Eye } from 'lucide-react';
import { incrementClickCount } from '@/data/streamUrls';
import { classifyStream } from '@/data/streamKinds';
import HlsPlayer from '@/components/HlsPlayer';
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
  return url.includes('?') ? `${url}&autoplay=1` : `${url}?autoplay=1`;
}

function Playback({ url, title }: { url: string; title: string }) {
  if (classifyStream(url) === 'hls') {
    return <HlsPlayer url={url.trim()} title={title} />;
  }
  return (
    <iframe
      src={withAutoplay(url.trim())}
      title={title}
      className="w-full h-full border-0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

/**
 * One big player for all featured channels.
 * - channel names are buttons under the title (one tap switches the channel)
 * - a channel can have several servers: if one stops, the visitor picks another
 * The video loads only after the visitor taps "play", and every start is counted.
 */
export default function FeaturedStreams({ items }: { items: FeaturedItem[] | null }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [serverIdx, setServerIdx] = useState(0);
  const [started, setStarted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Keep only servers that can really play; hide channels without any
  const channels = (items ?? [])
    .map((i) => ({
      ...i,
      // idx = the link's original number (used to count viewers per link)
      servers: i.servers
        .map((s, idx) => ({ ...s, idx }))
        .filter((s) => classifyStream(s.url) !== 'blocked'),
    }))
    .filter((i) => i.servers.length > 0);
  const currentChannel =
    channels.length > 0 ? (channels.find((c) => c.id === activeId) ?? channels[0]) : null;
  const heartbeatServer = currentChannel
    ? currentChannel.servers[Math.min(serverIdx, currentChannel.servers.length - 1)]
    : null;

  // While a visitor is watching, count them as "watching now" on this channel + link
  useHeartbeat(
    started && currentChannel && heartbeatServer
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

  const play = () => {
    incrementClickCount(current.id);
    setStarted(true);
  };

  const selectChannel = (id: string) => {
    if (id === current.id) return;
    setActiveId(id);
    setServerIdx(0);
    // If the player is already running, the new channel starts right away
    if (started) incrementClickCount(id);
  };

  const selectServer = (index: number) => {
    setServerIdx(index);
    setReloadKey((k) => k + 1);
  };

  return (
    <div className="glass-card overflow-hidden border border-white/10 mb-6">
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-bg-800/80 border-b border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-live-500 animate-pulse shrink-0" />
          <Tv className="w-4 h-4 text-accent-400 shrink-0" />
          <span className="text-sm font-bold text-white truncate" dir="auto">
            {current.title}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {viewers >= MIN_VIEWERS_TO_SHOW && (
            <span
              className="flex items-center gap-1 text-[11px] text-slatey-300 bg-bg-600/60 rounded-full px-2.5 py-0.5"
              title="ئێستا سەیری دەکەن"
            >
              <Eye className="w-3 h-3" />
              {viewers} بینەر
            </span>
          )}
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-live-500/15 text-live-400">
            LIVE
          </span>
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
              {viewersOf(liveCounts, c.id) > 0 && ` · ${viewersOf(liveCounts, c.id)}`}
            </button>
          ))}
        </div>
      )}

      <div className="relative w-full aspect-video max-h-[460px] bg-black">
        {started ? (
          <Playback
            key={`${current.id}-${safeIdx}-${reloadKey}`}
            url={server.url}
            title={`${current.title} - ${server.name || `سێرڤەری ${safeIdx + 1}`}`}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 bg-gradient-to-br from-bg-800 via-bg-900 to-bg-900">
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
              viewBox="0 0 800 450"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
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

      {(current.servers.length > 1 || started) && (
        <div className="px-4 py-3 border-t border-white/5 bg-bg-800/40">
          <div className="flex flex-wrap items-center gap-2">
            {current.servers.length > 1 &&
              current.servers.map((s, i) => (
                <button
                  key={`${s.url}-${i}`}
                  onClick={() => selectServer(i)}
                  aria-pressed={i === safeIdx}
                  dir="auto"
                  className={
                    i === safeIdx
                      ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-accent-500'
                      : 'px-4 py-1.5 rounded-full text-xs font-medium bg-bg-600 text-slatey-300 hover:bg-bg-500 hover:text-white transition-colors'
                  }
                >
                  {s.name || `سێرڤەری ${i + 1}`}
                  {(liveCounts[serverKey(current.id, s.idx)] || 0) > 0 &&
                    ` · ${liveCounts[serverKey(current.id, s.idx)]}`}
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
          {started && (
            <p className="mt-2 text-[11px] text-slatey-400">
              ئەگەر پەخشەکە وەستا، تازەی بکەرەوە
              {current.servers.length > 1 ? ' یان سێرڤەرێکی تر هەڵبژێرە.' : '.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
