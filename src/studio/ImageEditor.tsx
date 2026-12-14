// The image editor: re-roll an image with its prompt and references (Flux Klein, or Nano Banana 2 as a backup).
import { useState } from 'react';
import { abs, api, workerImg, type Data, type Img, type Overrides, type Variant } from './shared';
import { Picker, refItems } from './Picker';

type Model = 'flux' | 'nano';
const MODEL_KEY = 'flare.studio.model';

export function Editor({ name, img, data, variant, ov, reload, current }: { name: string; img: Img; data: Data; variant: Variant; ov: Overrides; reload: () => void; current: string }) {
  const edited = ov.media[name];
  const [prompt, setPrompt] = useState(edited?.prompt || img.prompt || '');
  const [refs, setRefs] = useState<string[]>(img.refs ?? []);
  const [useCurrent, setUseCurrent] = useState(!img.prompt && !!current);
  const [cands, setCands] = useState<{ url: string; cost?: number; err?: string; busy?: boolean; id: number; model?: string; note?: string }[]>([]);
  const [model, setModelState] = useState<Model>(() => (localStorage.getItem(MODEL_KEY) === 'flux' ? 'flux' : 'nano'));
  const setModel = (m: Model) => { localStorage.setItem(MODEL_KEY, m); setModelState(m); };
  const [msg, setMsg] = useState('');
  const [picking, setPicking] = useState(false);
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
          {current ? <img src={current} alt={name} /> : <div className="st-wait">No image yet. Write the prompt and re-roll.</div>}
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
            <label className="st-check"><input type="checkbox" checked={useCurrent} disabled={!current} onChange={(e) => setUseCurrent(e.target.checked)} /> Use the current image as image 1 (fix it instead of a fresh render)</label>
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
              <button className="st-btn ghost small" disabled={refs.length >= 5} onClick={() => setPicking(true)}>+ Add a reference</button>
              {refs.length >= 5 && <span className="st-fine">5 at most</span>}
            </div>
          </div>
          {picking && <Picker title="Add a reference image" items={refItems(data, ov, variant)} onClose={() => setPicking(false)} onPick={(k) => { setRefs([...refs, k]); setPicking(false); }} />}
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
