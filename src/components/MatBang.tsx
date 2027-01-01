import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { KT } from '../config';
import type { Ke, Layout } from '../data/types';
import { keDai, nuaCo } from '../lib/soDo';

const BUOC = 0.5;
type Props = { layout: Layout; chon: string | null; onChon: (ma: string) => void; onDat: (ma: string, x: number, z: number) => void };

/** Mặt bằng nhìn từ trên xuống, tính bằng mét. Kéo kệ, hoặc chọn kệ rồi dùng phím mũi tên. */
export function MatBang({ layout, chon, onChon, onDat }: Props) {
  const { dai, rong, ban, ke } = layout, svg = useRef<SVGSVGElement>(null), keo = useRef<{ ma: string; dx: number; dz: number } | null>(null);
  const diem = (e: PointerEvent) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
  /** Bám lưới nửa mét và không ra khỏi tường. */
  const dat = (k: Ke, x: number, z: number) => {
    const [a, b] = nuaCo(k), kep = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v / BUOC) * BUOC));
    onDat(k.ma, kep(x, Math.max(0, dai / 2 - a)), kep(z, Math.max(0, rong / 2 - b)));
  };
  const phim = (k: Ke) => (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (d) { e.preventDefault(); onChon(k.ma); dat(k, k.x + d[0] * BUOC, k.z + d[1] * BUOC); }
  };
  return (
    <svg ref={svg} id="matbang" viewBox={`${-dai / 2 - 1} ${-rong / 2 - 1} ${dai + 2} ${rong + 2}`}>
      <defs><pattern id="luoi" width={1} height={1} patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="var(--mark)" strokeOpacity={0.35} strokeWidth={0.04} /></pattern></defs>
      <rect x={-dai / 2} y={-rong / 2} width={dai} height={rong} fill="var(--floor)" />
      <rect x={-dai / 2} y={-rong / 2} width={dai} height={rong} fill="url(#luoi)" stroke="var(--ink)" strokeWidth={0.2} />
      <g transform={`translate(${ban[0]} ${ban[1] + 0.9})`}><rect x={-0.9} y={-0.4} width={1.8} height={0.8} rx={0.15} fill="var(--post)" /><text x={1.3} y={0.4} fontSize={1.1} fontWeight={700} fill="var(--ink)">Bàn kho</text></g>
      {ke.map((k) => {
        const L = keDai(k);
        return (
          <g key={k.ma} id={'mb-' + k.ma} className="ke" transform={`translate(${k.x} ${k.z})`} tabIndex={0} role="button" aria-label={`Kệ ${k.ma}, dùng phím mũi tên để di chuyển`} aria-pressed={k.ma === chon} onKeyDown={phim(k)}
            onPointerDown={(e) => { const p = diem(e); keo.current = { ma: k.ma, dx: p.x - k.x, dz: p.y - k.z }; e.currentTarget.setPointerCapture(e.pointerId); onChon(k.ma); }}
            onPointerMove={(e) => { const d = keo.current; if (d?.ma !== k.ma) return; const p = diem(e); dat(k, p.x - d.dx, p.y - d.dz); }}
            onPointerUp={() => { keo.current = null; }} onPointerCancel={() => { keo.current = null; }}>
            <g transform={`rotate(${-k.goc})`}>
              <rect x={-L / 2 - 0.4} y={-1.1} width={L + 0.8} height={2.6} fill="transparent" />
              <rect x={-L / 2} y={-KT.keSau / 2} width={L} height={KT.keSau} fill={k.ma === chon ? 'var(--blue)' : 'var(--post)'} />
              {Array.from({ length: k.o - 1 }, (_, i) => <path key={i} d={`M${(i + 1) * KT.oRong - L / 2} ${-KT.keSau / 2}v${KT.keSau}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.06} />)}
              <rect x={-L / 2} y={KT.keSau / 2} width={L} height={0.28} fill="var(--beam)" />
              {k.ma === chon && <rect x={-L / 2 - 0.35} y={-KT.keSau / 2 - 0.35} width={L + 0.7} height={KT.keSau + 0.98} fill="none" stroke="var(--chon)" strokeWidth={0.18} strokeDasharray=".6 .35" />}
            </g>
            <rect x={-0.85} y={-0.85} width={1.7} height={1.7} rx={0.3} fill="#fff" /><text y={0.5} fontSize={1.4} fontWeight={700} textAnchor="middle" fill="#12408f">{k.ma}</text>
          </g>
        );
      })}
    </svg>
  );
}
