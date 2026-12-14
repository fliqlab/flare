import { useState } from 'react';
import { useGame } from '../state/store';
import { mediaUrl } from '../components/Media';
import { Logo } from '../components/Bits';
import { listRuns, nextRunName, updateRun, type RunMeta } from '../state/runs';
import { avatarsOn } from '../game/avatar';
import { audio } from '../audio/audio';

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};

/** Who's playing? Each run is its own play-through with its own save. */
export function Runs() {
  const { openRun, newRun, deleteRun, go, set } = useGame.getState();
  const [runs, setRuns] = useState<RunMeta[]>(listRuns);
  const [edit, setEdit] = useState(false);
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);
  const refresh = () => setRuns(listRuns());

  const submit = () => {
    if (!naming) return;
    audio.sfx('rare');
    if (naming.id) { updateRun(naming.id, { name: naming.name.trim() || 'Run' }); setNaming(null); refresh(); return; }
    newRun(naming.name);
  };

  return (
    <div className="screen runs-screen">
      <div className="shot-layer"><img className="shot" src={mediaUrl('TITLE.SKY')} alt="" /></div>
      <div className="runs-veil" />
      <div className="topbar story-bar">
        <button className="icon-btn" onClick={() => go('title')} aria-label="Back">‹</button>
        <Logo size={18} />
        <span className="spacer" />
        {runs.length > 0 && <button className="skip-btn" onClick={() => { audio.sfx('tap'); setEdit(!edit); }}>{edit ? 'Done' : 'Edit'}</button>}
      </div>
      <div className="runs-head">
        <h1>{runs.length ? 'Which timeline?' : 'Start your first run'}</h1>
        <p>{edit ? 'Rename or delete a run.' : 'Each run is its own play-through. Pick one up, or start fresh.'}</p>
      </div>
      <div className="runs-grid">
        {runs.map((r, k) => (
          <button key={r.id} className={`run-card ${edit ? 'editing' : ''}`} style={{ animationDelay: `${k * 50}ms` }}
            onClick={() => { audio.sfx('tap'); if (edit) setNaming({ id: r.id, name: r.name }); else openRun(r.id); }}>
            <div className="run-face">
              {avatarsOn && r.avatar ? <img src={mediaUrl(`AVATAR.${r.avatar}.face`)} alt="" /> : <span>{(r.hero || r.name)[0]?.toUpperCase()}</span>}
              {edit && <span className="run-edit">✎</span>}
            </div>
            <b>{r.name}</b>
            <small>{r.hero !== 'Alicia' ? `${r.hero} · ` : ''}{r.where}</small>
            <small className="dim">{ago(r.updated)}</small>
            {edit && (
              <span className="run-del" role="button" aria-label={`Delete ${r.name}`} onClick={(e) => {
                e.stopPropagation();
                set({ confirm: { title: `Delete ${r.name}?`, body: 'This run and its progress, wardrobe and gems are gone for good. Other runs stay.', ok: 'Delete', onOk: () => { deleteRun(r.id); refresh(); } } });
              }}>✕</span>
            )}
          </button>
        ))}
        {!edit && (
          <button className="run-card new" style={{ animationDelay: `${runs.length * 50}ms` }} onClick={() => { audio.sfx('tap'); setNaming({ id: null, name: nextRunName() }); }}>
            <div className="run-face"><span>+</span></div>
            <b>New run</b>
            <small>From the very start</small>
          </button>
        )}
      </div>
      {naming && (
        <div className="modal" style={{ justifyContent: 'center', zIndex: 60 }} onClick={() => setNaming(null)}>
          <form className="name-card" style={{ position: 'relative', left: 0, right: 0, bottom: 0, margin: 16 }} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <h2>{naming.id ? 'Rename this run' : 'Name this run'}</h2>
            <p className="fine">Just for you, to tell your play-throughs apart.</p>
            <input maxLength={24} value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} autoFocus autoComplete="off" spellCheck={false} />
            <button className="btn primary wide" type="submit">{naming.id ? 'Save' : 'Start'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
