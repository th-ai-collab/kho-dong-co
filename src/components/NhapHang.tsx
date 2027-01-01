import { useEffect, useState, type FormEvent } from 'react';
import type { Kho, Motor, NhanV } from '../data/types';
import { choTrong, dungKhu, pallet, tongPallet } from '../lib/kho';
import { gomNhan, nhomCua, tachMa } from '../lib/ma';
import { homNay } from '../lib/ngay';
import { soDo } from '../lib/soDo';
import { ChonDong } from './ChonDong';
import { ChonV } from './ChonV';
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

  const cs = gomNhan(Object.values(kho.motors).filter((m) => nhomCua(m.sku) === dong));
  const ma = (cs.find(([n]) => n === nhan)?.[1] ?? []).map((m) => m.sku), mau = ma[0];
  const hang = ma.flatMap((sku) => { const n = Math.floor(+(sl[sku] ?? 0)); return n > 0 ? [{ sku, n }] : []; }), tong = hang.reduce((t, h) => t + h.n, 0);

  // Chỗ cất: pallet đang chứa cùng loại và cùng nhãn V, rồi tới chỗ trống đúng khu, gần bàn kho.
  const cung = mau ? soDo(kho.layout).slots.filter((s) => { const p = pallet(kho, s.id); return p && (v === null || p.v === v) && p.hang.some((h) => tachMa(h.sku).nhan === nhan); }) : [];
  const trong = choTrong(kho, mau), co = (id: string | null) => [...cung, ...trong].some((s) => s.id === id);
  const loc = co(chon) ? chon : (trong[0]?.id ?? null);
  useEffect(() => { if (loc && loc !== chon) onChon(loc); });
  const slot = loc ? soDo(kho.layout).slot[loc] : undefined, dangCo = pallet(kho, loc), nhanV = dangCo ? dangCo.v : v;
  const khu = mau && kho.khu[nhomCua(mau)], sai = !!khu && !!slot && !dungKhu(kho, mau, slot);

  const chonNhan = (n: string) => { setNhan(n); setSl({}); const m = cs.find(([x]) => x === n)?.[1][0], g = m && choTrong(kho, m.sku)[0]; if (g) onChon(g.id); };
  const doiDong = (d: string) => { setDong(d); setNhan(''); setSl({}); };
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
  async function themMa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), moi = String(f.get('sku')).trim().toUpperCase().replace(',', '.'), desc = String(f.get('desc')).trim();
    if (await onLuuMa({ sku: moi, desc: desc || undefined, moi: true }, `Đã thêm mã ${moi}.`)) { form.reset(); setDong(nhomCua(moi)); setNhan(tachMa(moi).nhan); setSl({}); }
  }
  return (
    <>
      <form id="fin" onSubmit={gui}>
        <div className="lb" style={{ marginTop: 0 }}>Dòng và cỡ trục</div>
        <ChonDong kho={kho} dong={dong} onDong={doiDong} />
        {dong && <><div className="lb">{dong === 'Khác' ? 'Mã' : 'Công suất (kW)'}</div>
          <div className="doan" id="cs" role="group" aria-label="Công suất">{cs.map(([n]) => <button key={n} type="button" aria-pressed={n === nhan} onClick={() => chonNhan(n)}>{n.split(' - ')[1] ?? n}</button>)}</div></>}
        {mau && <>
          <div className="lb">Số cái từng tỉ số trên pallet</div>
          <div className="dem" id="tiso">{ma.map((sku) => <OSo key={sku} id={'n-' + sku} nhan={tachMa(sku).tiSo || 'Số cái'} ten={sku} v={sl[sku] ?? ''} onV={(x) => setSl({ ...sl, [sku]: x })} />)}</div>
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
      <details>
        <summary>Thêm mã động cơ mới</summary>
        <form id="fnew" onSubmit={themMa}>
          <label htmlFor="nsku">Mã, ghi như trên tem thùng</label>
          <input id="nsku" name="sku" required maxLength={40} pattern="[A-Za-z0-9_.,\-]+" title="Chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang" placeholder="GH28-0.4KW-30" autoComplete="off" />
          <label htmlFor="ndesc">Mô tả</label>
          <input id="ndesc" name="desc" maxLength={80} placeholder="Mã GH, GV app tự hiểu, có thể bỏ trống" autoComplete="off" />
          <p><button>Lưu mã mới</button></p>
        </form>
      </details>
    </>
  );
}

/** Một tỉ số với ô ghi số và nút thêm, dùng chung cho Nhập và Kiểm kê. */
export function OSo({ id, nhan, ten, v, onV }: { id: string; nhan: string; ten: string; v: string; onV: (v: string) => void }) {
  return <div className={+v > 0 ? 'co' : ''}><label htmlFor={id}>{nhan}</label><input id={id} type="number" inputMode="numeric" min={0} max={999} placeholder="0" aria-label={`Số cái ${ten}`} value={v} onChange={(e) => onV(e.target.value)} /><button type="button" aria-label={`Thêm một ${ten}`} onClick={() => onV(String((+v || 0) + 1))}>+</button></div>;
}
