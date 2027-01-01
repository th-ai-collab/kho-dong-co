import { DatabaseSync } from 'node:sqlite';
import { LAYOUT_DAU } from '../src/config.ts';
import { soDo } from '../src/lib/soDo.ts';
import { Loi } from '../server/ketNoi.ts';
import type { DuLieu } from '../server/kho.ts';

/** Đọc dữ liệu bản cũ (SQLite) ra dạng chung. Chỉ đọc. */
export function docSqlite(file: string): DuLieu {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const nhieu = (sql: string) => db.prepare(sql).all() as Record<string, any>[];
    if (!nhieu("SELECT 1 FROM sqlite_master WHERE name='hang'").length) throw new Loi('kho.db thuộc bản quá cũ. Mở một lần bằng bản app trước (SQLite) rồi chạy lại.');
    const meta = Object.fromEntries(nhieu('SELECT * FROM meta').map((m) => [m.khoa, m.gt]));
    const pallets: DuLieu['pallets'] = {};
    for (const h of nhieu('SELECT * FROM hang ORDER BY rowid')) (pallets[h.loc] ??= { v: h.v, hang: [] }).hang.push({ sku: h.sku, qty: h.qty, in: h.ngay });
    const d: DuLieu = {
      chung: { mau: meta.mau === '1', layout: meta.layout && JSON.parse(meta.layout), khu: JSON.parse(meta.khu ?? '{}'), matKhau: meta.matkhau },
      motors: nhieu('SELECT * FROM motors').map((m) => ({ sku: m.sku, desc: m.mota || undefined, min: m.toithieu || undefined })),
      pallets,
      log: nhieu('SELECT * FROM log ORDER BY id').map((e) => ({
        id: e.id, t: e.t, by: e.nguoi, k: e.k, sku: e.sku, n: e.n, loc: e.loc, to: e.den || undefined, left: e.con,
        don: e.don || undefined, v: e.v || undefined, in: e.ngay || undefined, daHoan: e.dahoan ? true : undefined,
      })),
    };
    const cho = soDo(d.chung.layout ?? LAYOUT_DAU).slot, lac = Object.keys(pallets).filter((loc) => !cho[loc]);
    if (lac.length) throw new Loi(`Có hàng ở chỗ không còn trên bố trí kệ: ${lac.join(', ')}. Chưa chuyển gì.`);
    return d;
  } finally { db.close(); }
}
