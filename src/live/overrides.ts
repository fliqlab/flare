// Studio edits, live: replaced images and edited script lines, kept by the worker (Cloudflare KV) and
// fetched once at boot. Baking them into the repo (scripts/bake-studio.mjs) makes them permanent.
import { config, replaceMemories, story } from '../content';
import memoriesJson from '../../content/memories.json';
import { applyLines, collectLines, type LineEdit } from '../content/lines';
import { ART } from '../variant';

export interface Overrides {
  lines: Record<string, LineEdit>; media: Record<string, { v: number }>;
  /** the whole edited script, once the studio has edited its structure (lines or images added, removed, moved) */
  script?: { story: { episodes: Record<string, unknown>; dates: Record<string, unknown> }; memories: Record<string, unknown> };
}
let ov: Overrides = { lines: {}, media: {} };
const proxy = () => (config.live.proxyUrl as string).replace(/\/$/, '');

/** Fetch and apply the studio's edits. Never blocks the game for long: on a slow or failed fetch it plays as built. */
export async function loadOverrides(timeoutMs = 2500) {
  if (new URLSearchParams(location.search).has('nostudio')) return;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    const res = await fetch(`${proxy()}/overrides?variant=${ART}`, { signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return;
    ov = { lines: {}, media: {}, ...(await res.json()) };
    if (ov.script) {
      story.episodes = ov.script.story.episodes as never;
      story.dates = ov.script.story.dates as never;
      replaceMemories(ov.script.memories as never);
    } else applyLines(collectLines(story as never, memoriesJson as never), ov.lines);
  } catch { /* play as built */ }
}

/** The studio's replacement for a media file (already resolved per avatar), if there is one. */
export const mediaOverride = (file: string) => {
  const m = ov.media[file];
  return m ? `${proxy()}/media/${ART}/${encodeURIComponent(file)}?v=${m.v}` : null;
};
