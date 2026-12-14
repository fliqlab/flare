// Client for the live generation proxy (worker/), a Cloudflare Worker that holds the Runware key.
// The page never sees the key. Everything here has a pre-built fallback, so the game plays without it.
import type { Guy, Item, PUCat } from '../content';
import { ART } from '../variant';

export interface CallLog { kind: 'reveal' | 'line' | 'health' | 'look' | 'swap'; ok: boolean; ms: number; detail: string; at: number }
export const callLog: CallLog[] = [];
const log = (e: CallLog) => { callLog.unshift(e); callLog.length = Math.min(callLog.length, 30); };

/** Absolute URL of a file in /public, so Runware can fetch it. */
export const publicUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;

async function post<T>(proxy: string, path: string, body: unknown, timeoutMs: number, kind: CallLog['kind']): Promise<T> {
  const t0 = performance.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`${proxy.replace(/\/$/, '')}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error ?? `HTTP ${res.status}`);
    log({ kind, ok: true, ms: Math.round(performance.now() - t0), detail: json.prompt ?? '', at: Date.now() });
    return json as T;
  } catch (e) {
    log({ kind, ok: false, ms: Math.round(performance.now() - t0), detail: String((e as Error).message ?? e), at: Date.now() });
    throw e;
  } finally { clearTimeout(timer); }
}

export interface RevealReq { proxy: string; dateId: string; setting: string; who: 'her' | 'him'; person: 'alicia' | 'daniel' | 'theo' | 'kai' | 'model'; items: Item[]; timeoutMs: number; dress?: boolean }
export async function liveReveal(r: RevealReq): Promise<string> {
  const body = {
    dateId: r.dateId,
    setting: r.setting,
    who: r.who,
    style: ART === 'cgi' ? 'cgi' : undefined,
    mode: r.dress ? 'dress' : undefined,
    size: r.dress ? 'preview' : undefined,
    base: r.dress ? (r.who === 'him' ? 'a plain white undershirt and plain grey sweatpants, barefoot' : 'a plain nude-beige slip, barefoot') : undefined,
    venue: publicUrl(r.dress ? `live/LOOK.${r.dateId}.jpg` : `live/VENUE.${r.dateId}.jpg`),
    face: r.person === 'model' ? null : publicUrl(`live/${r.person}.jpg`),
    items: r.items.map((i) => ({ name: i.name, slot: i.slot, thumb: publicUrl(`live/items/${i.id}.jpg`) })),
  };
  const out = await post<{ url: string }>(r.proxy, '/reveal', body, r.timeoutMs, 'reveal');
  return out.url;
}

export interface LineReq { proxy: string; guy: Guy; cat: PUCat; stars: number; scene: string; optionA: string; optionB: string; examples: string[]; timeoutMs: number }
export async function liveLine(r: LineReq): Promise<{ choice: string; reply: string; thought: string }> {
  return post(r.proxy, '/line', { guy: r.guy, cat: r.cat, stars: r.stars, scene: r.scene, options: [r.optionA, r.optionB], examples: r.examples }, r.timeoutMs, 'line');
}

export async function health(proxy: string) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${proxy.replace(/\/$/, '')}/health`);
    const j = await res.json();
    log({ kind: 'health', ok: res.ok, ms: Math.round(performance.now() - t0), detail: JSON.stringify(j), at: Date.now() });
    return j as { ok: boolean; image: boolean; text: string };
  } catch (e) {
    log({ kind: 'health', ok: false, ms: Math.round(performance.now() - t0), detail: String(e), at: Date.now() });
    return null;
  }
}

/** CGI copy: her full-body look from her avatar sheet and the pieces she has on so far. */
export async function liveLook(r: { proxy: string; avatar: string; rest: string; age?: string; items: Item[]; timeoutMs: number }): Promise<string> {
  const body = { base: publicUrl('live/'), avatar: r.avatar, rest: r.rest, age: r.age, items: r.items.map((i) => ({ name: i.name, slot: i.slot, thumb: publicUrl(`live/items/${i.id}.jpg`) })) };
  return (await post<{ url: string }>(r.proxy, '/look', body, r.timeoutMs, 'look')).url;
}

/** CGI copy: a story shot after the date, with her in the look she chose. */
export async function liveSwap(r: { proxy: string; code: string; avatar: string; look: string; timeoutMs: number }): Promise<string> {
  const body = { base: publicUrl('live/'), code: r.code, avatar: r.avatar, look: r.look };
  return (await post<{ url: string }>(r.proxy, '/swap', body, r.timeoutMs, 'swap')).url;
}
