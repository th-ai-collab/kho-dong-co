import type { Kho } from '../data/types';
import { pallet, timKiem, tongPallet } from '../lib/kho';
import { gomNhan, nhomCua, tachMa } from '../lib/ma';
import { ChonDong } from './ChonDong';

type Props = {
  kho: Kho; sanSang: boolean; tim: string; setTim: (s: string) => void; dong: string; setDong: (d: string) => void;
  onMa: (sku: string) => void; onCho: (id: string) => void;
};

/** Kết quả gom như nhãn thanh kệ: mỗi dòng một dòng hàng và công suất, bấm thẳng vào tỉ số. */
export function TimHang({ kho, sanSang, tim, setTim, dong, setDong, onMa, onCho }: Props) {
  const kq = timKiem(kho, tim), cho = kq[0] && 'slot' in kq[0] ? kq[0].slot : null;
  const ma = kq.flatMap((k) => ('sku' in k && (!dong || nhomCua(k.sku) === dong) ? [k] : []));
  const h = cho && pallet(kho, cho.id);
  return (
    <>
      <label htmlFor="q" style={{ marginTop: 0 }}>Cần lấy động cơ nào?</label>
      <input id="q" type="search" autoComplete="off" placeholder="GV32-1,5-40, hoặc quét tem vị trí" value={tim}
        onChange={(e) => setTim(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (cho) onCho(cho.id); else if (ma[0]) onMa(ma[0].sku); }} />
      <ChonDong kho={kho} dong={dong} onDong={setDong} />
      <div id="res">
        {cho && <ul className="list"><li><button onClick={() => onCho(cho.id)}><span><b>{cho.id}</b><small>{h ? [...new Set(h.hang.map((x) => tachMa(x.sku).nhan))].join(', ') : 'Chỗ này đang trống'}</small></span><strong>{h && `${tongPallet(h)} cái`}</strong></button></li></ul>}
        {gomNhan(ma).map(([nhan, ds]) => (
          <section key={nhan} className="nhomma" aria-label={nhan}>
            <h3>{nhan}{tachMa(ds[0].sku).tiSo && <small> kW</small>}</h3>
            <div>{ds.map((m) => <button key={m.sku} className={m.ton ? '' : 'het'} aria-label={`${m.sku}, ${m.ton ? `${m.ton} cái` : 'hết hàng'}`} onClick={() => onMa(m.sku)}><b>{tachMa(m.sku).tiSo || 'Xem'}</b><small>{m.ton ? `${m.ton} cái` : 'Hết'}</small></button>)}</div>
          </section>
        ))}
        {!cho && !ma.length && <p className="mut">{!sanSang ? 'Đang tải…' : Object.keys(kho.motors).length ? 'Không thấy mã nào khớp. Thử gõ ít chữ hơn hoặc bỏ chọn dòng ở trên.' : 'Chưa có mã động cơ. Vào “Nhập” để thêm.'}</p>}
      </div>
    </>
  );
}
