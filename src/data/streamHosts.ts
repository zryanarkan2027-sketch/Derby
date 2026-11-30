// Websites that are allowed to play .m3u8 (HLS) streams inside Derby.
//
// Add ONLY hosts you control or have the right to use, for example:
//   - a streaming service you pay for (Cloudflare Stream, Mux, ...)
//   - your own streaming server (the one OBS sends to)
// A .m3u8 link from any other website is refused (in the admin panel and on the site).
//
// A listed host also covers its sub-domains: 'example.com' allows 'live.example.com'.

export const HLS_ALLOWED_HOSTS: string[] = [
  'cloudflarestream.com',
  'stream.mux.com',
  // 'stream.your-domain.com',
];

export function isAllowedHlsUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return HLS_ALLOWED_HOSTS.some((allowed) => {
      const a = allowed.toLowerCase();
      return host === a || host.endsWith(`.${a}`);
    });
  } catch {
    return false;
  }
}
