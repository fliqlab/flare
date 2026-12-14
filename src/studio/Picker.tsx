// A searchable picker with small thumbnails: the script's image library (every image the game has, edited
// ones included, with where each is used) and the image editor's reference list.
import { useMemo, useState } from 'react';
import { abs, thumbFor, workerImg, type Data, type Overrides, type Variant } from './shared';

export interface PickItem { key: string; label: string; thumb: string | null; text: string; badge?: string }

export function Picker({ title, items, onPick, onClose, onNew, newLabel }: {
  title: string; items: PickItem[]; onPick: (key: string) => void; onClose: () => void; onNew?: () => void; newLabel?: string;
}) {
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();
  const shown = useMemo(() => (ql ? items.filter((i) => i.key.toLowerCase().includes(ql) || i.text.toLowerCase().includes(ql)) : items), [items, ql]);
  return (
    <div className="sf-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sf-modal-in pk">
        <button className="sf-close" onClick={onClose}>✕</button>
        <div className="pk-head">
          <h3>{title}</h3>
          <input autoFocus placeholder="Search by name or by what the picture shows" value={q} onChange={(e) => setQ(e.target.value)} />
          {onNew && <button className="st-btn primary small" onClick={onNew}>{newLabel ?? 'New image'}</button>}
          <span className="st-fine">{shown.length} of {items.length}</span>
        </div>
        <div className="pk-grid">
          {shown.slice(0, 400).map((i) => (
            <button key={i.key} className="pk-item" onClick={() => onPick(i.key)} title={i.text || i.key}>
              {i.thumb ? <img src={i.thumb} alt="" loading="lazy" decoding="async" /> : <span className="pk-none">no picture</span>}
              <span className="pk-label">{i.label}</span>
              {i.badge && <i className="pk-badge">{i.badge}</i>}
            </button>
          ))}
          {shown.length > 400 && <p className="st-fine">Showing 400. Search to narrow it down.</p>}
          {!shown.length && <p className="st-fine">Nothing matches.</p>}
        </div>
      </div>
    </div>
  );
}

const AV = /\.(alicia|nia|rose)$/;
const sceneOf = (prompt?: string) => { const m = prompt?.match(/Scene:\s*([^\n]+)/); return (m ? m[1] : prompt?.split('\n').find((l) => l.length > 40) ?? '').slice(0, 220); };

/** Every image the game can show, as script codes (one entry per shot for the per-avatar ones). */
export function mediaItems(data: Data, ov: Overrides, variant: Variant, avatar: string, usedIn: Map<string, string[]>): PickItem[] {
  const all = data.variants[variant];
  const codes = new Set<string>();
  for (const [n, img] of Object.entries(all)) if (img.media) codes.add(n.replace(AV, ''));
  for (const n of Object.keys(ov.media)) codes.add(n.replace(AV, ''));
  for (const c of usedIn.keys()) codes.add(c);
  return [...codes].sort().map((code) => {
    const name = all[`${code}.${avatar}`] || ov.media[`${code}.${avatar}`] ? `${code}.${avatar}` : code;
    const where = usedIn.get(code);
    return { key: code, label: code, thumb: thumbFor(data, ov, variant, name), text: `${sceneOf(ov.media[name]?.prompt ?? all[name]?.prompt)} ${where?.join(' ') ?? ''}`, badge: where?.length ? `used ×${where.length}` : undefined };
  });
}

/** The references a re-roll can send: the studio's reference set and any image edited in the studio. */
export function refItems(data: Data, ov: Overrides, variant: Variant): PickItem[] {
  const out: PickItem[] = Object.entries(data.refs).map(([k, f]) => ({ key: k, label: k.replace(/^file:/, ''), thumb: abs(`thumbs/refs/${f.replace(/\.jpg$/, '')}.jpg`), text: sceneOf(data.variants[variant][k]?.prompt) }));
  for (const [n, m] of Object.entries(ov.media)) if (!data.refs[n]) out.push({ key: n, label: n, thumb: workerImg(variant, n, m.v), text: sceneOf(m.prompt), badge: 'edited' });
  return out.sort((a, b) => a.label.localeCompare(b.label));
}
