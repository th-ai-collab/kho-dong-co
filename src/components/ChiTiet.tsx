import { useState } from 'react';
import { soDo, type Slot } from '../lib/soDo';
import type { Kho, Motor, NhanV, Pallet } from '../data/types';
import { hangO, pallet, tongTon, viTriCua } from '../lib/kho';
import { BienViTri } from './BienViTri';
import { ChonV } from './ChonV';
import { Icon } from './Icon';
import { NhanKe } from './NhanKe';
import { OSo } from './NhapHang';
import { ngay } from '../lib/ngay';
import { gomNhan, tachMa, tenMa } from '../lib/ma';

type Bao = (t: string) => void;
type Props = {
  kho: Kho; sku: string | null; chon: string | null; trong: Slot[]; bao: Bao;
  onQuayLai: () => void; onXemCho: (id: string) => void; onChonMa: (sku: string) => void; onNhapVao: () => void;
  onLay: (id: string, sku: string, n: number) => Promise<void>;
  onChuyen: (id: string, den: string) => Promise<void>; onKiemKe: (id: string, v: NhanV, hang: { sku: string; n: number }[]) => Promise<void>;
  onLuuMa: (m: Motor, xong: string) => Promise<boolean>;
};

export function ChiTiet(p: Props) {
  const { kho, sku, chon, trong, bao } = p;
  const slot = chon ? soDo(kho.layout).slot[chon] : undefined, pal = pallet(kho, chon), hang = hangO(kho, chon, sku);
  const ds = sku ? viTriCua(kho, sku) : [], tong = sku ? tongTon(kho, sku) : 0, motor = sku ? kho.motors[sku] : undefined, min = motor?.min ?? 0;
  const nhanV = [...new Set(ds.map((s) => pallet(kho, s.id)!.v))].sort(), tongV = (v: NhanV) => ds.reduce((n, s) => n + (pallet(kho, s.id)!.v === v ? hangO(kho, s.id, sku)!.qty : 0), 0);
  return (
    <div id="det">
      <div className="dau"><button id="back" aria-label="Tìm mã khác" onClick={p.onQuayLai}><Icon ten="lui" /></button><h2>{sku ?? chon}</h2></div>
      {sku && <>
        <p className="mut">{tenMa(sku, motor)}. Tổng tồn {tong} cái.</p>
        {tong < min && <p className="warn">Dưới mức tối thiểu {min} cái</p>}
      </>}
      {nhanV.length > 1 && <div className="doan" id="locV" role="group" aria-label="Nhãn V">{nhanV.map((v) => <button key={v} aria-pressed={pal?.v === v} onClick={() => p.onXemCho(ds.find((s) => pallet(kho, s.id)!.v === v)!.id)}>{v || 'Không ghi V'}<small>{tongV(v)} cái</small></button>)}</div>}
      {slot && <>
        <BienViTri kho={kho} slot={slot} />
        {pal && !hang && <NhanKe pallet={pal} sku={sku} onSku={p.onChonMa} />}
        <p className="mut">{hang && <><b>Ở đây có {hang.qty} cái</b>, nhập {ngay(hang.in)}. </>}Cách bàn kho khoảng {slot.met} m.</p>
      </>}
      {slot && hang ? <FormLay key={slot.id + sku} coSan={hang.qty} onLay={(n) => p.onLay(slot.id, hang.sku, n)} bao={bao} />
        : slot && pal ? <p><b>Bấm vào tỉ số cần lấy trên nhãn cam.</b></p>
        : slot ? <><p>Vị trí này đang trống.</p><button id="putHere" onClick={p.onNhapVao}>Nhập hàng vào đây</button></>
        : <p>Mã này đã hết hàng trong kho.</p>}
      {ds.length > 1 && <>
        <h3>Tất cả vị trí có mã này</h3>
        <p className="mut" style={{ margin: 0 }}>Hàng nhập trước xếp trên, nên lấy trước.</p>
        <ul className="list">
          {ds.map((s) => {
            const h = hangO(kho, s.id, sku)!, v = pallet(kho, s.id)!.v;
            return <li key={s.id}><button aria-current={s.id === chon} onClick={() => p.onXemCho(s.id)}><span><b>{s.id}{v && ` (${v})`}</b><small>Nhập {ngay(h.in)}, cách {s.met} m</small></span><strong>{h.qty} cái</strong></button></li>;
          })}
        </ul>
      </>}
      {(sku || pal) && (
        <details>
          <summary>{pal ? 'Chuyển chỗ, kiểm kê, mức tối thiểu' : 'Mức tối thiểu'}</summary>
          {slot && pal && <>
            <MotDong key={'mv' + slot.id} id="mv" nhan="Chuyển cả pallet này đến" nut="Chuyển" dau={trong[0]?.id ?? ''} chon={trong.map((s) => s.id)} onLuu={(v) => p.onChuyen(slot.id, v)} />
            <FormDem key={slot.id + JSON.stringify(pal)} pal={pal} onLuu={(v, ds) => p.onKiemKe(slot.id, v, ds)} bao={bao} />
          </>}
          {sku && <MotDong key={`mn${sku}:${min}`} id="mn" nhan={`Báo sắp hết khi tổng ${sku} dưới`} nut="Lưu mức" dau={String(min)}
            onLuu={async (v) => { const n = Math.max(0, Math.floor(+v) || 0); await p.onLuuMa({ ...motor, sku, min: n }, n ? `Sẽ báo khi còn dưới ${n} cái.` : 'Đã tắt báo sắp hết cho mã này.'); }} />}
        </details>
      )}
    </div>
  );
}

/** Kiểm kê cả pallet một lần, cùng dạng ô với màn Nhập. */
function FormDem({ pal, onLuu, bao }: { pal: Pallet; onLuu: (v: NhanV, ds: { sku: string; n: number }[]) => Promise<void>; bao: Bao }) {
  const [v, setV] = useState(pal.v);
  const [dem, setDem] = useState(() => Object.fromEntries(pal.hang.map((h) => [h.sku, String(h.qty)])));
  const [ban, setBan] = useState(false);
  const nhom = gomNhan(pal.hang);
  async function luu() {
    const ds = pal.hang.map(({ sku }) => ({ sku, n: dem[sku] === '' ? -1 : Math.floor(+dem[sku]) }));
    if (ds.some((x) => !(x.n >= 0))) return bao('Nhập số đếm được cho mọi mã, từ 0 trở lên.');
    setBan(true);
    await onLuu(v, ds);
    setBan(false);
  }
  return (
    <>
      {nhom.map(([nhan, ds]) => <div key={nhan}><div className="lb">Số đếm thực tế {nhan}</div><div className="dem">{ds.map(({ sku }) => <OSo key={sku} id={'ct-' + sku} nhan={tachMa(sku).tiSo || 'Số cái'} ten={sku} v={dem[sku]} onV={(x) => setDem({ ...dem, [sku]: x })} />)}</div></div>)}
      <div className="lb">Nhãn V trên thanh kệ</div>
      <ChonV v={v} onV={setV} />
      <p><button id="ctOk" disabled={ban} onClick={luu}>Lưu kiểm kê</button></p>
    </>
  );
}

function MotDong({ id, nhan, nut, dau, chon, onLuu }: { id: string; nhan: string; nut: string; dau: string; chon?: string[]; onLuu: (v: string) => Promise<void> }) {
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
    <div className="dock lay">
      <div className="qty">
        <button aria-label="Bớt một" onClick={() => them(-1)}>−</button>
        <input id="take" type="number" inputMode="numeric" aria-label="Số lượng lấy" min={1} max={coSan} value={sl} onChange={(e) => setSl(e.target.value)} />
        <button aria-label="Thêm một" onClick={() => them(1)}>+</button>
      </div>
      <button onClick={() => setSl(String(coSan))}>Hết</button>
      <button className="go" id="ok" disabled={ban} onClick={lay}>Đã lấy{Math.floor(+sl) > 0 && ` ${Math.floor(+sl)}`}</button>
    </div>
  );
}
