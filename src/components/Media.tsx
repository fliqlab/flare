import { useEffect, useState } from 'react';
import { avatarCode } from '../game/avatar';
import { mediaOverride } from '../live/overrides';
import { useGame } from '../state/store';

const BASE = import.meta.env.BASE_URL;
/** A media code ("D01.4.2", "ITEM.HC01") or a full URL (live renders). */
export const mediaUrl = (code: string) => {
  if (/^(https?:|data:|blob:)/.test(code)) return code;
  const file = avatarCode(code);
  return mediaOverride(file) ?? `${BASE}media/${file}.webp`;
};

export function Img({ code, className = '', push = false, alt = '', label }: { code: string | null; className?: string; push?: boolean; alt?: string; label?: string }) {
  const [failed, setFailed] = useState(false);
  const avatar = useGame((s) => s.save.avatar); // re-resolve per-avatar images when she changes her look
  useEffect(() => setFailed(false), [code, avatar]);
  if (!code) return <div className={`shot-ph empty ${className}`} />;
  if (failed) {
    return <div className={`shot-ph ${className}`}><b>{label ?? 'Flare'}</b><span>{code}</span></div>;
  }
  return <img className={`shot ${push ? 'push' : ''} ${className}`} src={mediaUrl(code)} alt={alt} onError={() => setFailed(true)} draggable={false} />;
}

/** Full-bleed background that crossfades whenever the image changes. */
export function Backdrop({ code, push = true, vignette = true }: { code: string | null; push?: boolean; vignette?: boolean }) {
  const [layers, setLayers] = useState<{ code: string | null; key: number }[]>([{ code, key: 0 }]);
  useEffect(() => {
    setLayers((l) => (l[l.length - 1]?.code === code ? l : [...l.slice(-1), { code, key: Date.now() }]));
  }, [code]);
  useEffect(() => {
    if (layers.length < 2) return;
    const t = setTimeout(() => setLayers((l) => l.slice(-1)), 900);
    return () => clearTimeout(t);
  }, [layers]);
  return (
    <div className="shot-layer">
      {layers.map((l, i) => (
        <div key={l.key} style={{ position: 'absolute', inset: 0, animation: i > 0 ? 'fadeIn .8s ease both' : undefined }}>
          <Img code={l.code} push={push} />
        </div>
      ))}
      {vignette && <div className="vignette" />}
    </div>
  );
}
