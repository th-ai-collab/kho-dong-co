import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { LAYOUT_DAU } from '../src/config.ts';
import { khuCua, kiemLayout, soDo } from '../src/lib/soDo.ts';
import { homNay } from '../src/lib/ngay.ts';
import type { Ke, Kho, Khu, Layout, Motor, Pallet, SuKien, TraLoi } from '../src/data/types.ts';

/** Lỗi có thể hiện thẳng cho người dùng. */
export class Loi extends Error {
  ma: number;
  constructor(chu: string, ma = 409) { super(chu); this.ma = ma; }
}

export type BanDau = { mau: boolean; pallets: Record<string, Pallet>; motors: Motor[]; log: Omit<SuKien, 'id'>[] };

// Cột log.don: số đơn của các dòng “Xuất đơn” ghi từ bản cũ còn tính năng đơn hàng. Chỉ đọc, không ghi mới.
const BANG = `
CREATE TABLE IF NOT EXISTS motors(sku TEXT PRIMARY KEY, mota TEXT, toithieu INTEGER) STRICT;
CREATE TABLE IF NOT EXISTS pallets(loc TEXT PRIMARY KEY, sku TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty > 0), ngay TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, t TEXT NOT NULL, nguoi TEXT NOT NULL, k TEXT NOT NULL, sku TEXT NOT NULL, n INTEGER NOT NULL,
  loc TEXT NOT NULL, den TEXT, con INTEGER NOT NULL, don TEXT, ngay TEXT, dahoan INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE TABLE IF NOT EXISTS meta(khoa TEXT PRIMARY KEY, gt TEXT) STRICT;`;

type Dong = Record<string, any>;
const chu = (v: unknown, dai = 200) => String(v ?? '').trim().slice(0, dai);
const nguyen = (v: unknown, it: number, ten = 'Số lượng') => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < it || n > 100000) throw new Loi(`${ten} phải là số nguyên từ ${it} trở lên.`, 400);
  return n;
};
export const chuanMa = (v: unknown) => {
  const s = chu(v, 60).toUpperCase();
  if (!s) throw new Loi('Thiếu mã động cơ.', 400);
  return s;
};

/** Mọi thay đổi tồn kho đi qua đây, mỗi thao tác là một giao dịch: xong hết hoặc không đổi gì. */
export function moKho(file: string, banDau?: BanDau) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;' + BANG);
  const mot = (sql: string, ...p: any[]) => db.prepare(sql).get(...p) as Dong | undefined;
  const nhieu = (sql: string, ...p: any[]) => db.prepare(sql).all(...p) as Dong[];
  const chay = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);

  const docMeta = (khoa: string): string | undefined => mot('SELECT gt FROM meta WHERE khoa=?', khoa)?.gt;
  const ghiMeta = (khoa: string, gt: string) => chay('INSERT INTO meta VALUES(?,?) ON CONFLICT(khoa) DO UPDATE SET gt=excluded.gt', khoa, gt);
  let nhoLayout: [string | undefined, Layout] | undefined;
  /** Giữ nguyên một đối tượng khi bố trí không đổi, để khỏi tính lại đường đi. */
  const layout = () => { const s = docMeta('layout'); if (nhoLayout?.[0] !== s || !nhoLayout) nhoLayout = [s, s ? JSON.parse(s) : LAYOUT_DAU]; return nhoLayout[1]; };

  let phienBan = Date.now();
  let nghe: (k: Kho) => void = () => {};

  const pallet = (loc: string) => mot('SELECT * FROM pallets WHERE loc=?', loc);
  const ghi = (nguoi: unknown, e: { k: string; sku: string; n: number; loc: string; den?: string; con: number; ngay?: string }) =>
    Number(chay('INSERT INTO log(t,nguoi,k,sku,n,loc,den,con,ngay) VALUES(?,?,?,?,?,?,?,?,?)', new Date().toISOString(), chu(nguoi, 40), e.k, e.sku, e.n, e.loc, e.den ?? null, e.con, e.ngay ?? null).lastInsertRowid);
  const datSo = (loc: string, qty: number) => (qty ? chay('UPDATE pallets SET qty=? WHERE loc=?', qty, loc) : chay('DELETE FROM pallets WHERE loc=?', loc));
  const cho = (v: unknown) => { const s = chu(v).toUpperCase(); if (!Object.hasOwn(soDo(layout()).slot, s)) throw new Loi(`Không có vị trí ${s || 'trống'}.`, 400); return s; };
  const canPallet = (loc: string) => { const p = pallet(loc); if (!p) throw new Loi(`Chỗ ${loc} đang trống.`); return p; };
  const canTrong = (loc: string) => { if (pallet(loc)) throw new Loi(`Chỗ ${loc} vừa có hàng, chọn chỗ khác.`); };
  const docLog = (toiDa: number) => nhieu('SELECT * FROM log ORDER BY id DESC LIMIT ?', toiDa).map((e): SuKien => ({
    id: e.id, t: e.t, by: e.nguoi, k: e.k, sku: e.sku, n: e.n, loc: e.loc, left: e.con, ...(e.den && { to: e.den }), ...(e.don && { don: e.don }),
  }));
  function doc(): Kho {
    return {
      phienBan,
      pallets: Object.fromEntries(nhieu('SELECT * FROM pallets').map((p) => [p.loc, { sku: p.sku, qty: p.qty, in: p.ngay }])),
      motors: Object.fromEntries(nhieu('SELECT * FROM motors').map((m) => [m.sku, { sku: m.sku, ...(m.mota && { desc: m.mota }), ...(m.toithieu && { min: m.toithieu }) }])),
      log: docLog(500),
      mau: docMeta('mau') === '1',
      layout: layout(),
      khu: JSON.parse(docMeta('khu') ?? '{}'),
      coMatKhau: !!docMeta('matkhau'),
    };
  }
  function giaoDich(viec: () => Omit<TraLoi, 'kho'> | void): TraLoi {
    db.exec('BEGIN IMMEDIATE');
    let kq;
    try { kq = viec(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    phienBan++;
    const kho = doc();
    nghe(kho);
    return { ...kq, kho };
  }

  if (banDau && !mot('SELECT 1 x FROM meta')) giaoDich(() => {
    chay("INSERT INTO meta VALUES('mau',?)", banDau.mau ? '1' : '0');
    for (const m of banDau.motors) chay('INSERT INTO motors VALUES(?,?,?)', m.sku, m.desc ?? null, m.min ?? null);
    for (const [loc, p] of Object.entries(banDau.pallets)) chay('INSERT INTO pallets VALUES(?,?,?,?)', loc, p.sku, p.qty, p.in);
    for (const e of banDau.log) chay('INSERT INTO log(t,nguoi,k,sku,n,loc,den,con,dahoan) VALUES(?,?,?,?,?,?,?,?,1)', e.t, e.by, e.k, e.sku, e.n, e.loc, e.to ?? null, e.left);
  });

  return {
    doc, docLog,
    theoDoi(f: (k: Kho) => void) { nghe = f; },
    saoLuu: (den: string) => chay('VACUUM INTO ?', den),
    dong: () => db.close(),

    lay: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 1), p = canPallet(loc);
      if (n > p.qty) throw new Loi(`Chỗ ${loc} chỉ còn ${p.qty} cái.`);
      datSo(loc, p.qty - n);
      return { logId: ghi(b.by, { k: 'Lấy', sku: p.sku, n: -n, loc, con: p.qty - n, ngay: p.ngay }) };
    }),
    nhap: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 1), sku = chuanMa(b.sku);
      if (!mot('SELECT 1 x FROM motors WHERE sku=?', sku)) throw new Loi('Mã này chưa có trong danh mục. Thêm ở phía dưới.');
      canTrong(loc);
      chay('INSERT INTO pallets VALUES(?,?,?,?)', loc, sku, n, homNay());
      return { logId: ghi(b.by, { k: 'Nhập', sku, n, loc, con: n }) };
    }),
    chuyen: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), den = cho(b.to), p = canPallet(loc);
      canTrong(den);
      chay('UPDATE pallets SET loc=? WHERE loc=?', den, loc);
      ghi(b.by, { k: 'Chuyển', sku: p.sku, n: 0, loc, den, con: p.qty });
    }),
    kiemKe: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 0, 'Số đếm'), p = canPallet(loc);
      datSo(loc, n);
      ghi(b.by, { k: 'Kiểm kê', sku: p.sku, n: n - p.qty, loc, con: n });
    }),
    /** Đảo lại một lần Lấy hoặc Nhập, mỗi lần chỉ đảo được một lần. */
    hoanTac: (b: Dong) => giaoDich(() => {
      const e = mot('SELECT * FROM log WHERE id=?', nguyen(b.id, 1, 'Mã lịch sử'));
      if (!e || e.dahoan || !['Lấy', 'Nhập'].includes(e.k)) throw new Loi('Thao tác này không hoàn tác được nữa.');
      const p = pallet(e.loc);
      if (e.k === 'Lấy') {
        if (p && p.sku !== e.sku) throw new Loi('Chỗ này đã có hàng khác, không hoàn tác được.');
        if (p) datSo(e.loc, p.qty - e.n); else chay('INSERT INTO pallets VALUES(?,?,?,?)', e.loc, e.sku, -e.n, e.ngay);
      } else {
        if (p?.sku !== e.sku || p!.qty !== e.n) throw new Loi('Pallet đã thay đổi, không hoàn tác được.');
        datSo(e.loc, 0);
      }
      chay('UPDATE log SET dahoan=1 WHERE id=?', e.id);
      ghi(b.by, { k: 'Hoàn tác', sku: e.sku, n: -e.n, loc: e.loc, con: pallet(e.loc)?.qty ?? 0 });
    }),
    luuMa: (b: Dong) => giaoDich(() => {
      const sku = chuanMa(b.sku);
      if (!/^[A-Z0-9_.\-]+$/.test(sku)) throw new Loi('Mã chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang.', 400);
      if (b.moi && mot('SELECT 1 x FROM motors WHERE sku=?', sku)) throw new Loi('Mã này đã có.');
      chay('INSERT INTO motors VALUES(?,?,?) ON CONFLICT(sku) DO UPDATE SET mota=excluded.mota, toithieu=excluded.toithieu', sku, chu(b.desc, 80) || null, b.min ? nguyen(b.min, 0, 'Mức tối thiểu') : null);
    }),

    /** Lưu bố trí kệ. Kệ di chuyển thì hàng đi theo kệ; không cho bỏ chỗ đang có hàng. */
    datLayout: (b: Dong) => giaoDich(() => {
      if (!Array.isArray(b.ke) || !b.ke.length || b.ke.length > 26) throw new Loi('Kho cần từ 1 đến 26 kệ.', 400);
      const so = (v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Loi('Vị trí kệ không hợp lệ.', 400); return v; };
      const ke = (b.ke as Dong[]).map((k): Ke => {
        const ma = chu(k?.ma, 2);
        if (!/^[A-Z]$/.test(ma)) throw new Loi('Tên kệ là một chữ cái A đến Z.', 400);
        if (![0, 90, 180, 270].includes(k.goc)) throw new Loi('Góc xoay kệ không hợp lệ.', 400);
        const o = nguyen(k.o, 1, 'Số ô'), tang = nguyen(k.tang, 1, 'Số tầng');
        if (o > 30 || tang > 6) throw new Loi('Mỗi kệ tối đa 30 ô và 6 tầng.', 400);
        return { ma, x: so(k.x), z: so(k.z), goc: k.goc, o, tang };
      });
      const moi: Layout = { ...layout(), ke }, sai = kiemLayout(moi);
      if (sai.length) throw new Loi(sai.join(' '));
      const con = soDo(moi).slot, mat = nhieu('SELECT loc FROM pallets').filter((p) => !con[p.loc]);
      if (mat.length) throw new Loi(`Còn ${mat.length} pallet ở chỗ sắp bỏ (${mat.slice(0, 3).map((p) => p.loc).join(', ')}${mat.length > 3 ? '…' : ''}). Chuyển hàng đi trước.`);
      ghiMeta('layout', JSON.stringify(moi));
      const khuCon = new Set(soDo(moi).slots.map(khuCua)), khu: Khu = JSON.parse(docMeta('khu') ?? '{}');
      ghiMeta('khu', JSON.stringify(Object.fromEntries(Object.entries(khu).map(([n, ds]) => [n, ds.filter((x) => khuCon.has(x))]).filter(([, ds]) => ds.length))));
    }),
    /** Đặt các khu cho một nhóm hàng; danh sách rỗng là xếp đâu cũng được. */
    datKhu: (b: Dong) => giaoDich(() => {
      const nhom = chu(b.nhom, 20), co = new Set(soDo(layout()).slots.map(khuCua));
      if (!nhom || !Array.isArray(b.khu) || b.khu.some((x: unknown) => typeof x !== 'string' || !co.has(x))) throw new Loi('Khu hàng không hợp lệ.', 400);
      const khu = new Map(Object.entries(JSON.parse(docMeta('khu') ?? '{}') as Khu));
      if (b.khu.length) khu.set(nhom, [...new Set(b.khu as string[])].sort()); else khu.delete(nhom);
      ghiMeta('khu', JSON.stringify(Object.fromEntries(khu)));
    }),
    datMatKhau: (mk: unknown) => giaoDich(() => {
      const s = typeof mk === 'string' ? mk : '';
      if (s.length < 6 || s.length > 200) throw new Loi('Mật khẩu cần ít nhất 6 ký tự.', 400);
      const muoi = randomBytes(16);
      ghiMeta('matkhau', muoi.toString('hex') + ':' + scryptSync(s, muoi, 32).toString('hex'));
    }),
    dungMatKhau(mk: unknown) {
      const [muoi, bam] = (docMeta('matkhau') ?? '').split(':');
      return !!bam && typeof mk === 'string' && mk.length <= 200 && timingSafeEqual(scryptSync(mk, Buffer.from(muoi, 'hex'), 32), Buffer.from(bam, 'hex'));
    },
    xoaMatKhau: () => chay("DELETE FROM meta WHERE khoa='matkhau'"),
    xoaMau: () => giaoDich(() => {
      if (docMeta('mau') !== '1') throw new Loi('Kho đang dùng số thật, không xoá được.');
      db.exec("DELETE FROM pallets; DELETE FROM log; UPDATE motors SET toithieu=NULL; UPDATE meta SET gt='0' WHERE khoa='mau';");
    }),
  };
}
export type KhoDb = ReturnType<typeof moKho>;
