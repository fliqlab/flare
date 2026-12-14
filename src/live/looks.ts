// Live look renders for the styling screen: the character stays in the venue, only the clothes change.
// Renders are cached by look (in memory and localStorage), so trying a combination again is instant.
import { itemById, story, type Item, type Slot } from '../content';
import { liveDress, liveLook, liveReveal, liveScene } from './ai';
import { mediaUrl } from '../components/Media';
import { avatarOf, avatarsOn, AVATARS } from '../game/avatar';
import { storageKey } from '../variant';

const KEY = storageKey('flare.looks.v1');
const cache = new Map<string, string>(loadCache());
const inflight = new Map<string, Promise<string>>();

function loadCache(): [string, string][] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
function saveCache() {
  try { localStorage.setItem(KEY, JSON.stringify([...cache].slice(-80))); } catch { /* full */ }
}

export const lookKey = (dateId: string, worn: Partial<Record<Slot, string>>) =>
  `${dateId}|${story.dates[dateId].slots.map((s) => worn[s] ?? '-').join(',')}${avatarsOn ? `|${avatarOf()}` : ''}`;

export const cachedLook = (key: string) => cache.get(key) ?? null;

export const personOf = (dateId: string): 'alicia' | 'daniel' | 'theo' | 'kai' | 'model' => {
  const d = story.dates[dateId];
  return !d.guy ? 'model' : d.who === 'HER' ? 'alicia' : (d.guy.toLowerCase() as 'daniel' | 'theo' | 'kai');
};

// what he has on before the player dresses him, and how old he is on that date
const HIS_REST: Record<string, string> = { daniel: 'a faded grey hoodie, dark jeans and white sneakers', theo: 'a paint-flecked white tee, jeans and sneakers', kai: 'a plain black tee, black trousers and black shoes' };
const HIS_AGE: Record<string, string> = { D01: 'eighteen, a college freshman' };

/** Render (or reuse) the current look. Resolves once the image has loaded. */
export function renderLook(proxy: string, dateId: string, worn: Partial<Record<Slot, string>>, timeoutMs: number): Promise<string> {
  const key = lookKey(dateId, worn);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  if (!inflight.has(key)) {
    const d = story.dates[dateId];
    const items = d.slots.map((s) => worn[s]).filter(Boolean).map((id) => itemById.get(id!)!);
    const person = personOf(dateId);
    const guy = person === 'daniel' || person === 'theo' || person === 'kai';
    const av = guy || person === 'model' ? person : avatarOf();
    const rest = guy ? HIS_REST[person] : av === 'model' ? 'a plain nude-beige slip, barefoot' : AVATARS.find((a) => a.id === av)!.everyday;
    const p = (avatarsOn
      ? liveLook({ proxy, avatar: av, rest, age: guy ? HIS_AGE[dateId] : undefined, items, timeoutMs })
      : liveReveal({ proxy, dateId, setting: d.setting, who: d.who === 'HER' ? 'her' : 'him', person: personOf(dateId), items, timeoutMs, dress: true }))
      .then((url) => new Promise<string>((ok, bad) => { const im = new Image(); im.onload = () => ok(url); im.onerror = bad; im.src = url; }))
      .then((url) => { cache.set(key, url); saveCache(); return url; })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return inflight.get(key)!;
}

const abs = (u: string) => new URL(u, window.location.href).href;
const loaded = (url: string) => new Promise<string>((ok, bad) => { const im = new Image(); im.onload = () => ok(url); im.onerror = bad; im.src = url; });

/** Design mode: edit the picture on screen one piece at a time, from the look it shows (`fromWorn`) to the
 *  look picked (`toWorn`). Each step changes only one piece, so the place and everything else stay. */
export async function dressLook(proxy: string, dateId: string, fromUrl: string, fromWorn: Partial<Record<Slot, string>>, toWorn: Partial<Record<Slot, string>>, timeoutMs: number): Promise<string> {
  const d = story.dates[dateId];
  const person = personOf(dateId);
  const base = abs(mediaUrl(`LOOK.${dateId}`));
  let url = fromUrl; const worn = { ...fromWorn };
  for (const slot of d.slots) {
    if ((worn[slot] ?? null) === (toWorn[slot] ?? null)) continue;
    worn[slot] = toWorn[slot];
    const key = lookKey(dateId, worn);
    const hit = cache.get(key);
    if (hit) { url = hit; continue; }
    const id = toWorn[slot];
    let p = inflight.get(key);
    if (!p) {
      p = liveDress({ proxy, from: abs(url), base, slot, item: id ? itemById.get(id)! : null, who: d.who === 'HER' ? 'her' : 'him', person, timeoutMs })
        .then(loaded)
        .then((u) => { cache.set(key, u); saveCache(); return u; })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    url = await p;
  }
  return url;
}

/** A cached render that no longer loads (Runware URLs expire): drop it. */
export function forgetLook(key: string) { if (cache.delete(key)) saveCache(); }

// ---- CGI copy: the date scenes with the look the player made (worker /scene)
const sceneCache = new Map<string, Promise<string>>();
/** Start (or reuse) the live render of a date scene. Resolves once the image has loaded. */
export function sceneShot(proxy: string, code: string, look: string, items: Item[], timeoutMs: number): Promise<string> {
  const key = `${code}|${avatarOf()}|${look}`;
  if (!sceneCache.has(key)) {
    const p = liveScene({ proxy, code, avatar: avatarOf(), look, items, timeoutMs }).then(loaded);
    p.catch(() => sceneCache.delete(key));
    sceneCache.set(key, p);
  }
  return sceneCache.get(key)!;
}
