import { useState, type ReactNode } from 'react';
import { soDo, type Slot } from '../lib/soDo';
import type { Kho, Motor } from '../data/types';
import { pallet, tongTon, viTriCua } from '../lib/kho';
import { BienViTri } from './BienViTri';
import { Icon } from './Icon';
import { ngay } from '../lib/ngay';
import { tenMa } from '../lib/ma';

type Bao = (t: string) => void;
type Props = {
  kho: Kho; sku: string | null; chon: string | null; trong: Slot[]; bao: Bao;
  onQuayLai: () => void; onXemCho: (id: string) => void; onNhapVao: () => void;
  onLay: (id: string, n: number) => Promise<void>;
  onChuyen: (id: string, den: string) => Promise<void>; onKiemKe: (id: string, n: number) => Promise<void>;
  onLuuMa: (m: Motor, xong: string) => Promise<boolean>;
};

export function ChiTiet(p: Props) {
  const { kho, sku, chon, trong, bao } = p;
  const slot = chon ? soDo(kho.layout).slot[chon] : undefined, hang = pallet(kho, chon);
  const ds = sku ? viTriCua(kho, sku) : [], tong = sku ? tongTon(kho, sku) : 0, motor = sku ? kho.motors[sku] : undefined, min = motor?.min ?? 0;
  return (
    <div id="det">
      <div className="dau"><button id="back" aria-label="Tìm mã khác" onClick={p.onQuayLai}><Icon ten="lui" /></button><h2>{sku ?? chon}</h2></div>
      {sku && <>
        <p className="mut">{tenMa(sku, motor)}. Tổng tồn {tong} cái.</p>
        {tong < min && <p className="warn">Dưới mức tối thiểu {min} cái</p>}
      </>}
      {slot && <>
        <BienViTri slot={slot} />
        <p className="mut">Cách bàn kho khoảng {slot.met} m.{hang && ` Trên kệ có ${hang.qty} cái, nhập ${ngay(hang.in)}.`}</p>
      </>}
      {slot && hang ? <FormLay key={slot.id} coSan={hang.qty} onLay={(n) => p.onLay(slot.id, n)} bao={bao} />
        : slot ? <><p>Vị trí này đang trống.</p><button id="putHere" onClick={p.onNhapVao}>Nhập hàng vào đây</button></>
        : <p>Mã này đã hết hàng trong kho.</p>}
      {ds.length > 1 && <>
        <h3>Tất cả vị trí có mã này</h3>
        <p className="mut" style={{ margin: 0 }}>Hàng nhập trước xếp trên, nên lấy trước.</p>
        <ul className="list">
          {ds.map((s) => {
            const h = pallet(kho, s.id)!;
            return <li key={s.id}><button aria-current={s.id === chon} onClick={() => p.onXemCho(s.id)}><span><b>{s.id}</b><small>Nhập {ngay(h.in)}, cách {s.met} m</small></span><strong>{h.qty} cái</strong></button></li>;
          })}
        </ul>
      </>}
      {sku && (
        <details>
          <summary>Chuyển chỗ, kiểm kê, mức tối thiểu</summary>
          {slot && hang && <>
            <MotDong key={'mv' + slot.id} id="mv" nhan="Chuyển pallet này đến" nut="Chuyển" dau={trong[0]?.id ?? ''} chon={trong.map((s) => s.id)} onLuu={(v) => p.onChuyen(slot.id, v)} />
            <MotDong key={`ct${slot.id}:${hang.qty}`} id="ct" nhan="Số đếm thực tế trên kệ" nut="Lưu kiểm kê" dau={String(hang.qty)}
              onLuu={async (v) => { const n = Math.floor(+v); if (v === '' || !(n >= 0)) return bao('Nhập số đếm được, từ 0 trở lên.'); await p.onKiemKe(slot.id, n); }} />
          </>}
          <MotDong key={`mn${sku}:${min}`} id="mn" nhan="Báo sắp hết khi tổng tồn dưới" nut="Lưu mức" dau={String(min)}
            onLuu={async (v) => { const n = Math.max(0, Math.floor(+v) || 0); await p.onLuuMa({ ...motor, sku, min: n }, n ? `Sẽ báo khi còn dưới ${n} cái.` : 'Đã tắt báo sắp hết cho mã này.'); }} />
        </details>
      )}
    </div>
  );
}

function MotDong({ id, nhan, nut, dau, chon, onLuu }: { id: string; nhan: ReactNode; nut: string; dau: string; chon?: string[]; onLuu: (v: string) => Promise<void> }) {
  const [v, setV] = useState(dau);
  const [ban, setBan] = useState(false);
  const gt = chon && !chon.includes(v) ? (chon[0] ?? '') : v;
  return (
    <>
      <label htmlFor={id}>{nhan}</label>
      <div className="row">
        {chon ? <select id={id} value={gt} onChange={(e) => setV(e.target.value)}>{chon.map((c) => <option key={c}>{c}</option>)}</select>
          : <input id={id} type="number" inputMode="numeric" min={0} max={999} value={v} onChange={(e) => setV(e.target.value)} />}
        <button id={id + 'Ok'} disabled={ban} onClick={async () => { setBan(true); await onLuu(gt); setBan(false); }}>{nut}</button>
      </div>
    </>
  );
}

function FormLay({ coSan, onLay, bao }: { coSan: number; onLay: (n: number) => Promise<void>; bao: Bao }) {
  const [sl, setSl] = useState('1');
  const [ban, setBan] = useState(false);
  const them = (d: number) => setSl(String(Math.min(coSan, Math.max(1, (+sl || 0) + d))));
  async function lay() {
    const n = Math.floor(+sl);
    if (!(n > 0)) return bao('Nhập số lượng từ 1 trở lên.');
    setBan(true);
    await onLay(n);
    setBan(false);
    if (n <= coSan) setSl('1');
  }
  return (
    <>
      <label htmlFor="take">Số lượng lấy</label>
      <div className="qty">
        <button aria-label="Bớt một" onClick={() => them(-1)}>−</button>
        <input id="take" type="number" inputMode="numeric" min={1} max={coSan} value={sl} onChange={(e) => setSl(e.target.value)} />
        <button aria-label="Thêm một" onClick={() => them(1)}>+</button>
        <button style={{ flexBasis: 76, fontSize: 16 }} onClick={() => setSl(String(coSan))}>Hết</button>
      </div>
      <button className="go" id="ok" disabled={ban} onClick={lay}>Đã lấy hàng</button>
    </>
  );
}
