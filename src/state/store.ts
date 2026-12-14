import { create } from 'zustand';
import {
  config, firstEpisodeOf, GUY_INFO, GUYS, guyOfEpisode, itemById, items, powerups, story, studio,
  type Guy, type Item, type Node, type PUCat, type Rarity, type ResultKey, type Slot,
} from '../content';
import { RULES } from '../content';
import { newSave, type ChoiceView, type PUOption, type Run, type Save } from './save';
import { scoreDate } from '../game/scoring';
import { draw, pullTen, type PullContext } from '../game/gacha';
import { audio, type Bed } from '../audio/audio';
import { liveLine } from '../live/ai';
import { bark, type BarkTrigger } from '../game/barks';
import { createRun, currentRunId, deleteRun as dropRun, loadRunSave, saveKey, setCurrentRun, updateRun } from './runs';
import { AVATAR_PRICE, avatarsOn, setAvatar } from '../game/avatar';
import { sceneShot } from '../live/looks';
import liveShots from '../../content/cgi/live-shots.json';

/** CGI copy: shots after a date that show her in the look the player chose (rendered live, per-avatar fallback). */
const LIVE_SHOTS = liveShots as Record<string, string[]>;


export type Screen = 'title' | 'runs' | 'story' | 'hub' | 'timeline' | 'wardrobe' | 'memories' | 'design' | 'end';
export interface Toast { id: number; text: string; accent?: string; kind?: 'chem' | 'stab' | 'info' | 'reward' }
export interface PullShow { items: Item[]; source: 'story' | 'wardrobe' | 'styling' | 'roll' | 'gift'; ctx: PullContext; canReroll: boolean; free: boolean }

interface UI {
  screen: Screen;
  timelineGuy: Guy | null;
  storeOpen: boolean;
  devOpen: boolean;
  pullShow: PullShow | null;
  memoryView: string | null;
  toasts: Toast[];
  bubble: { text: string; key: number } | null;
  crash: boolean;
  stabPop: { from: number; to: number; key: number; big: boolean } | null;
  confirm: { title: string; body: string; ok: string; onOk: () => void } | null;
  purchase: { title: string; price: string; grant: () => void } | null;
  memCard: { ids: string[]; resume: 'pull' | 'run' | null } | null;
  avatarEdit: boolean;           // the change-your-look screen, opened from the hub or wardrobe
}

interface Actions {
  set: (p: Partial<UI>) => void;
  go: (s: Screen) => void;
  toast: (text: string, kind?: Toast['kind'], accent?: string) => void;
  say: (t: BarkTrigger) => void;
  patch: (f: (s: Save) => Save) => void;
  // story
  newGame: () => void;
  continueGame: () => void;
  startEpisode: (id: string, sceneId?: string) => void;
  next: () => void;
  choose: (optionId: string) => void;
  choosePU: (key: string) => void;
  roll: () => void;
  pickSplit: (g: Guy) => void;
  closeTutorial: () => void;
  skip: () => void;
  closeCard: () => void;
  closeMemCard: () => void;
  // runs
  openRun: (id: string) => void;
  newRun: (name: string) => void;
  deleteRun: (id: string) => void;
  pickAvatar: (id: string, name: string) => void;
  changeAvatar: (id: string, name: string) => boolean;
  // date
  wear: (slot: Slot, itemId: string | null) => void;
  confirmLook: () => void;
  setLive: (url: string) => void;
  finishReveal: () => void;
  // pulls
  storyPull: () => void;
  wardrobePull: (n: 1 | 10) => boolean;
  stylingPull: () => boolean;
  rerollPull: () => boolean;
  openChest: () => void;
  closePull: () => void;
  // economy
  spendGems: (n: number) => boolean;
  convertCoins: (gems: number) => boolean;
  placeStudio: (slotIdx: number, optId: string) => boolean;
}

type State = UI & Actions & { save: Save };

function load(id = currentRunId()): Save {
  const s = id ? (loadRunSave(id) as Save | null) : null;
  if (s?.v === 2) return { ...newSave(), ...s, settings: { ...newSave().settings, ...s.settings } };
  return newSave();
}

let rng = Math.random;
export const setRng = (f: () => number) => { rng = f; };
let toastId = 1;
let pendingMem: string[] = [];

const bedOf = (ep: string): Bed => { const g = guyOfEpisode(ep); return g ? (g.toLowerCase() as Bed) : 'main'; };

/** Before the split, pulled outfits carry no memory yet: it unlocks when she first enters his timeline. */
const preSplit = (s: Save) => !s.episodes.OP00?.done;

function grant(s: Save, it: Item): Save {
  const locked = preSplit(s) && !!it.memory;
  const cur = s.owned[it.id];
  const c = config.charges;
  let charges: number | null;
  if (it.rarity === 'basic') charges = null;
  else if (!cur) charges = it.rarity === 'common' ? c.common : c.rare;
  else charges = (cur.charges ?? 0) + (it.rarity === 'common' ? c.dupCommon : c.dupRare);
  return {
    ...s,
    owned: { ...s.owned, [it.id]: { charges, seen: cur ? cur.seen : false } },
    memories: it.memory && !locked && !s.memories.includes(it.id) ? [...s.memories, it.id] : s.memories,
    lockedMem: locked && !s.lockedMem.includes(it.id) ? [...s.lockedMem, it.id] : s.lockedMem,
  };
}

function emptyRun(ep: string): Run {
  return { ep, queue: [], img: null, line: null, choice: null, loc: null, date: null, lastDate: null, fx: null, block: null, pull: null, memory: null, tutorial: null, place: null, timelineCard: null, skipping: false };
}

/** Is there another date choice point still ahead in the episode? */
const moreDateChoices = (q: Node[]) => q.some((n) => n.t === 'choice' && n.date);

function buildPUs(s: Save, node: Extract<Node, { t: 'choice' }>, run: Run): PUOption[] {
  if (!node.date || !run.date) return [];
  const cands: PUOption[] = [];
  for (const id of Object.values(run.date.worn)) {
    const it = id ? itemById.get(id) : undefined;
    if (!it) continue;
    for (const p of it.pu) {
      const key = `${it.id}:${p.cat}`;
      if (run.date.puUsed.includes(key)) continue;
      cands.push({ key, cat: p.cat, stars: p.stars, itemId: it.id });
    }
  }
  const last = !moreDateChoices(run.queue);
  const allowed = cands.filter((c) => last || !node.pu || node.pu.includes(c.cat));
  allowed.sort((a, b) => b.stars - a.stars);
  return allowed.slice(0, 2).map((p) => ({ ...p, ...fallbackLine(guyOfEpisode(run.ep)!, p.cat, p.stars), loading: s.settings.live }));
}

function fallbackLine(g: Guy, cat: PUCat, stars: number) {
  const l = powerups.lines[g][cat][Math.max(0, Math.min(2, stars - 1))];
  return { text: l.choice, reply: l.reply, thought: l.thought };
}

function sceneText(run: Run) {
  // the last few lines on screen, for the live line generator
  return [run.loc, ...(run.line && 'text' in run.line ? [run.line.text] : [])].filter(Boolean).join(' | ');
}

export const useGame = create<State>((set, get) => {
  const patch = (f: (s: Save) => Save) => set((st) => ({ save: f(st.save) }));
  const patchRun = (f: (r: Run) => Run) => patch((s) => (s.run ? { ...s, run: f(s.run) } : s));
  const toast = (text: string, kind: Toast['kind'] = 'info', accent?: string) => {
    const id = toastId++;
    set((st) => ({ toasts: [...st.toasts.slice(-3), { id, text, kind, accent }] }));
    setTimeout(() => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })), 2600);
  };

  /** The picture a branch opens with (before anyone speaks), if it has its own. */
  const leadImg = (nodes: Node[]): string | null => {
    for (const n of nodes) { if (n.t === 'img' || (n.t === 'place' && n.code)) return n.code; if (n.t === 'say' || n.t === 'nar' || n.t === 'choice' || n.t === 'date') return null; }
    return null;
  };
  /** Every branch shows the same picture unless it sets its own: a branch with none gets the default branch's. */
  const branchImg = (chosen: Node[], fallback: Node[] | undefined) => (leadImg(chosen) ? null : fallback ? leadImg(fallback) : null);

  const addChem = (g: Guy, n: number, silent = false) => {
    if (!n) return;
    const before = get().save.chem[g];
    patch((s) => ({ ...s, chem: { ...s.chem, [g]: Math.max(0, s.chem[g] + n) } }));
    if (!silent) { toast(`${GUY_INFO[g].short} ♥ ${n > 0 ? '+' : '−'}${Math.abs(n)}`, 'chem', GUY_INFO[g].accent); if (n > 0) audio.sfx('chem'); }
    const after = before + n;
    if (Math.floor(after / 50) > Math.floor(before / 50) && after >= 50) setTimeout(() => get().say('chemMilestone'), 900);
  };

  const addStab = (n: number, setTo?: number) => {
    const from = get().save.stab;
    patch((s) => ({ ...s, stab: Math.max(0, Math.min(100, setTo ?? Math.round((s.stab + n) * 10) / 10)) }));
    const s = get().save;
    // every rise or drop pops the meter up; the split (a set, not a step) gets the big version
    if (s.stab !== from) {
      set({ stabPop: { from, to: s.stab, key: Date.now(), big: setTo !== undefined } });
      audio.sfx(s.stab < from ? 'glitch' : 'chem');
    }
    if (s.stab <= 0 && s.run) set({ crash: true });
  };

  const finishEpisode = () => {
    const s = get().save;
    const run = s.run; if (!run) return;
    const ep = run.ep;
    patch((x) => ({ ...x, run: null, episodes: { ...x.episodes, [ep]: { ...(x.episodes[ep] ?? { plays: 0 }), done: true } } }));
    const g = guyOfEpisode(ep);
    if (g && !get().save.hubIntroDone) { get().startEpisode('HUB00'); return; }
    if (ep === 'HUB00') patch((x) => ({ ...x, hubIntroDone: true, stabVisible: true }));
    const done = GUYS.every((gg) => get().save.episodes[firstEpisodeOf[gg]]?.done);
    if (done && get().save.hubIntroDone && !get().save.seen.endcard) {
      patch((x) => ({ ...x, seen: { ...x.seen, endcard: true } }));
      set({ screen: 'end' });
    } else set({ screen: 'hub' });
    audio.play('main');
    setTimeout(() => get().say(ep === 'HUB00' ? 'enterHub' : 'enterHub'), 600);
  };

  const fetchLines = (view: ChoiceView) => {
    const s = get().save; const run = s.run;
    const g = run ? guyOfEpisode(run.ep) : null;
    if (!run || !g) return;
    for (const p of view.pus.filter((x) => x.loading)) {
      const done = (upd: Partial<PUOption>) => patchRun((r) => (r.choice && r.choice.node.id === view.node.id
        ? { ...r, choice: { ...r.choice, pus: r.choice.pus.map((q) => (q.key === p.key ? { ...q, ...upd, loading: false } : q)) } } : r));
      if (!s.settings.live || !s.settings.proxyUrl) { done({}); continue; }
      liveLine({
        proxy: s.settings.proxyUrl, guy: g, cat: p.cat, stars: p.stars, scene: sceneText(run),
        optionA: view.node.options[0]?.text ?? '', optionB: view.node.options[1]?.text ?? '',
        examples: [powerups.categories[p.cat].examples[p.stars - 1] ?? '', p.text ?? ''], timeoutMs: config.live.lineTimeoutMs,
      }).then((l) => done({ text: l.choice || p.text, reply: l.reply || p.reply, thought: l.thought || p.thought })).catch(() => done({}));
    }
  };

  /** The live render of a date scene with the look the player made, when there is one to make. */
  const liveSwapFor = (code: string, run = get().save.run): Promise<string> | null => {
    const s = get().save;
    const dr = run?.date;
    if (!avatarsOn || !dr?.liveUrl || !dr.score || dr.score.result === 'FAIL' || !s.settings.live || !s.settings.proxyUrl) return null;
    if (!LIVE_SHOTS[dr.id]?.includes(code)) return null;
    const items = Object.values(dr.worn).filter(Boolean).map((id) => itemById.get(id!)!).filter(Boolean);
    return sceneShot(s.settings.proxyUrl, code, dr.liveUrl, items, config.live.revealTimeoutMs * 2);
  };

  const advance = () => {
    for (let guard = 0; guard < 400; guard++) {
      const s = get().save; const run = s.run;
      if (!run || run.block || run.line || run.choice) return;
      const [node, ...rest] = run.queue;
      if (!node) { finishEpisode(); return; }
      patchRun((r) => ({ ...r, queue: rest }));
      const skipping = run.skipping;
      // anything that waits for the player ends a skip
      const stop = () => { if (get().save.run?.skipping) patchRun((r) => ({ ...r, skipping: false })); };
      switch (node.t) {
        case 'scene':
          patchRun((r) => ({ ...r, loc: node.loc }));
          // the CGI copy: after the intro flashback, she chooses who she is
          if (avatarsOn && !s.avatar && node.id === 'OP00.2') { stop(); patchRun((r) => ({ ...r, block: 'avatar', line: null })); return; }
          break;
        case 'img': {
          patchRun((r) => ({ ...r, img: node.code }));
          const swap = liveSwapFor(node.code);
          // the pre-built shot (her in the default look) shows at once; her own look fades in when it's ready
          if (swap) swap.then((url) => { if (get().save.run?.img === node.code) patchRun((r) => ({ ...r, img: url })); }).catch(() => {});
          break;
        }
        // old "cinematic comes later" cards: only their picture shows now, never the note
        case 'placeholder': patchRun((r) => ({ ...r, img: node.code })); break;
        case 'nar': case 'say': {
          if (node.cond) {
            const first = GUYS.every((g) => !s.episodes[firstEpisodeOf[g]]?.done);
            if ((node.cond === 'first') !== first) break;
          }
          if (skipping) break;
          patchRun((r) => ({ ...r, line: node }));
          return;
        }
        case 'puReply': if (skipping) break; patchRun((r) => ({ ...r, line: node })); return;
        case 'place':
          if (skipping) { if (node.code) patchRun((r) => ({ ...r, img: node.code })); break; }
          patchRun((r) => ({ ...r, block: 'place', place: { code: node.code, name: node.name }, img: node.code ?? r.img }));
          audio.sfx('whoosh');
          return;
        case 'timeline': {
          const g = node.guy;
          const unlock = g === 'MAIN' ? [] : s.lockedMem.filter((id) => itemById.get(id)?.guy === g);
          if (unlock.length) patch((x) => ({ ...x, lockedMem: x.lockedMem.filter((id) => !unlock.includes(id)), memories: [...new Set([...x.memories, ...unlock])] }));
          if (skipping && !unlock.length) break;
          stop();
          pendingMem = unlock;
          patchRun((r) => ({ ...r, block: 'timeline', timelineCard: g }));
          audio.sfx('glitch');
          return;
        }
        case 'fx': {
          if (skipping) break;
          patchRun((r) => ({ ...r, fx: { name: node.fx, key: Date.now() } }));
          const snd = ({ GLITCH: 'glitch', FLICKER: 'glitch', FLASH: 'flash', CRACK3: 'crack', HUM: 'hum', SHAKE: 'whoosh', FADE: 'whoosh' } as const)[node.fx as 'GLITCH'];
          if (snd) audio.sfx(snd);
          break;
        }
        case 'chem': addChem(node.guy, node.n); break;
        case 'stab':
          if (node.op === 'show') patch((x) => ({ ...x, stabVisible: true }));
          else if (node.op === 'set') addStab(0, node.n);
          else addStab(node.n ?? 0);
          break;
        case 'choice': {
          const r = get().save.run!;
          const pus = buildPUs(get().save, node, r);
          const view: ChoiceView = { node, pus, canRoll: node.roll && pus.length < 2 };
          stop();
          patchRun((x) => ({ ...x, choice: view }));
          fetchLines(view);
          return;
        }
        case 'pull':
          stop();
          patchRun((r) => ({ ...r, block: 'pull', pull: { kind: node.kind, fixed: node.fixed } }));
          get().storyPull();
          return;
        case 'date': {
          const d = story.dates[node.id];
          stop();
          const prevWorn = get().save.run?.date?.id === node.id ? get().save.run!.date!.worn : {};
          patchRun((r) => ({
            ...r, block: 'styling', lastDate: { date: node, result: null },
            date: { id: d.id, worn: prevWorn, freePullDone: r.date?.freePullDone ?? false, rerollUsed: r.date?.rerollUsed ?? false, puUsed: [] },
          }));
          set({ screen: 'story' });
          return;
        }
        case 'result': {
          const r = get().save.run!;
          const res = r.date?.score?.result ?? 'ANY';
          const branch = node.branches[res as ResultKey] ?? node.branches.ANY ?? [];
          const first = (['HIGH', 'PASS', 'FAIL', 'ANY'] as const).map((k) => node.branches[k]).find(Boolean);
          const own = branch === first ? null : branchImg(branch, first);
          patchRun((x) => ({ ...x, lastDate: x.lastDate ? { ...x.lastDate, result: node } : null, img: own ?? (x.date?.liveUrl ? x.date.liveUrl : x.img), queue: [...branch, ...x.queue] }));
          // the picture carried over from the default branch is a date scene too: dress it when it can be
          if (own) { const sw = liveSwapFor(own); if (sw) sw.then((url) => { if (get().save.run?.img === own) patchRun((r) => ({ ...r, img: url })); }).catch(() => {}); }
          break;
        }
        case 'replayDate': {
          const r = get().save.run!;
          if (r.lastDate) patchRun((x) => ({ ...x, queue: [x.lastDate!.date, ...(x.lastDate!.result ? [x.lastDate!.result] : []), ...x.queue] }));
          break;
        }
        case 'memory': patchRun((r) => ({ ...r, queue: [...node.nodes, ...r.queue] })); break;
        case 'system':
          if (node.op === 'grantBasics') {
            patch((x) => { let y = x; for (const it of items.filter((i) => i.rarity === 'basic')) y = grant(y, it); return { ...y, basicsGranted: true }; });
            toast('New outfits in your wardrobe', 'reward');
          } else if (node.op === 'unlockMemory' && node.id) {
            patch((x) => ({ ...x, memories: x.memories.includes(node.id!) ? x.memories : [...x.memories, node.id!] }));
          } else if (node.op === 'split') {
            stop();
            audio.shatter();
            patch((x) => ({ ...x, stab: config.stability.afterSplit }));
            patchRun((r) => ({ ...r, block: 'split' }));
            return;
          } else if (node.op === 'hubTutorial') {
            stop();
            patch((x) => ({ ...x, stabVisible: true }));
            patchRun((r) => ({ ...r, block: 'tutorial', tutorial: node.steps ?? [] }));
            return;
          }
          break;
        case 'exitEpisode': case 'end': finishEpisode(); return;
      }
    }
  };

  const startEpisode = (id: string, sceneId?: string) => {
    const ep = story.episodes[id];
    let nodes = ep.nodes;
    if (sceneId) { const k = nodes.findIndex((n) => n.t === 'scene' && n.id === sceneId); if (k > 0) nodes = nodes.slice(k); }
    patch((s) => ({ ...s, run: { ...emptyRun(id), queue: nodes }, episodes: { ...s.episodes, [id]: { ...(s.episodes[id] ?? { done: false }), plays: (s.episodes[id]?.plays ?? 0) + 1 } } }));
    set({ screen: 'story', crash: false });
    audio.play(bedOf(id));
    advance();
  };

  const resumeAfterPull = () => {
    if (get().save.run?.block !== 'pull') return;
    patchRun((r) => ({ ...r, block: null, pull: null, date: r.date ? { ...r.date, freePullDone: true } : r.date }));
    advance();
  };

  const storyPullCtx = (): PullContext => {
    const run = get().save.run;
    const g = run ? guyOfEpisode(run.ep) : null;
    const nextDate = run?.queue.find((n) => n.t === 'date') as Extract<Node, { t: 'date' }> | undefined;
    const d = nextDate ? story.dates[nextDate.id] : run?.date ? story.dates[run.date.id] : null;
    return { guy: g, for: d ? (d.who === 'HER' ? 'her' : 'him') : null, date: RULES.vibeDraws && d ? d.id : null };
  };

  const doPull = (ctx: PullContext, n: 1 | 10): Item[] => {
    const s = get().save;
    const st = { pity: s.pity, totalPulls: s.totalPulls, hadLegendary: s.hadLegendary };
    const opt = { forceRarity: s.settings.forceRarity, legendaryOnN: s.settings.legendaryOnN };
    const out = n === 1 ? draw(rng, ctx, st, opt, RULES.cardsPerDraw) : pullTen(rng, ctx, st, opt, RULES.cardsPerDraw);
    patch((x) => { let y: Save = { ...x, ...out.state, settings: { ...x.settings, forceRarity: null } }; for (const it of out.items) y = grant(y, it); return y; });
    return out.items;
  };

  return {
    screen: 'title', timelineGuy: null, storeOpen: false, devOpen: false, pullShow: null, memoryView: null, toasts: [], bubble: null, crash: false, confirm: null, purchase: null, memCard: null, stabPop: null, avatarEdit: false,
    save: load(),
    set: (p) => set(p),
    go: (screen) => {
      set({ screen });
      if (screen === 'hub' || screen === 'title' || screen === 'wardrobe' || screen === 'memories' || screen === 'design') audio.play('main');
      if (screen === 'hub') setTimeout(() => get().say('enterHub'), 400);
      if (screen === 'wardrobe') setTimeout(() => get().say('wardrobe'), 300);
      if (screen === 'memories') setTimeout(() => get().say('memoryBoard'), 300);
    },
    toast,
    say: (t) => { const s = get().save; const text = bark(t, s); if (text) set({ bubble: { text, key: Date.now() } }); },
    patch,

    newGame: () => { const keep = get().save.settings; set({ save: { ...newSave(), settings: { ...keep, forceRarity: null, forceResult: null } } }); startEpisode('OP00'); },
    continueGame: () => {
      const s = get().save;
      if (s.run) { set({ screen: 'story' }); audio.play(bedOf(s.run.ep)); advance(); }
      else if (!s.episodes.OP00) startEpisode('OP00');
      else get().go('hub');
    },
    startEpisode,
    next: () => {
      const run = get().save.run;
      if (!run || run.block || run.choice) return;
      audio.sfx('tap');
      patchRun((r) => ({ ...r, line: null }));
      advance();
    },
    choose: (optionId) => {
      const run = get().save.run; if (!run?.choice) return;
      const node = run.choice.node;
      const opt = node.options.find((o) => o.id === optionId); if (!opt) return;
      for (const e of opt.effects) {
        if (e.t === 'chem') addChem(e.guy, e.n);
        else patch((s) => ({ ...s, flags: { ...s.flags, [e.key]: (s.flags[e.key] ?? 0) + e.n } }));
      }
      const replies = node.replies?.[optionId] ?? [];
      const img = optionId === node.options[0]?.id ? null : branchImg(replies, node.replies?.[node.options[0]?.id]);
      patchRun((r) => ({ ...r, choice: null, img: img ?? r.img, queue: [...replies, ...r.queue] }));
      audio.sfx('tap');
      advance();
    },
    choosePU: (key) => {
      const run = get().save.run; if (!run?.choice || !run.date) return;
      const p = run.choice.pus.find((x) => x.key === key); if (!p) return;
      const g = guyOfEpisode(run.ep)!;
      addChem(g, (config.powerUpChem as Record<string, number>)[String(p.stars)] ?? 4);
      const nodes: Node[] = [
        { t: 'say', who: 'ALICIA', tone: powerups.categories[p.cat].label, text: p.text ?? '' },
        { t: 'say', who: g, tone: '', text: p.reply ?? '' },
        ...(p.thought ? [{ t: 'nar', text: p.thought } as Node] : []),
      ];
      patchRun((r) => ({ ...r, choice: null, date: r.date ? { ...r.date, puUsed: [...r.date.puUsed, key] } : r.date, queue: [...nodes, ...r.queue] }));
      audio.sfx('rare');
      advance();
    },
    roll: () => {
      const s = get().save; const run = s.run; if (!run?.choice || !run.date) return;
      if (!get().spendGems(config.prices.roll)) return;
      const ctx = storyPullCtx();
      const d = story.dates[run.date.id];
      ctx.for = d.who === 'HER' ? 'her' : 'him';
      const drawn = doPull(ctx, 1);
      // with two cards a draw, the power-up comes from the stronger card
      const puStars = (i: Item) => Math.max(0, ...i.pu.map((p) => p.stars));
      const it = [...drawn].sort((a, b) => puStars(b) - puStars(a))[0];
      const node = run.choice.node;
      const allowed = node.pu ?? (['TENDER', 'EASE', 'ALLURE'] as PUCat[]);
      const best = [...it.pu].sort((a, b) => b.stars - a.stars)[0];
      const cat = best?.cat ?? allowed[Math.floor(rng() * allowed.length)];
      const stars = best?.stars ?? 1;
      const g = guyOfEpisode(run.ep)!;
      const opt: PUOption = { key: `roll:${it.id}:${cat}:${Date.now()}`, cat, stars, itemId: it.id, rolled: true, ...fallbackLine(g, cat, stars), loading: s.settings.live };
      const view: ChoiceView = { ...run.choice, pus: [...run.choice.pus, opt].slice(-2), canRoll: false };
      patchRun((r) => ({ ...r, choice: view }));
      set({ pullShow: { items: drawn, source: 'roll', ctx, canReroll: false, free: false } });
      fetchLines(view);
    },
    pickSplit: (g) => {
      patch((s) => ({ ...s, firstGuy: s.firstGuy ?? g, run: null, episodes: { ...s.episodes, OP00: { ...(s.episodes.OP00 ?? { plays: 1 }), done: true } } }));
      startEpisode(firstEpisodeOf[g]);
    },
    closeTutorial: () => { patchRun((r) => ({ ...r, block: null, tutorial: null })); advance(); },
    skip: () => {
      const run = get().save.run;
      if (!run || run.block || run.choice) return;
      audio.sfx('whoosh');
      patchRun((r) => ({ ...r, line: null, skipping: true }));
      advance();
      if (get().save.run?.skipping) patchRun((r) => ({ ...r, skipping: false }));
    },
    closeCard: () => {
      const run = get().save.run; if (!run || (run.block !== 'place' && run.block !== 'timeline')) return;
      if (run.block === 'timeline' && pendingMem.length) {
        // the outfit she got before the split now carries its memory
        set({ memCard: { ids: pendingMem, resume: 'run' } });
        pendingMem = [];
        patchRun((r) => ({ ...r, block: 'memcard', timelineCard: null }));
        return;
      }
      patchRun((r) => ({ ...r, block: null, place: null, timelineCard: null }));
      advance();
    },
    openRun: (id) => {
      setCurrentRun(id);
      set({ save: load(id), pullShow: null, crash: false });
      get().continueGame();
    },
    newRun: (name) => {
      const keep = get().save.settings;
      const r = createRun(name);
      setCurrentRun(r.id);
      set({ save: { ...newSave(), settings: { ...keep, forceRarity: null, forceResult: null } } });
      startEpisode('OP00');
    },
    deleteRun: (id) => {
      dropRun(id);
      if (!currentRunId()) set({ save: newSave() });
    },
    pickAvatar: (id, name) => {
      patch((s) => ({ ...s, avatar: id, name: name.trim() || 'Alicia' }));
      if (get().save.run?.block === 'avatar') { patchRun((r) => ({ ...r, block: null })); advance(); }
    },
    changeAvatar: (id, name) => {
      const s = get().save;
      // a new look costs gems; a new name is free
      if (id !== s.avatar && !get().spendGems(AVATAR_PRICE)) return false;
      patch((x) => ({ ...x, avatar: id, name: name.trim() || 'Alicia' }));
      set({ avatarEdit: false });
      toast(id !== s.avatar ? 'New look saved' : 'Saved', 'reward');
      return true;
    },
    closeMemCard: () => {
      const mc = get().memCard; if (!mc) return;
      set({ memCard: null });
      if (mc.resume === 'pull') resumeAfterPull();
      if (mc.resume === 'run') { patchRun((r) => ({ ...r, block: null })); advance(); }
    },

    wear: (slot, itemId) => patchRun((r) => (r.date ? { ...r, date: { ...r.date, worn: { ...r.date.worn, [slot]: itemId ?? undefined } } } : r)),
    confirmLook: () => {
      const run = get().save.run; if (!run?.date) return;
      const d = story.dates[run.date.id];
      const score = scoreDate(d, run.date.worn);
      const forced = get().save.settings.forceResult;
      if (forced && d.guy) score.result = forced;
      patchRun((r) => ({ ...r, block: 'reveal', date: r.date ? { ...r.date, score, liveUrl: undefined } : r.date }));
      audio.sfx('whoosh');
    },
    setLive: (url) => patchRun((r) => (r.date ? { ...r, date: { ...r.date, liveUrl: url } } : r)),
    finishReveal: () => {
      const run = get().save.run; if (!run?.date?.score) return;
      const d = story.dates[run.date.id];
      const sc = run.date.score;
      // spend charges
      patch((s) => {
        const owned = { ...s.owned };
        for (const id of Object.values(run.date!.worn)) if (id && owned[id]?.charges != null) owned[id] = { ...owned[id], charges: Math.max(0, owned[id].charges! - 1) };
        return { ...s, owned };
      });
      if (d.guy && sc.result !== 'ANY') {
        const r = config.results[sc.result];
        if (sc.result !== 'FAIL') addChem(d.guy, sc.total);
        patch((s) => ({ ...s, wallet: { gems: s.wallet.gems + r.gems, coins: s.wallet.coins + r.coins } }));
        if (r.coins) setTimeout(() => { toast(`+${r.coins} coins${r.gems ? ` · +${r.gems} gems` : ''}`, 'reward', '#e8c27a'); audio.sfx('coin'); }, 500);
        if (r.stab) addStab(r.stab);
        const ep = run.ep;
        patch((s) => {
          const prev = s.episodes[ep];
          const rank = { FAIL: 0, PASS: 1, HIGH: 2 } as const;
          const best = !prev?.best || rank[sc.result as ResultKey] > rank[prev.best] ? (sc.result as ResultKey) : prev.best;
          return { ...s, episodes: { ...s.episodes, [ep]: { ...(prev ?? { plays: 1, done: false }), best, score: Math.max(prev?.score ?? 0, sc.total) } } };
        });
        if (sc.result === 'FAIL') audio.sfx('fail');
      }
      // the date scenes with the player's look: made now, behind the "Getting your date ready" screen,
      // so they are all there when the story reaches them (or the pre-built ones show, if they fail)
      const jobs = (LIVE_SHOTS[d.id] ?? []).map((code) => liveSwapFor(code)).filter(Boolean) as Promise<string>[];
      if (!jobs.length) { patchRun((r) => ({ ...r, block: null })); advance(); return; }
      patchRun((r) => ({ ...r, block: 'dateprep' }));
      const wait = new Promise((ok) => setTimeout(ok, config.live.revealTimeoutMs * 2 + 2000));
      void Promise.race([Promise.allSettled(jobs), wait]).then(() => {
        if (get().save.run?.block !== 'dateprep') return;
        patchRun((r) => ({ ...r, block: null }));
        advance();
      });
    },

    storyPull: () => {
      const run = get().save.run; if (!run?.pull) return;
      const { kind, fixed } = run.pull;
      if (kind === 'GIFT' && fixed) {
        const it = itemById.get(fixed)!;
        patch((s) => grant(s, it));
        set({ pullShow: { items: [it], source: 'gift', ctx: {}, canReroll: false, free: true } });
        return;
      }
      const ctx = storyPullCtx();
      set({ pullShow: { items: [], source: 'story', ctx, canReroll: true, free: true } });
    },
    wardrobePull: (n) => {
      const cost = n === 1 ? config.prices.chest : config.prices.tenPull;
      if (!get().spendGems(cost)) return false;
      const ctx: PullContext = {};
      const its = doPull(ctx, n);
      set({ pullShow: { items: its, source: 'wardrobe', ctx, canReroll: false, free: false } });
      return true;
    },
    stylingPull: () => {
      const run = get().save.run; if (!run?.date) return false;
      if (!get().spendGems(config.prices.chest)) return false;
      const d = story.dates[run.date.id];
      const ctx: PullContext = { guy: d.guy ?? guyOfEpisode(run.ep), for: d.who === 'HER' ? 'her' : 'him' };
      const its = doPull(ctx, 1);
      set({ pullShow: { items: its, source: 'styling', ctx, canReroll: false, free: false } });
      return true;
    },
    rerollPull: () => {
      const ps = get().pullShow; if (!ps) return false;
      if (!get().spendGems(config.prices.reroll)) return false;
      const its = doPull(ps.ctx, 1);
      patchRun((r) => (r.date ? { ...r, date: { ...r.date, rerollUsed: true } } : r));
      set({ pullShow: { ...ps, items: its, canReroll: false, free: false } });
      return true;
    },
    closePull: () => {
      const ps = get().pullShow;
      set({ pullShow: null });
      if (!ps) return;
      const story = ps.source === 'story' || ps.source === 'gift';
      // after the outfit, a separate card for each memory it unlocked (none before the split)
      const mem = ps.items.filter((i) => i.memory && get().save.memories.includes(i.id) && !get().save.seen[`memcard:${i.id}`]).map((i) => i.id);
      if (mem.length) {
        patch((x) => ({ ...x, seen: { ...x.seen, ...Object.fromEntries(mem.map((id) => [`memcard:${id}`, true])) } }));
        set({ memCard: { ids: mem, resume: story ? 'pull' : null } });
        return;
      }
      if (story) resumeAfterPull();
    },
    openChest: () => {
      const ps = get().pullShow; if (!ps || ps.items.length) return;
      const its = doPull(ps.ctx, 1);
      set({ pullShow: { ...ps, items: its } });
    },

    spendGems: (n) => {
      if (get().save.wallet.gems < n) { set({ storeOpen: true }); toast('Not enough gems', 'info', '#ff8f8f'); return false; }
      patch((s) => ({ ...s, wallet: { ...s.wallet, gems: s.wallet.gems - n } }));
      return true;
    },
    convertCoins: (gems) => {
      const cost = gems * config.coinsPerGem;
      if (get().save.wallet.coins < cost) { toast('Not enough coins', 'info', '#ff8f8f'); return false; }
      patch((s) => ({ ...s, wallet: { coins: s.wallet.coins - cost, gems: s.wallet.gems + gems } }));
      audio.sfx('coin');
      return true;
    },
    placeStudio: (i, optId) => {
      const s = get().save;
      const slot = studio.slots[i];
      const opt = slot.options.find((o) => o.id === optId)!;
      const design = s.studio.design;
      if (i > 0 && design.slice(0, i).includes('0')) { toast(`Choose ${studio.slots[i - 1].label.toLowerCase()} first`); return false; }
      const key = `${slot.id}.${optId}`;
      const owned = s.studio.owned.includes(key);
      const free = owned || !s.studio.freeUsed;
      if (!free) {
        if (opt.price.gems) { if (!get().spendGems(opt.price.gems)) return false; }
        else if (opt.price.coins) {
          if (s.wallet.coins < opt.price.coins) { toast('Not enough coins', 'info', '#ff8f8f'); set({ storeOpen: true }); return false; }
          patch((x) => ({ ...x, wallet: { ...x.wallet, coins: x.wallet.coins - opt.price.coins! } }));
        }
      }
      // changing an earlier slot clears later ones (each image is an edit of the one before)
      const next = design.slice(0, i) + optId + '0'.repeat(design.length - i - 1);
      patch((x) => ({ ...x, studio: { design: next, freeUsed: true, owned: owned ? x.studio.owned : [...x.studio.owned, key] } }));
      return true;
    },
  } as State;
});

// Persist the save (throttled).
let saveTimer: number | undefined;
setAvatar(useGame.getState().save.avatar, useGame.getState().save.name);
useGame.subscribe((st, prev) => {
  if (st.save === prev.save) return;
  if (st.save.avatar !== prev.save.avatar || st.save.name !== prev.save.name) setAvatar(st.save.avatar, st.save.name);
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const id = currentRunId();
    if (!id) return; // nothing is saved until a run is picked or started
    localStorage.setItem(saveKey(id), JSON.stringify(st.save));
    updateRun(id, { updated: Date.now(), avatar: st.save.avatar, hero: st.save.name, where: whereOf(st.save) });
  }, 250);
});

/** Where a run is up to, for its card on the runs screen. */
function whereOf(s: Save): string {
  if (s.run) return story.episodes[s.run.ep]?.title ?? s.run.ep;
  if (s.hubIntroDone) return 'In the studio';
  return s.episodes.OP00 ? 'Opening' : 'Just started';
}

/** Dev menu reset: deletes the current run (other runs stay) and goes back to the runs screen. */
export const resetSave = () => {
  const id = currentRunId();
  if (id) dropRun(id);
  useGame.setState({ save: newSave(), screen: 'runs', pullShow: null, devOpen: false, storeOpen: false });
};
export type { Rarity };
