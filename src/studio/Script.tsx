// The studio's script editor: the whole script in the order it plays. Each image sits beside the lines shown
// over it; choices and date results show one branch at a time; lines and images can be added, removed and
// moved. Memory scenes carry their type as colour-coded pills. The edited script is saved whole to the worker
// (POST /studio/script) and the game plays it from there; bake to write it into the repo.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import storyV2 from '../../content/story.json';
import storyV3 from '../../content/cgi/story.json';
import memoriesJson from '../../content/memories.json';
import itemsV2 from '../../content/items.json';
import itemsV3 from '../../content/cgi/items.json';
import avatarCodes from '../../content/cgi/avatar-codes.json';
import { applyLines, collectLines } from '../content/lines';
import { Editor } from './ImageEditor';
import { api, imageFor, type Data, type Img, type Overrides, type ScriptDoc, type Variant } from './shared';

type N = Record<string, any>;
interface ItemLite { id: string; name: string; guy: string | null; rarity: string; class: string | null; memory: string | null }

const AVATARS = ['alicia', 'nia', 'rose'];
const perAvatar = new Set(avatarCodes as string[]);
export const GUY_COLOR: Record<string, string> = { DANIEL: '#e0a868', THEO: '#ff8a7a', KAI: '#7f9cff' };
export const CLASS_COLOR: Record<string, string> = { SWEET: '#ff9ec7', DEVOTED: '#f2c46d', ACHE: '#7fb2ff', SPICE: '#ff6b6b' };
const CLASS_HINT: Record<string, string> = { SWEET: 'Sweet: light, warm, cute', DEVOTED: 'Devoted: loyal, steady, big gestures', ACHE: 'Ache: longing, bittersweet, almost', SPICE: 'Spice: charged, daring, flirty' };

function builtDoc(variant: Variant): ScriptDoc {
  const story = structuredClone(variant === 'cgi' ? storyV3 : storyV2) as N;
  return { story: { episodes: story.episodes, dates: story.dates }, memories: structuredClone(memoriesJson) as N };
}
/** FNV-1a over the script, to tell whether the repo's script has moved on since the live edits began. */
export function scriptHash(doc: ScriptDoc) {
  const s = JSON.stringify([doc.story.episodes, doc.story.dates, doc.memories]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}
const builtHash = { cgi: '', photo: '' } as Record<Variant, string>;
const hashOfBuilt = (v: Variant) => (builtHash[v] ||= scriptHash(builtDoc(v)));

/** Where editing starts: the live script, or the built one with any older single-line edits folded in. */
function startDoc(variant: Variant, ov: Overrides): ScriptDoc {
  if (ov.script) return structuredClone({ story: ov.script.story, memories: ov.script.memories });
  const doc = builtDoc(variant);
  applyLines(collectLines(doc.story as never, doc.memories as never), ov.lines);
  return doc;
}

// ---------------------------------------------------------------- shared state for the flow
interface Ctx {
  touch: () => void;
  look: (code: string) => { name: string; url: string | null; avatar: boolean };
  openImage: (name: string, desc: string) => void;
  newCode: (prefix: string) => string;
  speakers: string[];
  play: 'all' | 'first' | 'later';
  focus: N | null;
  setFocus: (n: N | null) => void;
  q: string;
}
const C = createContext<Ctx>(null as never);
/** A stable React key per script object, so inserting or moving rows never hands one row's state to another. */
const ids = new WeakMap<object, number>();
let nextId = 1;
const kid = (o: object) => { let k = ids.get(o); if (!k) { k = nextId++; ids.set(o, k); } return k; };
const hit = (q: string, ...t: (string | undefined)[]) => !!q && t.some((x) => x?.toLowerCase().includes(q));

function T({ obj, k, className = '', placeholder, single }: { obj: N; k: string; className?: string; placeholder?: string; single?: boolean }) {
  const ctx = useContext(C);
  const [v, setV] = useState<string>(obj[k] ?? '');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setV(obj[k] ?? ''), [obj, obj[k]]);
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }, [v]);
  useEffect(() => { if (ctx.focus === obj && ref.current) { ref.current.focus(); ctx.setFocus(null); } }, [ctx.focus, obj]);
  return (
    <textarea ref={ref} rows={1} className={`sf-t ${className} ${hit(ctx.q, v) ? 'hit' : ''}`} value={v} placeholder={placeholder} spellCheck
      onChange={(e) => setV(single ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
      onBlur={() => { if (v !== (obj[k] ?? '')) { obj[k] = v; ctx.touch(); } }} />
  );
}

function Who({ node, options }: { node: N; options?: string[] }) {
  const ctx = useContext(C);
  const [v, setV] = useState(node.who ?? '');
  useEffect(() => setV(node.who ?? ''), [node.who]);
  const commit = (x: string) => { const w = x.trim().toUpperCase() || 'ALICIA'; setV(w); if (w !== node.who) { node.who = w; ctx.touch(); } };
  if (options) return <select className="sf-who" value={v} onChange={(e) => commit(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>;
  return <input className="sf-who" list="sf-speakers" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => commit(v)} />;
}

/** ↑ ↓ ✕ for an item of an array. */
function Moves({ arr, i, label, onBefore }: { arr: N[]; i: number; label: string; onBefore?: () => void }) {
  const ctx = useContext(C);
  const mv = (d: number) => { onBefore?.(); const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ctx.touch(); };
  return (
    <span className="sf-moves">
      <button title="Move up" disabled={i === 0} onClick={() => mv(-1)}>↑</button>
      <button title="Move down" disabled={i === arr.length - 1} onClick={() => mv(1)}>↓</button>
      <button title={`Remove this ${label}`} className="del" onClick={() => { if (confirm(`Remove this ${label}?`)) { onBefore?.(); arr.splice(i, 1); ctx.touch(); } }}>✕</button>
    </span>
  );
}

/** The "+" between rows: insert a line, dialogue, image or place card. */
function Insert({ arr, at, scene, lastWho }: { arr: N[]; at: number; scene: string; lastWho?: string }) {
  const ctx = useContext(C);
  const [open, setOpen] = useState(false);
  const add = (n: N) => { arr.splice(at, 0, n); setOpen(false); ctx.setFocus(n); ctx.touch(); };
  return (
    <div className={`sf-insert ${open ? 'open' : ''}`}>
      {!open ? <button className="sf-plus" onClick={() => setOpen(true)} title="Add here">+</button> : (
        <span className="sf-add">
          <button onClick={() => add({ t: 'nar', text: '' })}>Narration</button>
          <button onClick={() => add({ t: 'say', who: lastWho || 'ALICIA', tone: '', text: '' })}>Dialogue</button>
          <button onClick={() => add({ t: 'img', code: ctx.newCode(scene), text: '' })}>Image</button>
          <button onClick={() => add({ t: 'place', code: null, name: '' })}>Place card</button>
          <button className="x" onClick={() => setOpen(false)}>Cancel</button>
        </span>
      )}
    </div>
  );
}

function ImageCard({ code, desc, onRemove, arr, i, ghost, onBefore }: { code: string; desc?: N; onRemove?: boolean; arr?: N[]; i?: number; ghost?: boolean; onBefore?: () => void }) {
  const ctx = useContext(C);
  const { name, url, avatar } = ctx.look(code);
  const text = desc ? (desc.img ?? desc.text ?? '') : '';
  return (
    <div className={`sf-card ${ghost ? 'ghost' : ''}`}>
      <button className="sf-pic" onClick={() => ctx.openImage(name, text)} title={ghost ? 'The image still on screen' : 'Re-roll or edit this image'}>
        {url ? <img src={url} alt="" loading="lazy" /> : <span className="sf-none">No image yet<br /><b>Create it</b></span>}
      </button>
      <div className="sf-cardbar">
        <code>{code}</code>
        {avatar && <i className="sf-pill dim" title="One image per avatar look">per avatar</i>}
        {ghost && <i className="sf-pill dim">still showing</i>}
        {!ghost && arr && i != null && onRemove && <Moves arr={arr} i={i} label="image" onBefore={onBefore} />}
      </div>
      {desc && <T obj={desc} k={desc.img !== undefined ? 'img' : 'text'} className="desc" placeholder="What the image shows" />}
    </div>
  );
}

// ---------------------------------------------------------------- story flow
type Seg = { kind: 'scene'; i: number } | { kind: 'shot'; img: number | null; start: number; items: number[]; inherited: string | null };

function Flow({ nodes, inherited, scene }: { nodes: N[]; inherited: string | null; scene: string }) {
  const ctx = useContext(C);
  const segs: Seg[] = [];
  let cur: Seg & { kind: 'shot' } = { kind: 'shot', img: null, start: 0, items: [], inherited };
  let last = inherited;
  let sc = scene;
  const scenes: string[] = [];
  nodes.forEach((n, i) => {
    if (n.t === 'scene' || n.t === 'img') {
      if (cur.items.length || cur.img != null) segs.push(cur);
      if (n.t === 'scene') { segs.push({ kind: 'scene', i }); sc = n.id; cur = { kind: 'shot', img: null, start: i + 1, items: [], inherited: last }; }
      else { cur = { kind: 'shot', img: i, start: i + 1, items: [], inherited: last }; last = n.code; }
    } else cur.items.push(i);
    scenes[i] = sc;
  });
  if (cur.items.length || cur.img != null || !segs.length) segs.push(cur);
  const sceneAt = (i: number) => scenes[i] ?? scene;
  const whoBefore = (i: number) => { for (let j = i - 1; j >= 0; j--) if (nodes[j].t === 'say') return nodes[j].who; return undefined; };
  return (
    <>
      {segs.map((s) => {
        if (s.kind === 'scene') {
          const n = nodes[s.i];
          return <h3 key={`s${s.i}`} className="sf-scene">{n.id} · {n.loc}{n.time ? ` · ${n.time}` : ''}</h3>;
        }
        const shown = s.items.filter((i) => ctx.play === 'all' || !nodes[i].cond || nodes[i].cond === ctx.play);
        return (
          <div className="sf-shot" key={s.img != null ? kid(nodes[s.img]) : `x${s.items.length ? kid(nodes[s.items[0]]) : s.start}`}>
            <div className="sf-left">
              {s.img != null ? <ImageCard code={nodes[s.img].code} desc={nodes[s.img]} arr={nodes} i={s.img} onRemove />
                : s.inherited ? <ImageCard code={s.inherited} ghost /> : <div className="sf-card ghost"><span className="sf-none">No image</span></div>}
            </div>
            <div className="sf-right">
              <Insert arr={nodes} at={s.start} scene={sceneAt(s.start - 1)} lastWho={whoBefore(s.start)} />
              {shown.map((i) => (
                <div key={kid(nodes[i])}>
                  <Row node={nodes[i]} arr={nodes} i={i} inherited={s.img != null ? nodes[s.img].code : s.inherited} scene={sceneAt(i)} />
                  <Insert arr={nodes} at={i + 1} scene={sceneAt(i)} lastWho={nodes[i].t === 'say' ? nodes[i].who : whoBefore(i)} />
                </div>
              ))}
              {shown.length < s.items.length && <p className="st-fine">{s.items.length - shown.length} line(s) for the other play-through hidden.</p>}
            </div>
          </div>
        );
      })}
    </>
  );
}

const CHIP: Record<string, (n: N) => string> = {
  fx: (n) => `✦ Effect: ${n.fx}${n.note ? ` (${n.note})` : ''}`,
  stab: (n) => `◈ Stability ${n.op}${n.n != null ? ` ${n.n}` : ''}${n.note ? ` · ${n.note}` : ''}`,
  pull: (n) => `✧ Draw: ${n.kind}${n.fixed ? ` (${n.fixed})` : ''}`,
  date: (n) => `♥ Date ${n.id}: styling and reveal`,
  replayDate: (n) => `♥ Replay date ${n.id}`,
  timeline: (n) => `⟳ Timeline: ${n.guy}`,
  system: (n) => `⚙ ${n.op}${n.id ? ` ${n.id}` : ''}${n.text ? `: ${n.text}` : ''}`,
  chem: (n) => `♡ Chemistry ${n.guy} ${n.n > 0 ? '+' : ''}${n.n}`,
  end: () => '■ End of episode',
  exitEpisode: () => '⇥ Back to the hub',
};

function Row({ node, arr, i, inherited, scene }: { node: N; arr: N[]; i: number; inherited: string | null; scene: string }) {
  const cond = node.cond ? <i className={`sf-pill cond-${node.cond}`} title="Only in one play-through">{node.cond === 'first' ? 'first play' : 'on replay'}</i> : null;
  switch (node.t) {
    case 'say':
      return <div className="sf-row say"><span className="sf-lab"><Who node={node} />{node.tone ? <i className="sf-pill dim">{node.tone}</i> : null}{cond}</span><T obj={node} k="text" /><Moves arr={arr} i={i} label="line" /></div>;
    case 'nar':
      return <div className="sf-row nar"><span className="sf-lab">Narration{cond}</span><T obj={node} k="text" /><Moves arr={arr} i={i} label="line" /></div>;
    case 'place':
      return <div className="sf-row place"><span className="sf-lab">Place card</span><T obj={node} k="name" single /><Moves arr={arr} i={i} label="place card" /></div>;
    case 'placeholder':
      return <div className="sf-row nar"><span className="sf-lab">Placeholder</span><T obj={node} k="text" /><Moves arr={arr} i={i} label="placeholder" /></div>;
    case 'choice': return <Choice node={node} inherited={inherited} scene={scene} />;
    case 'result': return <Branches title="Date result" branches={node.branches} inherited={inherited} scene={scene} labels={{ HIGH: 'Great date', PASS: 'Good date', FAIL: 'Bad date', ANY: 'Any result' }} />;
    case 'memory':
      return <div className="sf-block mem"><div className="sf-bhead">Memory flash <code>{node.id}</code></div><Flow nodes={node.nodes} inherited={inherited} scene={scene} /></div>;
    default:
      return <div className="sf-chip">{CHIP[node.t]?.(node) ?? node.t}</div>;
  }
}

function Choice({ node, inherited, scene }: { node: N; inherited: string | null; scene: string }) {
  const ctx = useContext(C);
  const [tab, setTab] = useState<string>(node.options[0]?.id);
  const o = node.options.find((x: N) => x.id === tab) ?? node.options[0];
  const reply: N[] | undefined = node.replies?.[o.id];
  const fx = (o.effects ?? []).map((e: N) => (e.t === 'chem' ? `${e.guy} ${e.n > 0 ? '+' : ''}${e.n}` : `${e.key} ${e.n > 0 ? '+' : ''}${e.n}`)).join(', ');
  return (
    <div className="sf-block choice">
      <div className="sf-bhead">
        Choice <code>{node.id}</code>
        {node.date && <i className="sf-pill">date choice</i>}{node.roll && <i className="sf-pill">dice roll</i>}{node.pu && <i className="sf-pill">power-ups: {node.pu.join(', ')}</i>}
      </div>
      <div className="sf-tabs">
        {node.options.map((x: N) => <button key={x.id} className={`${x.id === o.id ? 'on' : ''} ${hit(ctx.q, x.text) ? 'hit' : ''}`} onClick={() => setTab(x.id)}><b>{x.id}</b> {x.text.slice(0, 42)}{x.text.length > 42 ? '…' : ''}</button>)}
      </div>
      <div className="sf-row opt"><span className="sf-lab">Option {o.id}</span><T obj={o} k="text" /><span className="st-fine">{fx}</span></div>
      <div className="sf-branch">
        <div className="sf-bsub">What happens after {o.id}</div>
        {reply ? <Flow nodes={reply} inherited={inherited} scene={scene} /> : (
          <button className="st-btn ghost small" onClick={() => { node.replies ??= {}; node.replies[o.id] = [{ t: 'nar', text: '' }]; ctx.setFocus(node.replies[o.id][0]); ctx.touch(); }}>Add a reply to {o.id}</button>
        )}
      </div>
    </div>
  );
}

function Branches({ title, branches, inherited, scene, labels }: { title: string; branches: Record<string, N[]>; inherited: string | null; scene: string; labels: Record<string, string> }) {
  const keys = Object.keys(branches);
  const [tab, setTab] = useState(keys[0]);
  const k = keys.includes(tab) ? tab : keys[0];
  return (
    <div className="sf-block result">
      <div className="sf-bhead">{title}</div>
      <div className="sf-tabs">{keys.map((x) => <button key={x} className={x === k ? 'on' : ''} onClick={() => setTab(x)}>{labels[x] ?? x}</button>)}</div>
      <div className="sf-branch"><Flow nodes={branches[k]} inherited={inherited} scene={scene} /></div>
    </div>
  );
}

// ---------------------------------------------------------------- memories and dates
function MemoryView({ id, m, item }: { id: string; m: N; item?: ItemLite }) {
  const ctx = useContext(C);
  const fix = () => m.beats.forEach((b: N, i: number) => { b.code ??= `MEM.${id}.${i + 1}`; });
  const who = ['NAR', 'ALICIA', m.guy];
  return (
    <div className="sf-memory">
      <div className="sf-mhead">
        <code>{id}</code>
        <T obj={m} k="title" className="title" single />
        <MemPills m={m} item={item} />
      </div>
      {item?.memory && <p className="st-fine">On the card: {item.name}. {item.memory}</p>}
      {m.beats.map((b: N, bi: number) => (
        <div key={kid(b)}>
          <div className="sf-shot">
            <div className="sf-left"><ImageCard code={b.code ?? `MEM.${id}.${bi + 1}`} desc={b} arr={m.beats} i={bi} onRemove onBefore={fix} /></div>
            <div className="sf-right">
              <div className="sf-bsub">Beat {bi + 1} of {m.beats.length}</div>
              {b.lines.map((l: N, li: number) => (
                <div key={kid(l)} className={`sf-row ${l.who === 'NAR' ? 'nar' : 'say'}`}>
                  <span className="sf-lab"><Who node={l} options={who.includes(l.who) ? who : [...who, l.who]} /></span>
                  <T obj={l} k="text" />
                  <Moves arr={b.lines} i={li} label="line" />
                </div>
              ))}
              <button className="st-btn ghost small" onClick={() => { const n = { who: m.guy, text: '' }; b.lines.push(n); ctx.setFocus(n); ctx.touch(); }}>+ Line</button>
            </div>
          </div>
          <div className="sf-insert beat">
            <button className="sf-plus wide" onClick={() => { fix(); const n = { img: '', code: ctx.newCode(`MEM.${id}`), lines: [{ who: 'NAR', text: '' }] }; m.beats.splice(bi + 1, 0, n); ctx.setFocus(n); ctx.touch(); }}>+ Beat here</button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MemPills({ m, item }: { m: N; item?: ItemLite }) {
  const cls = item?.class;
  return (
    <span className="sf-pills">
      <i className="sf-pill" style={{ color: GUY_COLOR[m.guy], borderColor: GUY_COLOR[m.guy] }}>{m.guy}</i>
      {cls && <i className="sf-pill solid" style={{ background: CLASS_COLOR[cls] }} title={CLASS_HINT[cls]}>{cls.toLowerCase()}</i>}
      {item && <i className={`sf-pill r-${item.rarity}`}>{item.rarity}</i>}
      {!item?.memory && <i className="sf-pill dim" title="No card in this copy plays this memory">not in this copy</i>}
    </span>
  );
}

function DateView({ id, d }: { id: string; d: N }) {
  const ctx = useContext(C);
  d.tips ??= [];
  return (
    <div className="sf-memory">
      <div className="sf-mhead"><code>{id}</code><b>{d.setting}</b><span className="sf-pills">{d.guy && <i className="sf-pill" style={{ color: GUY_COLOR[d.guy], borderColor: GUY_COLOR[d.guy] }}>{d.guy}</i>}<i className="sf-pill dim">styling {d.who === 'HIM' ? 'him' : 'her'}</i>{d.class && <i className="sf-pill solid" style={{ background: CLASS_COLOR[d.class] }}>{String(d.class).toLowerCase()}</i>}</span></div>
      <div className="sf-row nar"><span className="sf-lab">Brief</span><T obj={d} k="brief" /></div>
      {d.tips.map((_: string, k: number) => (
        <div key={`${k}-${d.tips.length}`} className="sf-row"><span className="sf-lab">Coach tip {k + 1}</span>
          <TipText d={d} k={k} />
          <Moves arr={d.tips} i={k} label="tip" />
        </div>
      ))}
      <button className="st-btn ghost small" onClick={() => { d.tips.push(''); ctx.touch(); }}>+ Tip</button>
    </div>
  );
}
function TipText({ d, k }: { d: N; k: number }) {
  const proxy = useMemo(() => ({ get v() { return d.tips[k]; }, set v(x: string) { d.tips[k] = x; } }), [d, k]);
  return <T obj={proxy} k="v" />;
}

// ---------------------------------------------------------------- the page
export function Script({ data, variant, ov, reload }: { data: Data; variant: Variant; ov: Overrides; reload: () => void }) {
  const [doc, setDoc] = useState<ScriptDoc>(() => startDoc(variant, ov));
  const [, setVer] = useState(0);
  const [status, setStatus] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const [err, setErr] = useState('');
  const rev = useRef(ov.script?.rev ?? 0);
  const built = hashOfBuilt(variant);
  // the live script already matches the repo (it was baked): edits from here start from the repo's script
  const base = useRef(!ov.script || scriptHash(ov.script) === built ? built : ov.script.base);
  const timer = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const again = useRef(false);
  const items = useMemo(() => new Map(((variant === 'cgi' ? itemsV3 : itemsV2) as unknown as ItemLite[]).map((i) => [i.id, i])), [variant]);
  const [sel, setSel] = useState(Object.keys(doc.story.episodes)[0]);
  const [q, setQ] = useState('');
  const [play, setPlay] = useState<Ctx['play']>('all');
  const [avatar, setAvatar] = useState('alicia');
  const [focus, setFocus] = useState<N | null>(null);
  const [editing, setEditing] = useState<{ name: string; desc: string } | null>(null);

  const save = async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true; setStatus('saving');
    try {
      const r = await api<{ rev: number }>('/studio/script', { variant, story: doc.story, memories: doc.memories, base: base.current, rev: rev.current });
      rev.current = r.rev; setStatus(again.current ? 'dirty' : 'saved'); setErr('');
    } catch (e) { setStatus('error'); setErr(String((e as Error).message)); again.current = false; }
    busy.current = false;
    if (again.current) { again.current = false; save(); }
  };
  const touch = () => { setVer((v) => v + 1); setStatus('dirty'); clearTimeout(timer.current); timer.current = window.setTimeout(save, 1000); };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (status === 'dirty' || status === 'saving') e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [status]);

  // every code in use, so a new image never takes an existing name
  const used = () => {
    const s = new Set<string>([...Object.keys(data.variants[variant]).map((n) => n.replace(/\.(alicia|nia|rose)$/, '')), ...Object.keys(ov.media)]);
    const walk = (v: unknown) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'code' && typeof x === 'string') s.add(x); else walk(x); } };
    walk(doc.story.episodes);
    for (const [id, m] of Object.entries(doc.memories)) (m as N).beats.forEach((b: N, i: number) => s.add(b.code ?? `MEM.${id}.${i + 1}`));
    return s;
  };
  const speakers = useMemo(() => {
    const s = new Set<string>(['ALICIA']);
    const walk = (v: unknown) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { const n = v as N; if (n.t === 'say' && n.who) s.add(n.who); Object.values(n).forEach(walk); } };
    walk(doc.story.episodes);
    return [...s].sort();
  }, [doc, sel]);
  const ctx: Ctx = {
    touch, speakers, play, focus, setFocus, q: q.trim().toLowerCase(),
    look: (code) => {
      const av = variant === 'cgi' && (perAvatar.has(code) || !!data.variants[variant][`${code}.alicia`]);
      const name = av ? `${code}.${avatar}` : code;
      return { name, url: imageFor(data, ov, variant, name), avatar: av };
    },
    openImage: (name, desc) => setEditing({ name, desc }),
    newCode: (prefix) => { const u = used(); let k = 1; while (u.has(`${prefix}.${k}`)) k++; return `${prefix}.${k}`; },
  };

  const discard = async () => {
    if (!confirm('Discard every live script edit and go back to the script in the repo? Images are kept.')) return;
    clearTimeout(timer.current);
    try { await api('/studio/script', { variant, story: null, rev: rev.current }); rev.current = 0; base.current = built; setDoc(builtDoc(variant)); setStatus('saved'); reload(); }
    catch (e) { setErr(String((e as Error).message)); setStatus('error'); }
  };

  // sidebar: episodes, dates, memories (with search hits per group)
  const ql = ctx.q;
  const count = (v: unknown): number => { if (!ql) return 0; if (typeof v === 'string') return v.toLowerCase().includes(ql) ? 1 : 0; if (Array.isArray(v)) return v.reduce((a, x) => a + count(x), 0); if (v && typeof v === 'object') return Object.entries(v).reduce((a, [k, x]) => a + (['text', 'name', 'brief', 'img', 'title', 'tips'].includes(k) || typeof x === 'object' ? count(x) : 0), 0); return 0; };
  const groups: { key: string; label: string; n: number; pills?: ReactNode }[] = [
    ...Object.entries(doc.story.episodes).map(([id, e]) => ({ key: id, label: `${id} · ${(e as N).title}`, n: count((e as N).nodes) })),
    ...Object.entries(doc.story.dates).map(([id, d]) => ({ key: `date:${id}`, label: `Date ${id} · ${(d as N).setting ?? ''}`, n: count(d) })),
    ...Object.entries(doc.memories).map(([id, m]) => ({ key: `mem:${id}`, label: `${id} · ${(m as N).title}`, n: count(m), pills: <MemPills m={m as N} item={items.get(id)} /> })),
  ];
  const ep = doc.story.episodes[sel];
  const changed = !!ov.script || status !== 'saved' || rev.current > 0;
  const repoMoved = ov.script && base.current !== built;
  const img: Img | undefined = editing ? data.variants[variant][editing.name] : undefined;
  // a new image starts from the house style: the first line of an existing prompt
  const prefix = useMemo(() => { const p = Object.values(data.variants[variant]).find((x) => x.prompt?.includes('Scene:'))?.prompt; return p ? `${p.split('\n')[0]}\n` : ''; }, [data, variant]);

  return (
    <C.Provider value={ctx}>
      <div className="st-script">
        <aside className="st-eps">
          <input placeholder="Search the script" value={q} onChange={(e) => setQ(e.target.value)} />
          {(['Episodes', 'Dates', 'Memories'] as const).map((h) => (
            <div key={h} className="sf-group">
              <div className="st-label">{h}</div>
              {groups.filter((g) => (h === 'Episodes' ? !g.key.includes(':') : g.key.startsWith(h === 'Dates' ? 'date:' : 'mem:'))).filter((g) => !ql || g.n).map((g) => (
                <button key={g.key} className={sel === g.key ? 'on' : ''} onClick={() => setSel(g.key)}>
                  <span>{g.label}</span>{g.n ? <i className="st-badge">{g.n}</i> : null}{g.pills}
                </button>
              ))}
            </div>
          ))}
        </aside>
        <div className="st-lines">
          <div className="sf-bar">
            <span className={`sf-status s-${status}`}>{status === 'saved' ? (changed ? 'All changes saved · live in the game' : 'The script as built · edits save by themselves') : status === 'dirty' ? 'Unsaved changes…' : status === 'saving' ? 'Saving…' : `Not saved: ${err}`}</span>
            {status === 'error' && <button className="st-btn small" onClick={() => location.reload()}>Reload</button>}
            <span className="st-spacer" />
            <label className="st-fine">Play-through <select value={play} onChange={(e) => setPlay(e.target.value as Ctx['play'])}><option value="all">both</option><option value="first">first time</option><option value="later">replay</option></select></label>
            {variant === 'cgi' && <label className="st-fine">Images for <select value={avatar} onChange={(e) => setAvatar(e.target.value)}>{AVATARS.map((a) => <option key={a}>{a}</option>)}</select></label>}
            {ov.script && <button className="st-btn ghost small" onClick={discard}>Discard live script edits</button>}
          </div>
          {repoMoved && <p className="sf-warn">The repo's script has changed since these live edits began. The game plays the live script, so repo changes to the script don't show until you bake these edits (or discard them).</p>}
          <datalist id="sf-speakers">{speakers.map((s) => <option key={s} value={s} />)}</datalist>
          {ep && <><h2 className="sf-title">{sel} · {ep.title}</h2><Flow nodes={ep.nodes} inherited={null} scene={sel} /></>}
          {sel.startsWith('date:') && doc.story.dates[sel.slice(5)] && <DateView id={sel.slice(5)} d={doc.story.dates[sel.slice(5)]} />}
          {sel.startsWith('mem:') && doc.memories[sel.slice(4)] && <MemoryView key={sel} id={sel.slice(4)} m={doc.memories[sel.slice(4)]} item={items.get(sel.slice(4))} />}
        </div>
      </div>
      {editing && (
        <div className="sf-modal" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <div className="sf-modal-in">
            <button className="sf-close" onClick={() => setEditing(null)}>✕</button>
            {editing.desc && <p className="st-fine">In the script: <em>{editing.desc}</em></p>}
            <Editor key={editing.name} name={editing.name} data={data} variant={variant} ov={ov} reload={reload}
              img={img ?? { group: 'New image', view: '', media: true, prompt: `${prefix}Scene: ${editing.desc}`, refs: [] }}
              current={imageFor(data, ov, variant, editing.name) ?? ''} />
          </div>
        </div>
      )}
    </C.Provider>
  );
}
