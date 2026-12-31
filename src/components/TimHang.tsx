import type { DongPhieu, Kho } from '../data/types';
import { Icon } from './Icon';
import { conLay, pallet, timKiem, type KetQua } from '../lib/kho';
import { tenMa } from '../lib/ma';

type Props = {
  kho: Kho; sanSang: boolean; ban: boolean; tim: string; setTim: (s: string) => void; phieu: DongPhieu[];
  onMa: (sku: string) => void; onCho: (id: string) => void; onBoDong: (sku: string) => void; onBatDau: () => void;
};

export function TimHang({ kho, sanSang, ban, tim, setTim, phieu, onMa, onCho, onBoDong, onBatDau }: Props) {
  const kq = timKiem(kho, tim);
  const mo = (k?: KetQua) => k && ('slot' in k ? onCho(k.slot.id) : onMa(k.sku));
  const dong = (k: KetQua): [string, string, string] => {
    if (!('slot' in k)) return [k.sku, tenMa(k.sku, kho.motors[k.sku]), k.ton ? `${k.ton} cái` : 'Hết'];
    const h = pallet(kho, k.slot.id);
    return [k.slot.id, h?.sku ?? 'Chỗ này đang trống', h ? `${conLay(kho, k.slot.id)} cái` : ''];
  };
  return (
    <>
      <label htmlFor="q" style={{ marginTop: 0 }}>Cần lấy động cơ nào?</label>
      <input id="q" type="search" autoComplete="off" placeholder="GH28 0,4kw 1/30, hoặc quét tem vị trí" value={tim}
        onChange={(e) => setTim(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); mo(kq[0]); } }} />
      {phieu.length > 0 && (
        <div className="cart">
          <h3>Đơn đang soạn</h3>
          <ul className="list" style={{ margin: '4px 0 8px' }}>
            {phieu.map((d) => <li key={d.sku}><span><b>{d.sku}</b></span><strong>{d.n} cái</strong><button aria-label={`Bỏ ${d.sku} khỏi đơn`} onClick={() => onBoDong(d.sku)}><Icon ten="dong" co={18} /></button></li>)}
          </ul>
          <button className="go" id="start" disabled={!sanSang || ban} onClick={onBatDau}>Tạo đơn và đi lấy</button>
        </div>
      )}
      <ul className="list" id="res">
        {kq.map((k) => { const [ten, phu, sl] = dong(k); return <li key={ten}><button onClick={() => mo(k)}><span><b>{ten}</b><small>{phu}</small></span><strong className={sl === 'Hết' ? 'het' : ''}>{sl}</strong></button></li>; })}
        {!kq.length && <li className="mut">{!sanSang ? 'Đang tải…' : Object.keys(kho.motors).length ? 'Không thấy mã nào khớp. Thử gõ ít chữ hơn, ví dụ “GH28 0,4kw”.' : 'Chưa có mã động cơ. Vào “Nhập” để thêm.'}</li>}
      </ul>
    </>
  );
}
