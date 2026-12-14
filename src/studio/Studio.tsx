// Flare Studio: re-roll any image (as is, or with a tweaked prompt and references) and edit the script: every
// line, image and memory scene, in the order they play. Edits are kept by the live worker (Cloudflare KV) and
// show in the game at once; the "Bake studio changes" workflow (scripts/bake-studio.mjs) writes them into the
// repo for good.
import { useEffect, useMemo, useState } from 'react';
import { abs, api, PROXY, PW_KEY, workerImg, type Data, type Draft, type Overrides, type Variant } from './shared';
import { Editor } from './ImageEditor';
import { Script } from './Script';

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
      <p>Re-roll images and edit the script. Images show in the game straight away; script edits save as a draft until you deploy them.</p>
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
  const [ready, setReady] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  // the overrides the game reads (live images, the deployed script) and the script draft, saved but not live
  const reload = (v = variant) => Promise.all([
    fetch(`${PROXY}/overrides?variant=${v}&t=${Date.now()}`).then((r) => r.json()),
    api<{ draft: Draft | null }>('/studio/draft', { variant: v }).catch(() => ({ draft: null })),
  ]).then(([j, d]) => { setOv({ lines: {}, media: {}, ...j }); setDraft(d.draft); setReady(v); }).catch((e) => setLoadErr(`could not reach the live worker (${e})`));
  useEffect(() => { fetch(abs('data.json')).then((r) => r.json()).then(setData).catch((e) => setLoadErr(String(e))); }, []);
  useEffect(() => { setReady(''); reload(variant); }, [variant]);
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
        <span className="st-fine">{Object.keys(ov.media).length} live image{Object.keys(ov.media).length === 1 ? '' : 's'}{ov.script ? ` · live script (rev ${ov.script.rev})` : Object.keys(ov.lines).length ? ` · ${Object.keys(ov.lines).length} line edits` : ''} · <a href={`../${variant === 'cgi' ? 'cgi/' : ''}`} target="_blank" rel="noreferrer">open the game</a> · <a href="https://github.com/samfliqlab/flare/actions/workflows/bake-studio.yml" target="_blank" rel="noreferrer">bake into the repo</a></span>
        <button className="st-btn ghost small" onClick={() => { localStorage.removeItem(PW_KEY); location.reload(); }}>Sign out</button>
      </header>
      {loadErr && <p className="st-err">Could not load studio data: {loadErr}</p>}
      {tab === 'images' && data && ready === variant && <Images data={data} variant={variant} ov={ov} reload={reload} />}
      {tab === 'script' && data && ready === variant && <Script key={variant} data={data} variant={variant} ov={ov} draft={draft} reload={reload} />}
      {tab === 'script' && (!data || ready !== variant) && <div className="st-center st-fine">Loading the script…</div>}
    </div>
  );
}

// ---------------------------------------------------------------- images
function Images({ data, variant, ov, reload }: { data: Data; variant: Variant; ov: Overrides; reload: () => void }) {
  const all = useMemo(() => {
    const a = { ...data.variants[variant] };
    for (const n of Object.keys(ov.media)) a[n] ??= { group: 'New', view: '', media: true };
    return a;
  }, [data, variant, ov]);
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

