import { khuCua, soDo, type Slot } from './soDo';
import type { Hang, Kho, NhanV, Pallet } from '../data/types';
import { docMa, nhomCua, soMa, tachMa } from './ma';

export const pallet = (k: Kho, id?: string | null): Pallet | null => (id && k.pallets[id]) || null;

export const hangO = (k: Kho, id: string | null | undefined, sku: string | null): Hang | undefined => pallet(k, id)?.hang.find((h) => h.sku === sku);
export const tongPallet = (p: Pallet) => p.hang.reduce((n, h) => n + h.qty, 0);

/** Các chỗ có mã này: nhập trước lấy trước, cùng ngày thì chỗ gần hơn. */
export const viTriCua = (k: Kho, sku: string) =>
  soDo(k.layout).slots.filter((s) => hangO(k, s.id, sku)).sort(
    (a, b) => hangO(k, a.id, sku)!.in.localeCompare(hangO(k, b.id, sku)!.in) || a.met - b.met,
  );
/** Tổng số trong kho của một mã. */
export const tongTon = (k: Kho, sku: string) => Object.keys(k.pallets).reduce((n, id) => n + (hangO(k, id, sku)?.qty ?? 0), 0);
/** Chỗ này có đúng khu admin quy định cho mã không. Nhóm chưa chia khu thì chỗ nào cũng đúng. */
export const dungKhu = (k: Kho, sku: string, s: { ke: string; tang: number }) => { const khu = k.khu[nhomCua(sku)]; return !khu || khu.includes(khuCua(s)); };
export const palletDungKhu = (k: Kho, p: Pallet, s: { ke: string; tang: number }) => p.hang.every((h) => dungKhu(k, h.sku, s));
/** Chỗ trống, đúng khu của mã xếp trước, rồi tới gần lối vào. */
export const choTrong = (k: Kho, sku?: string) =>
  soDo(k.layout).slots.filter((s) => !pallet(k, s.id)).sort((a, b) => (sku ? +dungKhu(k, sku, b) - +dungKhu(k, sku, a) : 0) || a.met - b.met || a.tang - b.tang);
/** Pallet đang chứa cùng loại (GV32 - 1,5) và cùng nhãn V, nên xếp thêm vào được. v là null thì nhãn nào cũng được. */
export const choCungLoai = (k: Kho, nhan: string, v: NhanV | null) =>
  soDo(k.layout).slots.filter((s) => { const p = pallet(k, s.id); return !!p && (v === null || p.v === v) && p.hang.some((h) => tachMa(h.sku).nhan === nhan); });
export const sapHet = (k: Kho) => Object.values(k.motors).filter((m) => m.min && tongTon(k, m.sku) < m.min).map((m) => m.sku).sort(soMa);

export const chuan = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/,/g, '.').replace(/(\d)\s+kw\b/g, '$1kw').trim();

export type KetQua = { slot: Slot } | { sku: string; ton: number };

export function timKiem(k: Kho, chu: string): KetQua[] {
  const ma = chu.toUpperCase().replace(/\s/g, '').match(/^([A-Z])-?(\d{1,2})-?(\d)([TP])$/);
  const slot = ma && soDo(k.layout).slot[`${ma[1]}-${ma[2].padStart(2, '0')}-${ma[3]}${ma[4]}`];
  if (slot) return [{ slot }];
  const tu = chuan(chu).split(/[\s-]+/).filter(Boolean);
  const kq: { sku: string; ton: number; diem: number }[] = [];
  for (const m of Object.values(k.motors)) {
    const f = chuan(m.sku), p = docMa(m.sku), dong = p.dong.toLowerCase();
    const w = p.dong
      ? [dong, dong + p.truc, p.kw + 'kw', String(p.kw), '1/' + p.tiSo, String(p.tiSo), p.dong === 'GH' ? 'chan de' : 'mat bich', p.them === 'B' ? 'phanh' : p.them === 'WP' ? 'chong nuoc' : '']
      : [chuan(m.desc ?? '')];
    const d = tu.map((t) => (w.includes(t) || f === t ? 3 : f.includes(t) || w.some((x) => x.startsWith(t) || (isNaN(+t) && x.includes(t))) ? 1 : 0));
    if (d.every(Boolean)) kq.push({ sku: m.sku, ton: tongTon(k, m.sku), diem: d.reduce((a: number, b) => a + b, 0) });
  }
  // Gõ đủ và khớp hẳn (gv32-1,5-10) thì bỏ các mã chỉ khớp một phần (gv32-1,5-100).
  const khop = tu.length > 1 ? kq.filter((x) => x.diem === tu.length * 3) : [];
  return (khop.length ? khop : kq).sort((a, b) => b.diem - a.diem || +(b.ton > 0) - +(a.ton > 0) || soMa(a.sku, b.sku));
}
