// Play-throughs ("runs"): each one is its own save, picked Netflix-profile style after the title.
// Index and saves are kept per art set, like the single save before.
import { storageKey } from '../variant';

export interface RunMeta { id: string; name: string; created: number; updated: number; avatar: string | null; hero: string; where: string }
const IDX = storageKey('flare.runs.v1');
const CUR = storageKey('flare.runs.current');
const OLD = storageKey('flare.save.v2'); // the single save from before runs existed
export const saveKey = (id: string) => storageKey(`flare.save.v2:${id}`);

const read = (): RunMeta[] => { try { return JSON.parse(localStorage.getItem(IDX) ?? '[]'); } catch { return []; } };
const write = (l: RunMeta[]) => localStorage.setItem(IDX, JSON.stringify(l));

/** The old single save becomes "Run 1", once. */
function migrate() {
  const old = localStorage.getItem(OLD);
  if (!old) return;
  if (!read().length) {
    const id = newId();
    localStorage.setItem(saveKey(id), old);
    write([{ id, name: 'Run 1', created: Date.now(), updated: Date.now(), avatar: null, hero: 'Alicia', where: '' }]);
    localStorage.setItem(CUR, id);
  }
  localStorage.removeItem(OLD);
}
const newId = () => Math.random().toString(36).slice(2, 10);

migrate();
export const listRuns = () => read().sort((a, b) => b.updated - a.updated);
export const currentRunId = () => { const id = localStorage.getItem(CUR); return id && read().some((r) => r.id === id) ? id : null; };
export const setCurrentRun = (id: string | null) => (id ? localStorage.setItem(CUR, id) : localStorage.removeItem(CUR));
export const loadRunSave = (id: string): unknown => { try { return JSON.parse(localStorage.getItem(saveKey(id)) ?? 'null'); } catch { return null; } };

export function createRun(name: string): RunMeta {
  const l = read();
  const r: RunMeta = { id: newId(), name: name.trim() || `Run ${l.length + 1}`, created: Date.now(), updated: Date.now(), avatar: null, hero: 'Alicia', where: 'Just started' };
  write([...l, r]);
  return r;
}
export const nextRunName = () => `Run ${read().length + 1}`;
export function updateRun(id: string, p: Partial<RunMeta>) { write(read().map((r) => (r.id === id ? { ...r, ...p } : r))); }
export function deleteRun(id: string) {
  write(read().filter((r) => r.id !== id));
  localStorage.removeItem(saveKey(id));
  if (localStorage.getItem(CUR) === id) localStorage.removeItem(CUR);
}
