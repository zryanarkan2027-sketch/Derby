import { useEffect, useState } from 'react';

const SUPABASE_URL = 'https://oojnshatzltixdbvkheg.supabase.co/rest/v1';
const SUPABASE_ANON_KEY = 'sb_publishable_zhC3cWCxc7hOHbeD1_ZahA_34Ut2hpx';

const HEARTBEAT_MS = 30_000; // a viewer sends a sign of life every 30 s
const REFRESH_MS = 30_000; // the number on the screen refreshes every 30 s

/** A random id for this browser tab. It is not linked to a person and is not stored for later. */
function sessionId(): string {
  try {
    let id = sessionStorage.getItem('derby_sid');
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem('derby_sid', id);
    }
    return id;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** The admin, bots and automated browsers are not counted. */
function isCountable(): boolean {
  try {
    if (localStorage.getItem('derby_admin_session')) return false;
  } catch {
    /* ignore */
  }
  const ua = navigator.userAgent || '';
  if (
    (navigator as Navigator & { webdriver?: boolean }).webdriver ||
    /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)
  ) {
    return false;
  }
  return true;
}

async function rpc(name: string, body: object): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

/** While `streamId` is set, tell the server "this visitor is still watching" every 30 seconds. */
export function useHeartbeat(streamId: string | null): void {
  useEffect(() => {
    if (!streamId || !isCountable()) return;
    const sid = sessionId();
    const send = () => {
      rpc('live_heartbeat', { p_stream: streamId, p_session: sid }).catch(() => {});
    };
    send();
    const timer = window.setInterval(send, HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [streamId]);
}

// ---- shared counter: one request serves every component on the page ----
let counts: Record<string, number> = {};
const listeners = new Set<() => void>();
let timer: number | undefined;

async function refresh(): Promise<void> {
  try {
    const resp = await rpc('get_live_counts', {});
    if (!resp.ok) return;
    const rows = (await resp.json()) as { stream_id: string; viewers: number }[];
    const next: Record<string, number> = {};
    for (const r of rows) next[r.stream_id] = r.viewers;
    counts = next;
    listeners.forEach((l) => l());
  } catch {
    /* keep the last numbers */
  }
}

/** Number of people watching right now, per stream id (refreshes every 30 s). */
export function useLiveCounts(): Record<string, number> {
  const [, force] = useState(0);
  useEffect(() => {
    const listener = () => force((n) => n + 1);
    listeners.add(listener);
    if (timer === undefined) {
      void refresh();
      timer = window.setInterval(refresh, REFRESH_MS);
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
  }, []);
  return counts;
}
