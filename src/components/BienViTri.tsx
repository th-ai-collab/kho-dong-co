import type { Kho } from '../data/types';
import { pallet, tongPallet } from '../lib/kho';
import { moTa, oSo, type Slot } from '../lib/soDo';

/** Biển vàng chỉ kệ, ô, tầng cần tới. Pallet nào trong ô thì xem chỗ tô vàng trên hình nhìn thẳng vào ô kệ: trụ xanh, thanh cam, thùng gỗ như kho thật. */
export function BienViTri({ kho, slot }: { kho: Kho; slot: Slot }) {
  const phan = [['Kệ', slot.ke], ['Ô', oSo(slot.o)], ['Tầng', slot.tang]];
  const T = 30, cao = slot.soTang * T;
  return (
    <div className="bien" role="group" aria-label={`${slot.id}: ${moTa(slot)}`} data-loc={slot.id}>
      <div className="phan" aria-hidden="true">{phan.map(([t, v]) => <div key={t}><span>{t}</span><b>{v}</b></div>)}</div>
      <svg className="mat" viewBox={`0 0 104 ${cao + 4}`} aria-hidden="true">
        {Array.from({ length: slot.soTang }, (_, i) => i + 1).flatMap((t) => (['T', 'P'] as const).map((b) => {
          const day = cao - (t - 1) * T, x = b === 'T' ? 9 : 54, p = pallet(kho, `${slot.ke}-${oSo(slot.o)}-${t}${b}`), dich = t === slot.tang && b === slot.ben;
          // Nhìn từ trước chỉ thấy hàng thùng ngoài, khoảng nửa số thùng.
          const thung = p ? Math.min(6, Math.ceil(tongPallet(p) / 2)) : 0;
          return (
            <g key={t + b}>
              {dich && <rect className="dich" x={x - 1} y={day - T + 5} width={43} height={T - 5} rx={2} />}
              {p && <rect className="pal" x={x + 2} y={day - 4} width={37} height={3} />}
              {Array.from({ length: thung }, (_, i) => <rect key={i} className="thung" x={x + 3 + (i % 3) * 12} y={day - 13 - Math.floor(i / 3) * 9} width={11} height={8} />)}
            </g>
          );
        }))}
        {Array.from({ length: slot.soTang - 1 }, (_, i) => <rect key={i} className="thanh" x={4} y={cao - (i + 1) * T - 0.5} width={96} height={5} />)}
        <rect className="tru" x={2} y={0} width={5} height={cao + 2} /><rect className="tru" x={97} y={0} width={5} height={cao + 2} />
      </svg>
    </div>
  );
}
