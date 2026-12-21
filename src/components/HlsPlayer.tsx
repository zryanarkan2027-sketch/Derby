import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, PictureInPicture2, Wifi, WifiOff, Lock, Unlock } from 'lucide-react';

const HLS_MODULE_URL = 'https://jsdelivr.net';

interface HlsInstance {
  loadSource(url: string): void;
  attachMedia(el: HTMLVideoElement): void;
  destroy(): void;
  on(event: string, cb: (...args: unknown[]) => void): void;
}
interface HlsStatic {
  new (config?: object): HlsInstance;
  isSupported(): boolean;
  Events: { ERROR: string; MANIFEST_PARSED: string };
}

let hlsPromise: Promise<HlsStatic> | null = null;

function loadHls(): Promise<HlsStatic> {
  if (!hlsPromise) {
    const url = HLS_MODULE_URL;
    hlsPromise = import(/* @vite-ignore */ url).then((m) => (m.default ?? m.Hls) as HlsStatic);
    hlsPromise.catch(() => {
      hlsPromise = null;
    });
  }
  return hlsPromise;
}

export default function HlsPlayer({
  url,
  title,
  onError,
}: {
  url: string;
  title: string;
  onError?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [canPip, setCanPip] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    setCanPip(
      typeof document !== 'undefined' &&
        'pictureInPictureEnabled' in document &&
        Boolean(document.pictureInPictureEnabled)
    );

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const toggleFullscreen = async () => {
    if (isLocked) return;
    const container = containerRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!container) return;

    try {
      if (!document.fullscreenElement) {
        if (container.requestFullscreen) {
          await container.requestFullscreen();
        } else if (video?.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const togglePip = async () => {
    if (isLocked) return;
    const video = videoRef.current;
    if (!video) return;

    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);
    setIsBuffering(true);

    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onCanPlay = () => setIsBuffering(false);

    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('canplay', onCanPlay);

    const handleFail = () => {
      setFailed(true);
      setIsBuffering(false);
      onError?.();
    };

    const play = () => {
      video.play().catch(() => {});
    };

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      video.addEventListener('loadedmetadata', play, { once: true });
      video.addEventListener('error', handleFail);
      return () => {
        video.removeEventListener('waiting', onWaiting);
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('canplay', onCanPlay);
        video.removeEventListener('error', handleFail);
        video.removeAttribute('src');
        video.load();
      };
    }

    let hls: HlsInstance | null = null;
    let cancelled = false;

    loadHls()
      .then((Hls) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          handleFail();
          return;
        }
        hls = new Hls({ lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_event: unknown, data: unknown) => {
          if ((data as { fatal?: boolean } | undefined)?.fatal) handleFail();
        });
        hls.on(Hls.Events.MANIFEST_PARSED, play);
        hls.loadSource(url);
        hls.attachMedia(video);
      })
      .catch(() => {
        if (!cancelled) handleFail();
      });

    return () => {
      cancelled = true;
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('canplay', onCanPlay);
      hls?.destroy();
    };
  }, [url, onError]);

  return (
    <div ref={containerRef} className="absolute inset-0 bg-black">
      <video
        ref={videoRef}
        title={title}
        className="w-full h-full"
        controls={!isLocked}
        controlsList="nofullscreen"
        playsInline
        autoPlay
      />

      {/* Transparent Shield when Screen is Locked */}
      {isLocked && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-20 bg-transparent"
        />
      )}

      {/* Derby Watermark Logo */}
      <img
        src="/icon-192.png"
        alt="Derby"
        className="absolute bottom-14 right-8 sm:bottom-16 sm:right-14 z-30 w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none select-none drop-shadow-md"
      />

      {/* Top Left Controls: Lock + Fullscreen + Picture-in-Picture */}
      <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setIsLocked((prev) => !prev)}
          title={isLocked ? 'کردنەوەی قوفڵی شاشە' : 'قوفڵکردنی شاشە (ڕێگری لە دەستلێدانی هەڵە)'}
          className={
            isLocked
              ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C6F432] text-black font-bold text-xs shadow-lg transition-all'
              : 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white border border-white/15 backdrop-blur-sm text-xs font-medium transition-opacity opacity-90 hover:opacity-100'
          }
        >
          {isLocked ? (
            <>
              <Lock className="w-4 h-4" />
              <span>قوفڵە</span>
            </>
          ) : (
            <Unlock className="w-4 h-4" />
          )}
        </button>

        {!isLocked && (
          <>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'دەرچوون لە شاشەی تەواو' : 'شاشەی تەواو'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white border border-white/15 backdrop-blur-sm text-xs font-medium transition-opacity opacity-90 hover:opacity-100"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>

            {canPip && (
              <button
                type="button"
                onClick={togglePip}
                title="پەنجەرەی بچووک (Picture-in-Picture)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white border border-white/15 backdrop-blur-sm text-xs font-medium transition-opacity opacity-90 hover:opacity-100"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Top Right Connection Status Indicator */}
      {!failed && !isLocked && (
        <div className="absolute top-3 right-3 z-30 pointer-events-none select-none">
          {!isOnline ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/80 text-white text-[11px] font-bold backdrop-blur-sm">
              <WifiOff className="w-3.5 h-3.5" />
              ئینتەرنێت پچڕاوە
            </span>
          ) : isBuffering ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/80 text-black text-[11px] font-bold backdrop-blur-sm">
              <Wifi className="w-3.5 h-3.5 animate-pulse" />
              ئینتەرنێت خاوە...
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/55 border border-white/10 text-[#C6F432] text-[11px] font-semibold backdrop-blur-sm opacity-85">
              <Wifi className="w-3.5 h-3.5" />
              پەیوەندی جێگیرە
            </span>
          )}
        </div>
      )}

      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-black/80 z-40">
          <p className="text-slatey-300 text-sm">
            ئەم سێرڤەرە وەستا. ئەگەر سێرڤەری تر هەبێت بە شێوەی خۆکار دەگۆڕدرێت...
          </p>
        </div>
      )}
    </div>
  );
}
