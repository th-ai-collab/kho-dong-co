import { NHAN_V, type NhanV } from '../data/types';

/** Chọn nhãn V1, V2 như ghi trên thanh kệ. `v` null là chưa chọn. */
export function ChonV({ v, onV, khoa }: { v: NhanV | null; onV: (v: NhanV) => void; khoa?: boolean }) {
  return <div className="doan" role="group" aria-label="Nhãn V">{NHAN_V.map((x) => <button key={x} type="button" disabled={khoa} aria-pressed={x === v} onClick={() => onV(x)}>{x || 'Không ghi'}</button>)}</div>;
}
