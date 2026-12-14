import { named } from '../game/avatar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../state/store';
import { audio } from '../audio/audio';
import { itemById, type Item } from '../content';
import { mediaUrl } from './Media';
import { ART } from '../variant';

export const Gem = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><defs><linearGradient id="gg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#7dffc4" /><stop offset=".5" stopColor="#8fd8ff" /><stop offset="1" stopColor="#b48cff" /></linearGradient></defs><path d="M6 3h12l4 6-10 12L2 9z" fill="url(#gg)" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" /><path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth=".8" /></svg>
);
export const Coin = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f1cf8a" stroke="#fff4d6" strokeWidth="1.2" /><path d="M12 6.5 13.6 10l3.8.3-2.9 2.4.9 3.7L12 14.4 8.6 16.4l.9-3.7-2.9-2.4 3.8-.3z" fill="#b8862f" /></svg>
);

export function Stars({ n }: { n: number }) { return <span style={{ letterSpacing: 1 }}>{'★'.repeat(n)}</span>; }

/** Timeline Stability meter (the cracked glass). */
export function StabMeter({ onClick }: { onClick?: () => void }) {
  const s = useGame((x) => x.save);
  if (!s.stabVisible) return null;
  const v = s.stab;
  const col = v > 40 ? '#7dffc4' : v >= 20 ? '#ffcf6b' : '#ff7b7b';
  return (
    <button className="stab" onClick={onClick} aria-label={`Timeline Stability ${v}`}>
      <span style={{ fontSize: 12 }}>⧖</span>
      <span className="bar"><i style={{ width: `${v}%`, background: col }} /></span>
      <span style={{ color: col }}>{v.toFixed(v % 1 ? 1 : 0)}</span>
    </button>
  );
}

/** The Flare logo. Triple-tap opens the dev menu. */
export function Logo({ size = 26 }: { size?: number }) {
  const taps = useRef<number[]>([]);
  const tap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 700), now];
    if (taps.current.length >= 3) { taps.current = []; useGame.getState().set({ devOpen: true }); audio.sfx('rare'); }
  };
  return <button className="logo aurora-text" style={{ fontSize: size }} onClick={tap} aria-label="Flare">FLARE</button>;
}

export function TopBar({ back, title, children }: { back?: () => void; title?: string; children?: ReactNode }) {
  const s = useGame((x) => x.save);
  const set = useGame((x) => x.set);
  return (
    <div className="topbar">
      {back ? <button className="back-btn" onClick={() => { audio.sfx('tap'); back(); }}>‹ {title ?? 'Back'}</button> : <Logo />}
      {children}
      <span className="spacer" />
      <button className="pill" onClick={() => set({ storeOpen: true })}><Coin /> {s.wallet.coins.toLocaleString()}</button>
      <button className="pill" onClick={() => set({ storeOpen: true })}><Gem /> {s.wallet.gems.toLocaleString()} <span className="plus">+</span></button>
      <SoundButton />
    </div>
  );
}

const FLARE_PATH = 'M-4.43 -26.63Q-0.69 -32.99 0.00 -48.00Q0.69 -32.99 4.43 -26.63A27 27 0 0 1 6.10 -26.30Q11.99 -30.75 18.37 -44.35Q13.26 -30.22 14.29 -22.91A27 27 0 0 1 15.70 -21.97Q22.84 -23.82 33.94 -33.94Q23.82 -22.84 21.97 -15.70A27 27 0 0 1 22.91 -14.29Q30.22 -13.26 44.35 -18.37Q30.75 -11.99 26.30 -6.10A27 27 0 0 1 26.63 -4.43Q32.99 -0.69 48.00 -0.00Q32.99 0.69 26.63 4.43A27 27 0 0 1 26.30 6.10Q30.75 11.99 44.35 18.37Q30.22 13.26 22.91 14.29A27 27 0 0 1 21.97 15.70Q23.82 22.84 33.94 33.94Q22.84 23.82 15.70 21.97A27 27 0 0 1 14.29 22.91Q13.26 30.22 18.37 44.35Q11.99 30.75 6.10 26.30A27 27 0 0 1 4.43 26.63Q0.69 32.99 0.00 48.00Q-0.69 32.99 -4.43 26.63A27 27 0 0 1 -6.10 26.30Q-11.99 30.75 -18.37 44.35Q-13.26 30.22 -14.29 22.91A27 27 0 0 1 -15.70 21.97Q-22.84 23.82 -33.94 33.94Q-23.82 22.84 -21.97 15.70A27 27 0 0 1 -22.91 14.29Q-30.22 13.26 -44.35 18.37Q-30.75 11.99 -26.30 6.10A27 27 0 0 1 -26.63 4.43Q-32.99 0.69 -48.00 0.00Q-32.99 -0.69 -26.63 -4.43A27 27 0 0 1 -26.30 -6.10Q-30.75 -11.99 -44.35 -18.37Q-30.22 -13.26 -22.91 -14.29A27 27 0 0 1 -21.97 -15.70Q-23.82 -22.84 -33.94 -33.94Q-22.84 -23.82 -15.70 -21.97A27 27 0 0 1 -14.29 -22.91Q-13.26 -30.22 -18.37 -44.35Q-11.99 -30.75 -6.10 -26.30A27 27 0 0 1 -4.43 -26.63Z';
const EMBERS = Array.from({ length: 12 }, (_, k) => ({ a: (k * 137.5) % 360, delay: -(k * 0.37) % 2.6, dur: 1.5 + ((k * 7) % 5) * 0.22, len: 0.8 + ((k * 3) % 4) * 0.2 }));

/** CGI copy: the Fragment is a small solar flare: a red, yellow and gold sunburst that pulses steadily and
 *  throws off little rays of fire that burn off and vanish. */
function FlareOrb({ style, talking, annoyed, onClick }: { style?: React.CSSProperties; talking?: boolean; annoyed?: boolean; onClick?: () => void }) {
  return (
    <div className={`orb flare ${talking ? 'talk' : ''} ${annoyed ? 'annoyed' : ''}`} style={style} onClick={onClick} role="button" aria-label="The Fragment">
      <div className="flare-glow" />
      {EMBERS.map((e, k) => (
        <span key={k} className="ember" style={{ ['--a' as string]: `${e.a}deg`, ['--len' as string]: e.len, animationDelay: `${e.delay}s`, animationDuration: `${e.dur}s` } as React.CSSProperties} />
      ))}
      <div className="flare-spin"><svg className="flare-burst" viewBox="-50 -50 100 100" aria-hidden>
        <defs>
          <radialGradient id="flareFill" cx="0" cy="0" r="48" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fffbe6" />
            <stop offset="0.32" stopColor="#ffe27a" />
            <stop offset="0.55" stopColor="#ffc53d" />
            <stop offset="0.75" stopColor="#ff8a1f" />
            <stop offset="1" stopColor="#e8301c" />
          </radialGradient>
        </defs>
        <path d={FLARE_PATH} fill="url(#flareFill)" />
        <circle r="17" fill="#fff6cf" opacity="0.85" />
      </svg></div>
    </div>
  );
}

/** The Fragment: a living spark of aurora light. No face, clearly an attitude. */
export function Orb(props: { style?: React.CSSProperties; talking?: boolean; annoyed?: boolean; onClick?: () => void }) {
  if (ART === 'cgi') return <FlareOrb {...props} />;
  const { style, talking, annoyed, onClick } = props;
  return (
    <div className={`orb ${talking ? 'talk' : ''} ${annoyed ? 'annoyed' : ''}`} style={style} onClick={onClick} role="button" aria-label="The Fragment">
      <div className="halo" /><div className="core" />
      {[0, 1, 2].map((k) => <span key={k} className="spark" style={{ animationDelay: `${-k}s`, animationDuration: `${2.6 + k * 0.7}s` }} />)}
    </div>
  );
}

export function Bubble({ style }: { style?: React.CSSProperties }) {
  const b = useGame((x) => x.bubble);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!b) return; setShow(true); const t = setTimeout(() => setShow(false), 5200); return () => clearTimeout(t); }, [b]);
  if (!b || !show) return null;
  return <div key={b.key} className="fragment-bubble" style={style} onClick={() => setShow(false)}>{named(b.text)}</div>;
}

export function Toasts() {
  const toasts = useGame((x) => x.toasts);
  return <div className="toasts">{toasts.map((t) => <div key={t.id} className="toast" style={{ color: t.accent }}>{t.text}</div>)}</div>;
}

export function ItemCard({ item, on, out, hints, onClick }: { item: Item; on?: boolean; out?: boolean; hints?: { taste: boolean; setting: boolean; boost: boolean }; onClick?: () => void; charges?: number | null }) {
  return (
    <button className={`card ${item.rarity} ${on ? 'on' : ''} ${out ? 'out' : ''}`} onClick={onClick}>
      <div className="thumb"><img src={mediaUrl(`ITEM.${item.id}`)} alt="" loading="lazy" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} /></div>
      {hints?.taste && <div className="hints"><span className="hint" title="His style">♥</span></div>}
      <div className="label"><div className="nm">{item.name}</div></div>
    </button>
  );
}

export const itemOf = (id: string) => itemById.get(id)!;

/** Pops up whenever Timeline Stability rises or drops: the number counts to its new value. */
export function StabPop() {
  const pop = useGame((x) => x.stabPop);
  const [v, setV] = useState(0);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!pop) return;
    setShow(true); setV(pop.from);
    const delay = pop.big ? 900 : 300;
    const dur = pop.big ? 1800 : 900;
    let raf = 0; const t0 = performance.now() + delay;
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / dur));
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round((pop.from + (pop.to - pop.from) * e) * 10) / 10);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const hide = setTimeout(() => setShow(false), delay + dur + (pop.big ? 1800 : 1300));
    return () => { cancelAnimationFrame(raf); clearTimeout(hide); };
  }, [pop?.key]);
  if (!pop || !show) return null;
  const drop = pop.to < pop.from;
  const col = v > 40 ? '#7dffc4' : v >= 20 ? '#ffcf6b' : '#ff7b7b';
  const delta = Math.round((pop.to - pop.from) * 10) / 10;
  return (
    <div key={pop.key} className={`stab-pop ${pop.big ? 'big' : ''} ${drop ? 'drop' : 'rise'}`}>
      <div className="lbl">Timeline Stability</div>
      <div className="num" style={{ color: col }}>{v.toFixed(v % 1 ? 1 : 0)}</div>
      <div className="bar"><i style={{ width: `${v}%`, background: col }} /></div>
      {!pop.big && <div className="delta" style={{ color: drop ? 'var(--danger)' : 'var(--ok)' }}>{delta > 0 ? '+' : ''}{delta}</div>}
    </div>
  );
}

/** Sound on/off: a thin white line speaker, with sound waves when on and a slash through it when off. */
export function SoundIcon({ off, size = 20 }: { off: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
      {off ? <path d="M3 3l18 18" /> : <><path d="M15.5 9.2a4 4 0 0 1 0 5.6" /><path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" /></>}
    </svg>
  );
}
export function SoundButton() {
  const [muted, setMuted] = useState(audio.muted);
  return <button className="icon-btn sound-btn" onClick={() => { audio.setMuted(!muted); setMuted(!muted); }} aria-label={muted ? 'Unmute' : 'Mute'}><SoundIcon off={muted} /></button>;
}
