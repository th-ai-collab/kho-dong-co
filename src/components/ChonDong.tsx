import type { Kho } from '../data/types';
import { docMa, nhomCua } from '../lib/ma';

const TEN = { GH: 'Chân đế', GV: 'Mặt bích' };

/** Chọn dòng và cỡ trục bằng một lần bấm, dùng chung cho Tra hàng và Nhập. Bấm lại để bỏ chọn. */
export function ChonDong({ kho, dong, onDong }: { kho: Kho; dong: string; onDong: (d: string) => void }) {
  const ds = [...new Set(Object.keys(kho.motors).map(nhomCua))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  const nut = (d: string, chu: string) => <button key={d} aria-pressed={d === dong} aria-label={d} onClick={() => onDong(d === dong ? '' : d)} type="button">{chu}</button>;
  return (
    <div id="dong">
      {(['GH', 'GV'] as const).map((g) => { const o = ds.filter((d) => d.startsWith(g)); return o.length > 0 && <div key={g} role="group" aria-label={`${g} ${TEN[g]}`}><span><b>{g}</b><small>{TEN[g]}</small></span>{o.map((d) => nut(d, d.slice(2)))}</div>; })}
      {Object.keys(kho.motors).some((s) => !docMa(s).dong) && <div><span><b>Khác</b></span>{nut('Khác', 'Mã khác')}</div>}
    </div>
  );
}
