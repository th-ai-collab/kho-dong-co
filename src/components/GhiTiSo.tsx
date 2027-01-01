import type { FormEvent } from 'react';
import type { Kho, Motor } from '../data/types';
import { gomNhan, nhomCua, tachMa } from '../lib/ma';
import { ChonDong } from './ChonDong';

/** Các mã thuộc một nhãn thanh kệ (GV32 - 1,5), tỉ số tăng dần. */
export const maCua = (kho: Kho, nhan: string) => (gomNhan(Object.values(kho.motors)).find(([n]) => n === nhan)?.[1] ?? []).map((m) => m.sku);
/** Số đang ghi cho từng mã, để nguyên chữ người dùng gõ. */
export type SoGhi = Record<string, string>;

type Props = { kho: Kho; dong: string; nhan: string; onChon: (dong: string, nhan: string) => void; sl: SoGhi; onSl: (s: SoGhi) => void };

/** Chọn dòng, công suất rồi ghi số cho từng tỉ số. Dùng chung cho màn Nhập và trang quản trị. */
export function GhiTiSo({ kho, dong, nhan, onChon, sl, onSl }: Props) {
  const cs = gomNhan(Object.values(kho.motors).filter((m) => nhomCua(m.sku) === dong)), ma = maCua(kho, nhan);
  return (
    <>
      <div className="lb" style={{ marginTop: 0 }}>Dòng và cỡ trục</div>
      <ChonDong kho={kho} dong={dong} onDong={(d) => onChon(d, '')} />
      {dong && <><div className="lb">{dong === 'Khác' ? 'Mã' : 'Công suất (kW)'}</div>
        <div className="doan" id="cs" role="group" aria-label="Công suất">{cs.map(([n]) => <button key={n} type="button" aria-pressed={n === nhan} onClick={() => onChon(dong, n)}>{n.split(' - ')[1] ?? n}</button>)}</div></>}
      {ma.length > 0 && <><div className="lb">Số cái từng tỉ số</div>
        <div className="dem" id="tiso">{ma.map((sku) => <OSo key={sku} id={'n-' + sku} nhan={tachMa(sku).tiSo || 'Số cái'} ten={sku} v={sl[sku] ?? ''} onV={(x) => onSl({ ...sl, [sku]: x })} />)}</div></>}
    </>
  );
}

/** Một tỉ số với ô ghi số và nút thêm, dùng chung cho Nhập và Kiểm kê. */
export function OSo({ id, nhan, ten, v, onV }: { id: string; nhan: string; ten: string; v: string; onV: (v: string) => void }) {
  return <div className={+v > 0 ? 'co' : ''}><label htmlFor={id}>{nhan}</label><input id={id} type="number" inputMode="numeric" min={0} max={999} placeholder="0" aria-label={`Số cái ${ten}`} value={v} onChange={(e) => onV(e.target.value)} /><button type="button" aria-label={`Thêm một ${ten}`} onClick={() => onV(String((+v || 0) + 1))}>+</button></div>;
}

export function ThemMa({ onLuuMa, onXong }: { onLuuMa: (m: Motor & { moi?: boolean }, xong: string) => Promise<boolean>; onXong: (sku: string) => void }) {
  async function themMa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), moi = String(f.get('sku')).trim().toUpperCase().replace(',', '.'), desc = String(f.get('desc')).trim();
    if (await onLuuMa({ sku: moi, desc: desc || undefined, moi: true }, `Đã thêm mã ${moi}.`)) { form.reset(); onXong(moi); }
  }
  return (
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
  );
}
