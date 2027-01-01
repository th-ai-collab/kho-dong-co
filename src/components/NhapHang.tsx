import { useEffect, useState, type FormEvent } from 'react';
import type { Kho, Motor, NhanV } from '../data/types';
import { choTrong, dungKhu, pallet, tongPallet } from '../lib/kho';
import { nhomCua, tachMa } from '../lib/ma';
import { homNay } from '../lib/ngay';
import { soDo } from '../lib/soDo';
import { ChonV } from './ChonV';
import { GhiTiSo, maCua, ThemMa } from './GhiTiSo';
import { NhanKe } from './NhanKe';

type Props = {
  kho: Kho; chon: string | null; onChon: (id: string) => void;
  onNhap: (id: string, v: NhanV, hang: { sku: string; n: number }[], trong: boolean) => Promise<boolean>;
  onLuuMa: (m: Motor & { moi?: boolean }, xong: string) => Promise<boolean>; bao: (t: string) => void;
};

/** Cất cả pallet một lần: chọn dòng, công suất, rồi ghi số cho từng tỉ số, như viết nhãn lên thanh kệ. */
export function NhapHang({ kho, chon, onChon, onNhap, onLuuMa, bao }: Props) {
  const [dong, setDong] = useState('');
  const [nhan, setNhan] = useState('');
  const [v, setV] = useState<NhanV | null>(null);
  const [sl, setSl] = useState<Record<string, string>>({});
  const [ban, setBan] = useState(false);

  const ma = maCua(kho, nhan), mau = ma[0];
  const hang = ma.flatMap((sku) => { const n = Math.floor(+(sl[sku] ?? 0)); return n > 0 ? [{ sku, n }] : []; }), tong = hang.reduce((t, h) => t + h.n, 0);

  // Chỗ cất: pallet đang chứa cùng loại và cùng nhãn V, rồi tới chỗ trống đúng khu, gần bàn kho.
  const cung = mau ? soDo(kho.layout).slots.filter((s) => { const p = pallet(kho, s.id); return p && (v === null || p.v === v) && p.hang.some((h) => tachMa(h.sku).nhan === nhan); }) : [];
  const trong = choTrong(kho, mau), co = (id: string | null) => [...cung, ...trong].some((s) => s.id === id);
  const loc = co(chon) ? chon : (trong[0]?.id ?? null);
  useEffect(() => { if (loc && loc !== chon) onChon(loc); });
  const slot = loc ? soDo(kho.layout).slot[loc] : undefined, dangCo = pallet(kho, loc), nhanV = dangCo ? dangCo.v : v;
  const khu = mau && kho.khu[nhomCua(mau)], sai = !!khu && !!slot && !dungKhu(kho, mau, slot);

  const chonNhan = (d: string, n: string) => { setDong(d); setNhan(n); setSl({}); const m = maCua(kho, n)[0], g = m && choTrong(kho, m)[0]; if (g) onChon(g.id); };
  /** Nhãn trên thanh kệ sau khi cất, gồm cả hàng đang có. */
  const sau = { v: nhanV ?? ('' as NhanV), hang: (dangCo?.hang ?? []).map((h) => ({ ...h, qty: h.qty + (hang.find((x) => x.sku === h.sku)?.n ?? 0) })).concat(hang.filter((x) => !dangCo?.hang.some((h) => h.sku === x.sku)).map((x) => ({ sku: x.sku, qty: x.n, in: homNay() }))) };

  async function gui(e: FormEvent) {
    e.preventDefault();
    if (!hang.length) return bao('Ghi số lượng cho ít nhất một tỉ số.');
    if (nhanV === null) return bao('Chọn V1, V2 hoặc Không ghi.');
    if (!loc) return bao('Kho không còn chỗ trống.');
    setBan(true);
    if (await onNhap(loc, nhanV, hang, !dangCo)) setSl({});
    setBan(false);
  }
  return (
    <>
      <form id="fin" onSubmit={gui}>
        <GhiTiSo kho={kho} dong={dong} nhan={nhan} onChon={chonNhan} sl={sl} onSl={setSl} />
        {mau && <>
          <label htmlFor="iloc">Cất vào vị trí</label>
          <select id="iloc" required value={loc ?? ''} onChange={(e) => onChon(e.target.value)}>
            <optgroup label="Chỗ trống">{trong.map((s) => <option key={s.id} value={s.id}>{s.id}, cách {s.met} m{khu && dungKhu(kho, mau, s) ? ', đúng khu' : ''}</option>)}</optgroup>
            {cung.length > 0 && <optgroup label={`Xếp thêm vào pallet ${nhan}`}>{cung.map((s) => { const p = pallet(kho, s.id)!; return <option key={s.id} value={s.id}>{s.id}{p.v && ` (${p.v})`}, đang có {tongPallet(p)} cái</option>; })}</optgroup>}
          </select>
          {khu && <p className={sai ? 'canhbao' : 'mut'} id="khu">{sai ? 'Chỗ này ngoài khu quy định. ' : ''}Nhóm {nhomCua(mau)} xếp ở {khu.map((x) => `kệ ${x[0]} tầng ${x.slice(1)}`).join(', ')}.</p>}
          <div className="lb">Nhãn V ghi trên thanh kệ</div>
          <ChonV v={nhanV} onV={setV} khoa={!!dangCo} />
          {hang.length > 0 && slot && <><div className="lb">Ghi lên thanh kệ như sau</div><NhanKe pallet={sau} ghiTang={slot.tang} /></>}
          <div className="dock"><button className="go" disabled={ban}>{tong ? `Cất ${tong} cái vào ${loc}` : 'Cất vào kho'}</button></div>
        </>}
        {!mau && <p className="mut">{dong ? 'Chọn tiếp công suất.' : 'Bấm dòng ghi trên tem thùng, ví dụ GV32.'} Có thể bấm thẳng vào chỗ trống trong mô hình 3D.</p>}
      </form>
      <ThemMa onLuuMa={onLuuMa} onXong={(sku) => chonNhan(nhomCua(sku), tachMa(sku).nhan)} />
    </>
  );
}
