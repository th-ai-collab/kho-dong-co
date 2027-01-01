import { useState } from 'react';
import type { Kho, Motor, NhanV, Pallet } from '../data/types';
import { palletDungKhu } from '../lib/kho';
import { gomNhan, nhomCua, tachMa } from '../lib/ma';
import { soDo } from '../lib/soDo';
import { ChonV } from './ChonV';
import { GhiTiSo, ThemMa, type SoGhi } from './GhiTiSo';

type Mon = { sku: string; n: number };
type Props = {
  kho: Kho; loc: string; pal: Pallet | null; ban: boolean; bao: (t: string) => void;
  onLuu: (than: { v: NhanV; cu: Mon[]; hang: Mon[] }) => Promise<void>; onDoiCho: () => void; onDong: () => void;
  onLuuMa: (m: Motor & { moi?: boolean }, xong: string) => Promise<boolean>;
};

/** Ghi số lượng hàng ở một vị trí. Chỗ nào trên kệ cũng có sẵn, không phải tạo pallet. */
export function GhiHang({ kho, loc, pal, ban, bao, onLuu, onDoiCho, onDong, onLuuMa }: Props) {
  const dau = pal?.hang[0].sku;
  const [dong, setDong] = useState(dau ? nhomCua(dau) : ''), [nhan, setNhan] = useState(dau ? tachMa(dau).nhan : '');
  const [v, setV] = useState<NhanV | null>(pal?.v ?? null);
  const [sl, setSl] = useState<SoGhi>(() => Object.fromEntries((pal?.hang ?? []).map((h) => [h.sku, String(h.qty)])));
  const cu = (pal?.hang ?? []).map((h) => ({ sku: h.sku, n: h.qty }));
  const hang = Object.entries(sl).flatMap(([sku, x]) => { const n = Math.floor(+x); return n > 0 ? [{ sku, n }] : []; }), tong = hang.reduce((t, h) => t + h.n, 0);
  const moi: Pallet = { v: v ?? '', hang: hang.map((h) => ({ sku: h.sku, qty: h.n, in: '' })) }, slot = soDo(kho.layout).slot[loc];
  const doi = v !== (pal?.v ?? null) || hang.length !== cu.length || hang.some((h) => !cu.some((c) => c.sku === h.sku && c.n === h.n));
  /** Hàng loại khác ở cùng chỗ, đang không hiện trong các ô số bên dưới. */
  const khac = gomNhan(hang).filter(([n]) => n !== nhan);
  const luu = () => (tong && v === null ? bao('Chọn V1, V2 hoặc Không ghi.') : void onLuu({ v: v ?? '', cu, hang }));
  return (
    <>
      <div className="row" style={{ margin: '8px 0 14px' }}><button id="boChon" onClick={onDong}>Chọn chỗ khác</button>{pal && <button id="doiCho" onClick={onDoiCho}>Chuyển hàng đi</button>}</div>
      {!tong && <p className="mut">Chưa có hàng. Chọn dòng, công suất rồi ghi số.</p>}
      {khac.length > 0 && <p id="khac">Cũng ở đây: {khac.map(([n, ds]) => `${n} (${ds.reduce((t, h) => t + h.n, 0)} cái)`).join(', ')}.</p>}
      {slot && !palletDungKhu(kho, moi, slot) && <p className="canhbao">Có hàng nằm ngoài khu quy định.</p>}
      <GhiTiSo kho={kho} dong={dong} nhan={nhan} onChon={(d, n) => { setDong(d); setNhan(n); }} sl={sl} onSl={setSl} />
      <div className="lb">Nhãn V ghi trên thanh kệ</div>
      <ChonV v={v} onV={setV} />
      <div className="dock"><button className="go" id="luuHang" disabled={ban || !doi} onClick={luu}>{tong || !pal ? `Lưu ${tong} cái ở ${loc}` : `Để trống ${loc}`}</button></div>
      <ThemMa onLuuMa={onLuuMa} onXong={(sku) => { setDong(nhomCua(sku)); setNhan(tachMa(sku).nhan); }} />
    </>
  );
}
