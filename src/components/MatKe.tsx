import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Ke, Kho } from '../data/types';
import { dangGiu, dungKhu, pallet } from '../lib/kho';
import { nhomCua } from '../lib/ma';
import { oSo } from '../lib/soDo';

type Props = {
  kho: Kho;
  /** Nhóm đang xem: hàng thuộc nhóm này được làm đậm. */
  nhom: string | null;
  /** Chế độ chia khu: các khu đang chọn; bấm vào cả tầng. */
  khu?: string[] | null; onKhu?: (x: string) => void;
  /** Chế độ xếp pallet: bấm hoặc kéo từng chỗ. */
  chon?: string | null; onCho?: (id: string) => void; onKeo?: (tu: string, den: string) => void;
};
const xuong = (n: number) => Array.from({ length: n }, (_, i) => n - i);
const len = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Nhìn thẳng vào mặt trước từng kệ: mỗi ô vuông là một chỗ pallet, ghi nhóm hàng đang nằm đó. */
export function MatKe({ kho, nhom, khu, onKhu, chon, onCho, onKeo }: Props) {
  const bong = useRef<HTMLDivElement>(null);
  const [keo, setKeo] = useState<{ id: string; x: number; y: number; bay: boolean } | null>(null);
  const vuaKeo = useRef(false);
  const den = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cho]')?.dataset.cho;

  useEffect(() => {
    if (!keo) return;
    const di = (e: globalThis.PointerEvent) => {
      if (!keo.bay && Math.hypot(e.clientX - keo.x, e.clientY - keo.y) > 6) setKeo({ ...keo, bay: true });
      if (bong.current) bong.current.style.transform = `translate(${e.clientX + 10}px,${e.clientY + 10}px)`;
    };
    const tha = (e: globalThis.PointerEvent) => {
      setKeo(null);
      if (!keo.bay) return;
      vuaKeo.current = true;
      setTimeout(() => { vuaKeo.current = false; });
      const d = den(e.clientX, e.clientY);
      if (d && d !== keo.id && !pallet(kho, d)) onKeo?.(keo.id, d);
    };
    const bo = () => setKeo(null);
    addEventListener('pointermove', di); addEventListener('pointerup', tha); addEventListener('pointercancel', bo);
    return () => { removeEventListener('pointermove', di); removeEventListener('pointerup', tha); removeEventListener('pointercancel', bo); };
  }, [keo, kho, onKeo]);

  // Kéo chỉ bằng chuột; trên điện thoại vuốt là cuộn, nên dùng cách bấm rồi bấm.
  const nam = (id: string) => (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0 && pallet(kho, id) && !dangGiu(kho, id)) { e.preventDefault(); setKeo({ id, x: e.clientX, y: e.clientY, bay: false }); } };
  const nguon = keo?.bay ? keo.id : chon, skuNguon = pallet(kho, nguon)?.sku;

  const cho = (k: Ke, t: number, o: number, b: 'T' | 'P') => {
    const id = `${k.ma}-${oSo(o)}-${t}${b}`, h = pallet(kho, id), n = h && nhomCua(h.sku), s = { ke: k.ma, tang: t };
    const lop = ['cho', h ? 'co' : '', nhom && n === nhom ? 'dam' : '', h && !dungKhu(kho, h.sku, s) ? 'lac' : '', id === nguon ? 'chon' : '', !h && skuNguon && kho.khu[nhomCua(skuNguon)] && dungKhu(kho, skuNguon, s) ? 'hop' : ''].filter(Boolean).join(' ');
    const ten = `${id}: ${h ? `${h.sku}, ${h.qty} cái` : 'trống'}`;
    return onCho
      ? <button key={id} className={lop} data-cho={id} title={ten} aria-label={ten} onPointerDown={nam(id)} onClick={() => { if (!vuaKeo.current) onCho(id); }}>{n}</button>
      : <span key={id} className={lop}>{n}</span>;
  };
  return (
    <div id="matke" className={keo?.bay ? 'keo' : ''}>
      {kho.layout.ke.map((k) => (
        <section key={k.ma} aria-label={`Kệ ${k.ma}`}>
          <h3>Kệ {k.ma}</h3>
          <div className="khung">
            {xuong(k.tang).map((t) => {
              const o = len(k.o).map((i) => <span className="o" key={i}>{cho(k, t, i, 'T')}{cho(k, t, i, 'P')}</span>), x = k.ma + t;
              return onKhu ? <button key={t} className="tang" data-khu={x} aria-pressed={!!khu?.includes(x)} onClick={() => onKhu(x)}><b>Tầng {t}</b>{o}</button> : <div key={t} className="tang"><b>Tầng {t}</b>{o}</div>;
            })}
            <div className="tang so"><b />{len(k.o).map((i) => <span className="o" key={i}>{oSo(i)}</span>)}</div>
          </div>
        </section>
      ))}
      {keo?.bay && <div id="bong" ref={bong} style={{ transform: `translate(${keo.x + 10}px,${keo.y + 10}px)` }}>{pallet(kho, keo.id)?.sku}</div>}
    </div>
  );
}
