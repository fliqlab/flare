// Flare Studio: re-roll any image (as is, or with a tweaked prompt and references) and edit any script line.
// Edits are kept by the live worker (Cloudflare KV) and show in the game at once; the "Bake studio changes"
// workflow (scripts/bake-studio.mjs) writes them into the repo for good.
import { useEffect, useMemo, useRef, useState } from 'react';
import configJson from '../../content/config.json';
import storyV2 from '../../content/story.json';
import storyV3 from '../../content/cgi/story.json';
import memoriesJson from '../../content/memories.json';
import { collectLines, type Line, type LineEdit } from '../content/lines';

type Variant = 'cgi' | 'photo';
interface Img { group: string; view: string; media: boolean; prompt?: string; refs?: string[]; size?: [number, number] }
interface Data { built: string; refs: Record<string, string>; variants: Record<Variant, Record<string, Img>> }
interface Overrides { lines: Record<string, LineEdit>; media: Record<string, { v: number; prompt?: string }> }

const PROXY = (configJson.live.proxyUrl as string).replace(/\/$/, '');
const PW_KEY = 'flare.studio.pw';
const abs = (p: string) => new URL(p, location.href).href;
const workerImg = (variant: Variant, name: string, v: number) => `${PROXY}/media/${variant}/${encodeURIComponent(name)}?v=${v}`;

async function api<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${PROXY}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, password: localStorage.getItem(PW_KEY) ?? '' }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error ?? `HTTP ${res.status}`);
  return j as T;
}

export function Studio() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    if (!localStorage.getItem(PW_KEY)) { setAuthed(false); return; }
    api('/studio/check', {}).then(() => setAuthed(true), () => setAuthed(false));
  }, []);
  if (authed === null) return <div className="st-center">Checking…</div>;
  if (!authed) return <Gate onOk={() => setAuthed(true)} />;
  return <Main />;
}

function Gate({ onOk }: { onOk: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  return (
    <form className="st-gate" onSubmit={(e) => {
      e.preventDefault();
      localStorage.setItem(PW_KEY, pw);
      api('/studio/check', {}).then(onOk, (x) => { setErr(String(x.message)); localStorage.removeItem(PW_KEY); });
    }}>
      <h1>Flare Studio</h1>
      <p>Re-roll images and edit the script. Changes show in the game straight away.</p>
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Studio password" autoFocus />
      <button className="st-btn primary" type="submit">Enter</button>
      {err && <p className="st-err">{err}</p>}
    </form>
  );
}

function Main() {
  const [tab, setTab] = useState<'images' | 'script'>('images');
  const [variant, setVariant] = useState<Variant>('cgi');
  const [data, setData] = useState<Data | null>(null);
  const [ov, setOv] = useState<Overrides>({ lines: {}, media: {} });
  const [loadErr, setLoadErr] = useState('');
  const reload = () => fetch(`${PROXY}/overrides?variant=${variant}&t=${Date.now()}`).then((r) => r.json()).then((j) => setOv({ lines: {}, media: {}, ...j })).catch(() => {});
  useEffect(() => { fetch(abs('data.json')).then((r) => r.json()).then(setData).catch((e) => setLoadErr(String(e))); }, []);
  useEffect(() => { reload(); }, [variant]);
  const edits = Object.keys(ov.media).length + Object.keys(ov.lines).length;
  return (
    <div className="st">
      <header className="st-top">
        <b className="st-logo">FLARE <span>studio</span></b>
        <nav>
          <button className={tab === 'images' ? 'on' : ''} onClick={() => setTab('images')}>Images</button>
          <button className={tab === 'script' ? 'on' : ''} onClick={() => setTab('script')}>Script</button>
        </nav>
        <select value={variant} onChange={(e) => setVariant(e.target.value as Variant)}>
          <option value="cgi">CGI copy (script v3)</option>
          <option value="photo">Photoreal copy (script v2)</option>
        </select>
        <span className="st-spacer" />
        <span className="st-fine">{edits} live edit{edits === 1 ? '' : 's'} · <a href={`../${variant === 'cgi' ? 'cgi/' : ''}`} target="_blank" rel="noreferrer">open the game</a> · <a href="https://github.com/samfliqlab/flare/actions/workflows/bake-studio.yml" target="_blank" rel="noreferrer">bake into the repo</a></span>
        <button className="st-btn ghost small" onClick={() => { localStorage.removeItem(PW_KEY); location.reload(); }}>Sign out</button>
      </header>
      {loadErr && <p className="st-err">Could not load studio data: {loadErr}</p>}
      {tab === 'images' && data && <Images data={data} variant={variant} ov={ov} reload={reload} />}
      {tab === 'script' && <Script variant={variant} ov={ov} reload={reload} />}
    </div>
  );
}

// ---------------------------------------------------------------- images
function Images({ data, variant, ov, reload }: { data: Data; variant: Variant; ov: Overrides; reload: () => void }) {
  const all = data.variants[variant];
  const groups = useMemo(() => ['All', 'Edited', ...new Set(Object.values(all).map((i) => i.group))], [all]);
  const [g, setG] = useState('Story');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const names = Object.keys(all).filter((n) => (g === 'All' || (g === 'Edited' ? ov.media[n] : all[n].group === g)) && (!q || n.toLowerCase().includes(q.toLowerCase()))).sort();
  const shown = (n: string) => (ov.media[n] ? workerImg(variant, n, ov.media[n].v) : abs(all[n].view));
  return (
    <div className="st-images">
      <aside className="st-list">
        <div className="st-filters">
          <input placeholder="Search, e.g. T01.3 or nia" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="st-chips">{groups.map((x) => <button key={x} className={g === x ? 'on' : ''} onClick={() => setG(x)}>{x}</button>)}</div>
        </div>
        <div className="st-grid">
          {names.map((n) => (
            <button key={n} className={`st-thumb ${sel === n ? 'on' : ''}`} onClick={() => setSel(n)} title={n}>
              <img src={shown(n)} alt="" loading="lazy" />
              <span>{n}</span>
              {ov.media[n] && <i className="st-badge">edited</i>}
            </button>
          ))}
          {!names.length && <p className="st-fine">Nothing here.</p>}
        </div>
      </aside>
      {sel ? <Editor key={`${variant}:${sel}`} name={sel} img={all[sel]} data={data} variant={variant} ov={ov} reload={reload} current={shown(sel)} /> : <div className="st-center st-fine">Pick an image on the left.</div>}
    </div>
  );
}

type Model = 'flux' | 'nano';
const MODEL_KEY = 'flare.studio.model';

function Editor({ name, img, data, variant, ov, reload, current }: { name: string; img: Img; data: Data; variant: Variant; ov: Overrides; reload: () => void; current: string }) {
  const edited = ov.media[name];
  const [prompt, setPrompt] = useState(edited?.prompt || img.prompt || '');
  const [refs, setRefs] = useState<string[]>(img.refs ?? []);
  const [useCurrent, setUseCurrent] = useState(!img.prompt);
  const [cands, setCands] = useState<{ url: string; cost?: number; err?: string; busy?: boolean; id: number; model?: string; note?: string }[]>([]);
  const [model, setModelState] = useState<Model>(() => (localStorage.getItem(MODEL_KEY) === 'nano' ? 'nano' : 'flux'));
  const setModel = (m: Model) => { localStorage.setItem(MODEL_KEY, m); setModelState(m); };
  const [msg, setMsg] = useState('');
  const [addRef, setAddRef] = useState('');
  const size = img.size ?? (/^(MEM\.[A-Z]+\d+$|ITEM\.)/.test(name) ? [768, 768] : [768, 1376]);
  const refUrl = (k: string) => (ov.media[k] ? workerImg(variant, k, ov.media[k].v) : abs(`refs/${data.refs[k]}`));
  const editNote = 'Image 1 is the current version of this picture: keep everything that is right in it and fix only what this prompt asks.';

  const roll = async () => {
    const id = Date.now() + Math.random();
    setCands((c) => [{ url: '', busy: true, id }, ...c]);
    const r = [...(useCurrent ? [current] : []), ...refs.map(refUrl)];
    try {
      const out = await api<{ url: string; cost: number; model?: string; note?: string }>('/studio/render', { prompt: useCurrent ? `${prompt}\n${editNote}` : prompt, refs: r, width: size[0], height: size[1], model });
      setCands((c) => c.map((x) => (x.id === id ? { ...x, busy: false, url: out.url, cost: out.cost, model: out.model, note: out.note } : x)));
    } catch (e) { setCands((c) => c.map((x) => (x.id === id ? { ...x, busy: false, err: String((e as Error).message) } : x))); }
  };
  const keep = async (url: string) => {
    setMsg('Saving…');
    try { await api('/studio/save-image', { variant, name, url, prompt }); setMsg('Saved. The game uses it now.'); reload(); }
    catch (e) { setMsg(String((e as Error).message)); }
  };
  const revert = async () => {
    setMsg('Reverting…');
    try { await api('/studio/revert-image', { variant, name }); setMsg('Back to the built image.'); reload(); }
    catch (e) { setMsg(String((e as Error).message)); }
  };
  const avatarSet = /\.(alicia|nia|rose)$/.test(name) ? ['alicia', 'nia', 'rose'].map((a) => name.replace(/\.(alicia|nia|rose)$/, `.${a}`)) : null;

  return (
    <section className="st-editor">
      <div className="st-ed-head">
        <h2>{name}</h2>
        <span className="st-fine">{img.group}{img.media ? '' : ' · reference image (not shown in the game itself)'}{edited ? ` · edited ${new Date(edited.v).toLocaleString()}` : ''}</span>
        {avatarSet && <span className="st-fine">Same shot for: {avatarSet.filter((n) => n !== name).join(', ')}</span>}
      </div>
      <div className="st-ed-body">
        <div className="st-current">
          <img src={current} alt={name} />
          <div className="st-row">
            {edited && <button className="st-btn ghost small" onClick={revert}>Revert to built</button>}
            {edited && <a className="st-fine" href={abs(img.view)} target="_blank" rel="noreferrer">see the built one</a>}
          </div>
        </div>
        <div className="st-controls">
          <label className="st-label">Prompt {img.prompt ? '' : <em>(no saved recipe: describe the picture, or the fix with "use current" on)</em>}</label>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={12} spellCheck />
          <div className="st-row">
            {img.prompt && prompt !== img.prompt && <button className="st-btn ghost small" onClick={() => setPrompt(img.prompt!)}>Reset prompt</button>}
            <label className="st-check"><input type="checkbox" checked={useCurrent} onChange={(e) => setUseCurrent(e.target.checked)} /> Use the current image as image 1 (fix it instead of a fresh render)</label>
          </div>
          <label className="st-label">Reference images, in order {useCurrent ? '(after the current image)' : ''}</label>
          <div className="st-refs">
            {refs.map((k, i) => (
              <figure key={`${k}${i}`}>
                <img src={refUrl(k)} alt="" />
                <figcaption>{useCurrent ? i + 2 : i + 1}. {k.replace(/^file:/, '')}</figcaption>
                <button onClick={() => setRefs(refs.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
              </figure>
            ))}
            <div className="st-addref">
              <select value={addRef} onChange={(e) => setAddRef(e.target.value)}>
                <option value="">Add a reference…</option>
                {Object.keys(data.refs).sort().map((k) => <option key={k} value={k}>{k.replace(/^file:/, '')}</option>)}
              </select>
              <button className="st-btn ghost small" disabled={!addRef || refs.length >= 5} onClick={() => { setRefs([...refs, addRef]); setAddRef(''); }}>Add</button>
            </div>
          </div>
          <div className="st-row">
            <button className="st-btn primary" disabled={!prompt.trim()} onClick={roll}>Re-roll</button>
            <select className="st-model" value={model} onChange={(e) => setModel(e.target.value as Model)} title="Image model">
              <option value="flux">Flux Klein</option>
              <option value="nano">Nano Banana 2</option>
            </select>
            <span className="st-fine">{model === 'flux'
              ? `${size[0]}×${size[1]} · about $0.01–0.02 each · if Flux fails it falls back to Nano Banana 2`
              : 'nearest supported size · about $0.07 each · often better at keeping faces and fixing details'} · press again for more takes</span>
          </div>
          {msg && <p className="st-fine">{msg}</p>}
        </div>
      </div>
      {cands.length > 0 && (
        <div className="st-cands">
          {cands.map((c) => (
            <figure key={c.id}>
              {c.busy ? <div className="st-wait">Rendering…</div> : c.err ? <div className="st-wait st-err">{c.err}</div> : <a href={c.url} target="_blank" rel="noreferrer"><img src={c.url} alt="" /></a>}
              {c.url && <figcaption className="st-fine">{c.model === 'nano' ? 'Nano Banana 2' : 'Flux Klein'}{c.cost ? ` · $${c.cost.toFixed(3)}` : ''}{c.note ? ' · Flux failed, used the backup' : ''}</figcaption>}
              {c.url && <button className="st-btn primary small" onClick={() => keep(c.url)}>Use this</button>}
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- script
function Script({ variant, ov, reload }: { variant: Variant; ov: Overrides; reload: () => void }) {
  // the built script (a copy, so edits never change what "built" means here)
  const lines = useMemo(() => collectLines(structuredClone(variant === 'cgi' ? storyV3 : storyV2) as never, structuredClone(memoriesJson) as never), [variant]);
  const groups = useMemo(() => [...new Set(lines.map((l) => l.group))], [lines]);
  const [g, setG] = useState(groups[0]);
  const [q, setQ] = useState('');
  const [onlyEdited, setOnlyEdited] = useState(false);
  useEffect(() => { if (!groups.includes(g)) setG(groups[0]); }, [groups]);
  const list = lines.filter((l) => (q ? l.text.toLowerCase().includes(q.toLowerCase()) || ov.lines[l.id]?.text.toLowerCase().includes(q.toLowerCase()) : l.group === g) && (!onlyEdited || ov.lines[l.id]));
  let lastScene = '';
  return (
    <div className="st-script">
      <aside className="st-eps">
        <input placeholder="Search every line" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="st-check"><input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} /> Edited lines only</label>
        {groups.map((x) => {
          const n = lines.filter((l) => l.group === x && ov.lines[l.id]).length;
          return <button key={x} className={!q && g === x ? 'on' : ''} onClick={() => { setQ(''); setG(x); }}>{x}{n ? <i className="st-badge">{n}</i> : null}</button>;
        })}
      </aside>
      <div className="st-lines">
        {list.map((l) => {
          const head = l.scene !== lastScene ? <h3 key={`h${l.id}`}>{l.scene}</h3> : null;
          lastScene = l.scene;
          return <div key={l.id}>{head}<LineRow line={l} variant={variant} edit={ov.lines[l.id]} reload={reload} /></div>;
        })}
        {!list.length && <p className="st-fine">No lines.</p>}
      </div>
    </div>
  );
}

const KIND: Record<string, string> = { nar: 'Narration', opt: 'Choice', place: 'Place card', img: 'Image beat', brief: 'Date brief', tip: 'Coach tip', memimg: 'Memory image', mem: 'Memory line', say: '' };
function LineRow({ line, variant, edit, reload }: { line: Line; variant: Variant; edit?: LineEdit; reload: () => void }) {
  const built = line.text;
  const [text, setText] = useState(edit?.text ?? built);
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setText(edit?.text ?? built); }, [edit?.text, built]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }, [text]);
  const save = async (t: string) => {
    if (t === (edit?.text ?? built)) return;
    setState('saving');
    try { await api('/studio/line', { variant, id: line.id, text: t === built ? null : t, orig: built }); setState('saved'); reload(); }
    catch { setState('error'); }
  };
  const label = line.kind === 'say' ? line.who : line.kind === 'opt' ? `Choice ${line.who}` : line.kind === 'img' ? `IMG ${line.who}` : line.kind === 'mem' ? line.who : KIND[line.kind];
  return (
    <div className={`st-line k-${line.kind} ${edit ? 'edited' : ''}`}>
      <span className="st-who">{label}</span>
      <textarea ref={ref} rows={1} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => save(text)} spellCheck />
      <span className="st-state">
        {state === 'saving' ? '…' : state === 'error' ? '⚠' : edit ? <button title={`Built: ${built}`} onClick={() => { setText(built); save(built); }}>revert</button> : ''}
      </span>
    </div>
  );
}
