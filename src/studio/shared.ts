// Shared by the studio's pages: types, the worker API and image URLs.
import configJson from '../../content/config.json';
import type { LineEdit } from '../content/lines';

export type Variant = 'cgi' | 'photo';
export interface Img { group: string; view: string; thumb?: string; media: boolean; prompt?: string; refs?: string[]; size?: [number, number] }
export interface Data { built: string; refs: Record<string, string>; variants: Record<Variant, Record<string, Img>> }
export interface ScriptDoc { story: { episodes: Record<string, any>; dates: Record<string, any> }; memories: Record<string, any> }
export interface Overrides {
  lines: Record<string, LineEdit>; media: Record<string, { v: number; prompt?: string }>;
  script?: ScriptDoc & { base: string; rev: number; at: number; deployed?: number };
}

export const PROXY = (configJson.live.proxyUrl as string).replace(/\/$/, '');
export const PW_KEY = 'flare.studio.pw';
export const abs = (p: string) => new URL(p, location.href).href;
export const workerImg = (variant: Variant, name: string, v: number) => `${PROXY}/media/${variant}/${encodeURIComponent(name)}?v=${v}`;

export async function api<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${PROXY}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, password: localStorage.getItem(PW_KEY) ?? '' }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error ?? `HTTP ${res.status}`);
  return j as T;
}

/** What the studio shows for a media name: the live replacement, else the built file, else nothing yet. */
export function imageFor(data: Data, ov: Overrides, variant: Variant, name: string): string | null {
  if (ov.media[name]) return workerImg(variant, name, ov.media[name].v);
  const img = data.variants[variant][name];
  return img ? abs(img.view) : null;
}

export type Draft = ScriptDoc & { base: string; rev: number; at: number };

/** A small picture of a media name for pickers: the thumbnail when there is one, else the image itself. */
export function thumbFor(data: Data, ov: Overrides, variant: Variant, name: string): string | null {
  if (ov.media[name]) return workerImg(variant, name, ov.media[name].v);
  const img = data.variants[variant][name];
  return img ? abs(img.thumb ?? img.view) : null;
}
