import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';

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

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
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

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);

    const handleFail = () => {
      setFailed(true);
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
      hls?.destroy();
    };
  }, [url, onError]);

  return (
    <div ref={containerRef} className="absolute inset-0 bg-black">
      <video
        ref={videoRef}
        title={title}
        className="w-full h-full"
        controls
        controlsList="nofullscreen"
        playsInline
        autoPlay
      />

      <img
        src="/icon-192.png"
        alt="Derby"
        className="absolute bottom-14 right-8 sm:bottom-16 sm:right-14 z-30 w-9 h-9 sm:w-11 sm:h-11 object-contain pointer-events-none select-none drop-shadow-md"
      />

      <button
        type="button"
        onClick={toggleFullscreen}
        title={isFullscreen ? 'دەرچوون لە شاشەی تەواو' : 'شاشەی تەواو'}
        className="absolute top-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white border border-white/15 backdrop-blur-sm text-xs font-medium transition-opacity opacity-90 hover:opacity-100"
      >
        {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
      </button>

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
