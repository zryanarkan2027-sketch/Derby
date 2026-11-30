import { useEffect, useRef, useState } from 'react';

// hls.js is loaded only when an .m3u8 stream is played (nothing is added to the normal page).
const HLS_MODULE_URL = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.mjs';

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
      hlsPromise = null; // allow a retry next time
    });
  }
  return hlsPromise;
}

/** Plays an .m3u8 (HLS) stream. iPhones play it natively; other browsers use hls.js. */
export default function HlsPlayer({ url, title }: { url: string; title: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);

    const play = () => {
      video.play().catch(() => {});
    };

    // Safari / iPhone: native HLS
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      const onError = () => setFailed(true);
      video.src = url;
      video.addEventListener('loadedmetadata', play, { once: true });
      video.addEventListener('error', onError);
      return () => {
        video.removeEventListener('error', onError);
        video.removeAttribute('src');
        video.load();
      };
    }

    // Other browsers: hls.js
    let hls: HlsInstance | null = null;
    let cancelled = false;

    loadHls()
      .then((Hls) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          setFailed(true);
          return;
        }
        hls = new Hls({ lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_event: unknown, data: unknown) => {
          if ((data as { fatal?: boolean } | undefined)?.fatal) setFailed(true);
        });
        hls.on(Hls.Events.MANIFEST_PARSED, play);
        hls.loadSource(url);
        hls.attachMedia(video);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [url]);

  return (
    <div className="absolute inset-0 bg-black">
      <video
        ref={videoRef}
        title={title}
        className="w-full h-full"
        controls
        playsInline
        autoPlay
      />
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-black/80">
          <p className="text-slatey-300 text-sm">
            ئەم سێرڤەرە ئێستا کار ناکات. تازەی بکەرەوە یان سێرڤەرێکی تر هەڵبژێرە.
          </p>
        </div>
      )}
    </div>
  );
}
