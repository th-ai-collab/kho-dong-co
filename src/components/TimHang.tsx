import type { Kho } from '../data/types';
import { pallet, timKiem, type KetQua } from '../lib/kho';
import { tenMa } from '../lib/ma';

type Props = {
  kho: Kho; sanSang: boolean; tim: string; setTim: (s: string) => void;
  onMa: (sku: string) => void; onCho: (id: string) => void;
};

export function TimHang({ kho, sanSang, tim, setTim, onMa, onCho }: Props) {
  const kq = timKiem(kho, tim);
  const mo = (k?: KetQua) => k && ('slot' in k ? onCho(k.slot.id) : onMa(k.sku));
  const dong = (k: KetQua): [string, string, string] => {
    if (!('slot' in k)) return [k.sku, tenMa(k.sku, kho.motors[k.sku]), k.ton ? `${k.ton} cái` : 'Hết'];
    const h = pallet(kho, k.slot.id);
    return [k.slot.id, h?.sku ?? 'Chỗ này đang trống', h ? `${h.qty} cái` : ''];
  };
  return (
    <>
      <label htmlFor="q" style={{ marginTop: 0 }}>Cần lấy động cơ nào?</label>
      <input id="q" type="search" autoComplete="off" placeholder="GH28 0,4kw 1/30, hoặc quét tem vị trí" value={tim}
        onChange={(e) => setTim(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); mo(kq[0]); } }} />
      <ul className="list" id="res">
        {kq.map((k) => { const [ten, phu, sl] = dong(k); return <li key={ten}><button onClick={() => mo(k)}><span><b>{ten}</b><small>{phu}</small></span><strong className={sl === 'Hết' ? 'het' : ''}>{sl}</strong></button></li>; })}
        {!kq.length && <li className="mut">{!sanSang ? 'Đang tải…' : Object.keys(kho.motors).length ? 'Không thấy mã nào khớp. Thử gõ ít chữ hơn, ví dụ “GH28 0,4kw”.' : 'Chưa có mã động cơ. Vào “Nhập” để thêm.'}</li>}
      </ul>
    </>
  );
}
