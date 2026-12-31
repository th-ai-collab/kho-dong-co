import { khuCua, soDo, type Slot } from './soDo';
import type { DonHang, DongPhieu, Kho, Pallet } from '../data/types';
import { docMa, nhomCua, soMa } from './ma';

export const pallet = (k: Kho, id?: string | null): Pallet | null => (id && k.pallets[id]) || null;

const nhoGiu = new WeakMap<Kho, Record<string, number>>();
/** Số cái ở chỗ này đã lấy ra cho đơn đang mở, chưa trừ sổ. */
export function dangGiu(k: Kho, id: string) {
  let g = nhoGiu.get(k);
  if (!g) {
    g = {};
    for (const d of k.don) for (const x of d.giu) g[x.loc] = (g[x.loc] ?? 0) + x.n;
    nhoGiu.set(k, g);
  }
  return g[id] ?? 0;
}
/** Số cái còn trên kệ, lấy được. */
export const conLay = (k: Kho, id: string) => (pallet(k, id)?.qty ?? 0) - dangGiu(k, id);

/** Các chỗ còn lấy được mã này: nhập trước lấy trước, cùng ngày thì chỗ gần hơn. */
export const viTriCua = (k: Kho, sku: string) =>
  soDo(k.layout).slots.filter((s) => pallet(k, s.id)?.sku === sku && conLay(k, s.id) > 0).sort(
    (a, b) => pallet(k, a.id)!.in.localeCompare(pallet(k, b.id)!.in) || a.met - b.met,
  );
/** Tổng số còn lấy được, không tính hàng đang giữ cho đơn. */
export const tongTon = (k: Kho, sku: string) => Object.keys(k.pallets).reduce((n, id) => (k.pallets[id].sku === sku ? n + conLay(k, id) : n), 0);
/** Chỗ này có đúng khu admin quy định cho mã không. Nhóm chưa chia khu thì chỗ nào cũng đúng. */
export const dungKhu = (k: Kho, sku: string, s: { ke: string; tang: number }) => { const khu = k.khu[nhomCua(sku)]; return !khu || khu.includes(khuCua(s)); };
/** Chỗ trống, đúng khu của mã xếp trước, rồi tới gần bàn kho. */
export const choTrong = (k: Kho, sku?: string) =>
  soDo(k.layout).slots.filter((s) => !pallet(k, s.id)).sort((a, b) => (sku ? +dungKhu(k, sku, b) - +dungKhu(k, sku, a) : 0) || a.met - b.met || a.tang - b.tang);
export const sapHet = (k: Kho) => Object.values(k.motors).filter((m) => m.min && tongTon(k, m.sku) < m.min).map((m) => m.sku).sort(soMa);

const cong = (ds: { n: number }[]) => ds.reduce((a, x) => a + x.n, 0);
export const tienDo = (d: DonHang) => ({ lay: cong(d.giu), can: cong(d.hang) });
/** Phần của đơn chưa lấy. */
export const conThieu = (d: DonHang): DongPhieu[] =>
  d.hang.map((h) => ({ sku: h.sku, n: h.n - cong(d.giu.filter((g) => g.sku === h.sku)) })).filter((h) => h.n > 0);

export type Diem = DongPhieu & { slot: Slot };

/** Chia hàng cần lấy ra từng pallet theo nhập trước xuất trước, rồi xếp theo đường đi. */
export function lapDuong(k: Kho, can: DongPhieu[], boQua: ReadonlySet<string>) {
  const diem: Diem[] = [], thieu: DongPhieu[] = [];
  for (const d of can) {
    let n = d.n;
    for (const slot of viTriCua(k, d.sku)) {
      if (n <= 0) break;
      if (boQua.has(slot.id)) continue;
      const lay = Math.min(n, conLay(k, slot.id));
      diem.push({ slot, sku: d.sku, n: lay });
      n -= lay;
    }
    if (n > 0) thieu.push({ sku: d.sku, n });
  }
  // Xong kệ gần rồi mới sang kệ xa, trong mỗi kệ đi từ đầu gần bàn kho.
  const gan: Record<string, number> = {};
  for (const s of soDo(k.layout).slots) gan[s.ke] = Math.min(gan[s.ke] ?? Infinity, s.met);
  diem.sort((a, b) => gan[a.slot.ke] - gan[b.slot.ke] || a.slot.ke.localeCompare(b.slot.ke) || a.slot.met - b.slot.met || a.slot.tang - b.slot.tang);
  return { diem, thieu };
}

export const chuan = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/,/g, '.').replace(/(\d)\s+kw\b/g, '$1kw').trim();

export type KetQua = { slot: Slot } | { sku: string; ton: number };

export function timKiem(k: Kho, chu: string): KetQua[] {
  const ma = chu.toUpperCase().replace(/\s/g, '').match(/^([A-Z])-?(\d{1,2})-?(\d)([TP])$/);
  const slot = ma && soDo(k.layout).slot[`${ma[1]}-${ma[2].padStart(2, '0')}-${ma[3]}${ma[4]}`];
  if (slot) return [{ slot }];
  const tu = chuan(chu).split(/\s+/).filter(Boolean);
  const kq: { sku: string; ton: number; diem: number }[] = [];
  for (const m of Object.values(k.motors)) {
    const f = chuan(m.sku), p = docMa(m.sku), dong = p.dong.toLowerCase();
    const w = p.dong
      ? [dong, dong + p.truc, p.kw + 'kw', String(p.kw), '1/' + p.tiSo, String(p.tiSo), p.dong === 'GH' ? 'chan de' : 'mat bich', p.them === 'B' ? 'phanh' : p.them === 'WP' ? 'chong nuoc' : '']
      : [chuan(m.desc ?? '')];
    const d = tu.map((t) => (w.includes(t) || f === t ? 3 : f.includes(t) || w.some((x) => x.startsWith(t) || (isNaN(+t) && x.includes(t))) ? 1 : 0));
    if (d.every(Boolean)) kq.push({ sku: m.sku, ton: tongTon(k, m.sku), diem: d.reduce((a: number, b) => a + b, 0) });
  }
  return kq.sort((a, b) => b.diem - a.diem || +(b.ton > 0) - +(a.ton > 0) || soMa(a.sku, b.sku));
}
