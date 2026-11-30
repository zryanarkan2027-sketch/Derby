import { isAllowedHlsUrl } from '@/data/streamHosts';
import { isDirectMediaUrl } from '@/data/featured';

/**
 * iframe  = YouTube and other embeddable players
 * hls     = .m3u8 stream from an allowed host (played with the built-in HLS player)
 * blocked = cannot be played inside the page
 */
export type StreamKind = 'iframe' | 'hls' | 'blocked';

function isM3u8(url: string): boolean {
  return /\.m3u8(\?|#|$)/i.test(url) || /m3u8/i.test(url);
}

export function classifyStream(url: string): StreamKind {
  const u = (url || '').trim();
  if (!/^https?:\/\//i.test(u)) return 'blocked';
  if (isM3u8(u)) return isAllowedHlsUrl(u) ? 'hls' : 'blocked';
  if (isDirectMediaUrl(u)) return 'blocked';
  return 'iframe';
}

/** Short explanation for the admin panel when a link is refused. */
export function describeBlocked(url: string): string {
  const u = (url || '').trim();
  if (!/^https?:\/\//i.test(u)) return 'Every link must start with https://';
  if (isM3u8(u)) {
    if (!u.toLowerCase().startsWith('https://')) return 'A .m3u8 link must start with https://';
    return 'This .m3u8 link is from a website that is not allowed yet. Add its domain to HLS_ALLOWED_HOSTS in src/data/streamHosts.ts (only for streams you own or have the rights to).';
  }
  return 'This is a direct video file (.mp4 ...). It cannot play inside the page. Use a YouTube link, an embed link, or an .m3u8 link from an allowed host.';
}
