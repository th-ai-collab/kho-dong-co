import type { Motor } from '../data/types.ts';

export const so = (n: number) => String(n).replace('.', ',');

export type MaDoc = { dong: 'GH' | 'GV' | ''; truc: number; kw: number; tiSo: number; them: string };
const nho: Record<string, MaDoc> = {};

/** Đọc mã GH28-0.4KW-30-WP: dòng, cỡ trục, công suất, tỉ số, tuỳ chọn. Mã lạ trả về dòng rỗng. */
export function docMa(sku: string): MaDoc {
  return (nho[sku] ??= (() => {
    const m = sku.match(/^(GH|GV)(\d+)-([\d.]+)KW-(\d+)(?:-([A-Z0-9]+))?$/);
    return m
      ? { dong: m[1] as 'GH' | 'GV', truc: +m[2], kw: +m[3], tiSo: +m[4], them: m[5] ?? '' }
      : { dong: '', truc: 28, kw: 0, tiSo: 0, them: '' };
  })());
}

export function tenMa(sku: string, m?: Motor) {
  const p = docMa(sku), d = m?.desc;
  if (!p.dong) return d || 'Chưa có mô tả';
  const them = p.them === 'B' ? ', có phanh' : p.them === 'WP' ? ', chống nước' : p.them && `, loại ${p.them}`;
  return `${p.dong === 'GH' ? 'Chân đế' : 'Mặt bích'}, ${so(p.kw)} kW, tỉ số 1/${p.tiSo}, trục ${p.truc} mm${them}${d ? '. ' + d : ''}`;
}

/** Cách ghi trên thanh kệ: dòng, công suất, rồi các tỉ số. GV32-1.5KW-40-B là nhãn “GV32 - 1,5”, tỉ số “40-B”. Mã lạ đứng riêng một nhãn. */
export function tachMa(sku: string) {
  const p = docMa(sku);
  return p.dong ? { nhan: `${p.dong}${p.truc} - ${so(p.kw)}`, tiSo: p.tiSo + (p.them && '-' + p.them) } : { nhan: sku, tiSo: '' };
}
/** Gom các món theo nhãn thanh kệ, tỉ số xếp tăng dần. */
export function gomNhan<T extends { sku: string }>(ds: T[]) {
  const nhom = new Map<string, T[]>();
  for (const x of [...ds].sort((a, b) => soMa(a.sku, b.sku))) { const { nhan } = tachMa(x.sku); nhom.set(nhan, [...(nhom.get(nhan) ?? []), x]); }
  return [...nhom];
}

/** Nhóm hàng để chia khu: dòng và cỡ trục, ví dụ GH28. Mã lạ gom vào nhóm Khác. */
export const nhomCua = (sku: string) => { const p = docMa(sku); return p.dong ? p.dong + p.truc : 'Khác'; };

export function soMa(a: string, b: string) {
  const p = docMa(a), q = docMa(b);
  return p.kw - q.kw || p.dong.localeCompare(q.dong) || p.truc - q.truc || p.tiSo - q.tiSo || a.localeCompare(b);
}
