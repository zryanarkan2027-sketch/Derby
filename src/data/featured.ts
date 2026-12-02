// The featured channels shown at the top of the home page.
// To add one more channel later, add one more line to FEATURED_SLOTS:
// the home page and the admin panel pick it up automatically.
// (Keep the first id as it is: it keeps the old view counter.)

export interface FeaturedSlot {
  id: string;
  /** Shown as the title until you type a channel name in the admin panel */
  fallbackTitle: string;
}

export const FEATURED_SLOTS: FeaturedSlot[] = [
  { id: '__BEIN_NEWS__', fallbackTitle: 'پەخشی ڕاستەوخۆ' },
  { id: '__FEATURED_2__', fallbackTitle: 'پەخشی ڕاستەوخۆ' },
  { id: '__FEATURED_3__', fallbackTitle: 'پەخشی ڕاستەوخۆ' },
  { id: '__FEATURED_4__', fallbackTitle: 'پەخشی ڕاستەوخۆ' },
];

export function isFeaturedId(id: string): boolean {
  return FEATURED_SLOTS.some((s) => s.id === id);
}

/** Older rows have an automatic name like "لینکی ١": that is not a real channel name. */
export function cleanChannelName(name?: string | null): string {
  const n = (name || '').trim();
  return /^(لینکی|سێرڤەری)\s*[\d٠-٩]+$/.test(n) ? '' : n;
}

/** Server names are optional: "" means the site shows "سێرڤەری 1", "سێرڤەری 2" ... */
export function cleanServerName(name: string | undefined, channelTitle: string): string {
  const n = cleanChannelName(name);
  return n && n !== channelTitle ? n : '';
}

/**
 * Direct video files and HLS playlists (.m3u8, .mp4 ...) cannot play inside an <iframe>:
 * the browser shows an empty player. Only embeddable players (for example YouTube) work.
 */
export function isDirectMediaUrl(url: string): boolean {
  const u = (url || '').trim();
  return /\.(m3u8|mp4|m4v|webm|mkv|ts|mpd|flv)(\?|#|$)/i.test(u) || /m3u8/i.test(u);
}
