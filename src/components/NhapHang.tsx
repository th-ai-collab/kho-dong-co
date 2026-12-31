import { useState, type FormEvent } from 'react';
import type { Slot } from '../lib/soDo';
import type { Kho, Motor } from '../data/types';
import { choTrong, dungKhu, tongTon } from '../lib/kho';
import { nhomCua, soMa, tenMa } from '../lib/ma';

type Props = {
  kho: Kho; trong: Slot[]; chon: string | null; onChon: (id: string) => void;
  onNhap: (id: string, sku: string, n: number) => Promise<void>; onLuuMa: (m: Motor & { moi?: boolean }, xong: string) => Promise<boolean>; bao: (t: string) => void;
};

export function NhapHang({ kho, trong, chon, onChon, onNhap, onLuuMa, bao }: Props) {
  const [go, setGo] = useState('');
  const [sl, setSl] = useState('1');
  const [ban, setBan] = useState(false);
  const sku = go.trim().toUpperCase(), motor = kho.motors[sku];

  const khu = motor && kho.khu[nhomCua(sku)];
  /** Gõ xong mã thì chuyển gợi ý sang chỗ trống đúng khu của mã đó. */
  const doiMa = (v: string) => { setGo(v); const s = v.trim().toUpperCase(), g = kho.motors[s] && choTrong(kho, s)[0]; if (g) onChon(g.id); };
  const ds = motor ? choTrong(kho, sku) : trong, sai = motor && ds.find((s) => s.id === chon && !dungKhu(kho, sku, s));

  async function gui(e: FormEvent) {
    e.preventDefault();
    const n = Math.floor(+sl);
    if (!motor) return bao('Mã này chưa có trong danh mục. Thêm ở phía dưới.');
    if (!chon || !(n > 0)) return bao('Chọn số lượng và vị trí.');
    setBan(true);
    await onNhap(chon, sku, n);
    setBan(false);
  }
  async function themMa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const ma = String(f.get('sku')).trim().toUpperCase(), desc = String(f.get('desc')).trim();
    if (await onLuuMa({ sku: ma, desc: desc || undefined, moi: true }, `Đã thêm mã ${ma}.`)) { form.reset(); setGo(ma); }
  }
  return (
    <>
      <form id="fin" onSubmit={gui}>
        <label htmlFor="isku" style={{ marginTop: 0 }}>Mã động cơ</label>
        <input id="isku" list="skus" required autoComplete="off" placeholder="GH28-0.4KW-30" value={go} onChange={(e) => doiMa(e.target.value)} />
        <datalist id="skus">{Object.keys(kho.motors).sort(soMa).map((k) => <option key={k} value={k} />)}</datalist>
        <p className="mut" id="iinfo" style={{ margin: '4px 0 0' }}>{motor ? `${tenMa(sku, motor)}. Đang có ${tongTon(kho, sku)} cái.` : sku && 'Chưa có trong danh mục.'}</p>
        <label htmlFor="iqty">Số lượng (cái)</label>
        <input id="iqty" type="number" inputMode="numeric" min={1} max={999} required value={sl} onChange={(e) => setSl(e.target.value)} />
        <label htmlFor="iloc">Cất vào vị trí</label>
        <select id="iloc" required value={chon ?? ''} onChange={(e) => onChon(e.target.value)}>{ds.map((s) => <option key={s.id} value={s.id}>{s.id}, cách {s.met} m{khu && dungKhu(kho, sku, s) ? ', đúng khu' : ''}</option>)}</select>
        {khu && <p className={sai ? 'canhbao' : 'mut'} id="khu">{sai ? 'Chỗ này ngoài khu quy định. ' : ''}Nhóm {nhomCua(sku)} xếp ở {khu.map((x) => `kệ ${x[0]} tầng ${x.slice(1)}`).join(', ')}.</p>}
        <p className="mut">App gợi ý chỗ trống gần bàn kho nhất. Có thể bấm thẳng vào chỗ trống (khối xanh) trong mô hình 3D.</p>
        <button className="go" disabled={ban}>Cất vào kho</button>
      </form>
      <details>
        <summary>Thêm mã động cơ mới</summary>
        <form id="fnew" onSubmit={themMa}>
          <label htmlFor="nsku">Mã</label>
          <input id="nsku" name="sku" required maxLength={40} pattern="[A-Za-z0-9_.\-]+" title="Chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang" placeholder="GH28-0.4KW-30" autoComplete="off" />
          <label htmlFor="ndesc">Mô tả</label>
          <input id="ndesc" name="desc" maxLength={80} placeholder="Mã GH, GV app tự hiểu, có thể bỏ trống" autoComplete="off" />
          <p><button>Lưu mã mới</button></p>
        </form>
      </details>
    </>
  );
}
