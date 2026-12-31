import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { LAYOUT_DAU } from '../src/config.ts';
import { khuCua, kiemLayout, soDo } from '../src/lib/soDo.ts';
import { homNay } from '../src/lib/ngay.ts';
import type { DonHang, DongPhieu, Ke, Kho, Khu, Layout, Motor, Pallet, SuKien, TraLoi } from '../src/data/types.ts';

/** Lỗi có thể hiện thẳng cho người dùng. */
export class Loi extends Error {
  ma: number;
  constructor(chu: string, ma = 409) { super(chu); this.ma = ma; }
}

export type BanDau = { mau: boolean; pallets: Record<string, Pallet>; motors: Motor[]; log: Omit<SuKien, 'id'>[] };
export type DonMoi = { ma?: unknown; khach?: unknown; ghiChu?: unknown; hang?: unknown };

const BANG = `
CREATE TABLE IF NOT EXISTS motors(sku TEXT PRIMARY KEY, mota TEXT, toithieu INTEGER) STRICT;
CREATE TABLE IF NOT EXISTS pallets(loc TEXT PRIMARY KEY, sku TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty > 0), ngay TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS don(ma TEXT PRIMARY KEY, khach TEXT NOT NULL, ghichu TEXT NOT NULL, tao TEXT NOT NULL,
  trangthai TEXT NOT NULL DEFAULT 'moi' CHECK(trangthai IN ('moi','xong','huy')), ket TEXT, ketboi TEXT) STRICT;
CREATE TABLE IF NOT EXISTS don_hang(don TEXT NOT NULL REFERENCES don(ma) ON DELETE CASCADE, sku TEXT NOT NULL, n INTEGER NOT NULL CHECK(n > 0), PRIMARY KEY(don, sku)) STRICT;
CREATE TABLE IF NOT EXISTS giu(don TEXT NOT NULL REFERENCES don(ma) ON DELETE CASCADE, loc TEXT NOT NULL, sku TEXT NOT NULL, n INTEGER NOT NULL CHECK(n > 0), PRIMARY KEY(don, loc)) STRICT;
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
  const dangGiu = (loc: string): number => mot('SELECT coalesce(sum(n),0) n FROM giu WHERE loc=?', loc)!.n;
  const ghi = (nguoi: unknown, e: { k: string; sku: string; n: number; loc: string; den?: string; con: number; don?: string; ngay?: string }) =>
    Number(chay('INSERT INTO log(t,nguoi,k,sku,n,loc,den,con,don,ngay) VALUES(?,?,?,?,?,?,?,?,?,?)', new Date().toISOString(), chu(nguoi, 40), e.k, e.sku, e.n, e.loc, e.den ?? null, e.con, e.don ?? null, e.ngay ?? null).lastInsertRowid);
  const datSo = (loc: string, qty: number) => (qty ? chay('UPDATE pallets SET qty=? WHERE loc=?', qty, loc) : chay('DELETE FROM pallets WHERE loc=?', loc));
  const cho = (v: unknown) => { const s = chu(v).toUpperCase(); if (!Object.hasOwn(soDo(layout()).slot, s)) throw new Loi(`Không có vị trí ${s || 'trống'}.`, 400); return s; };
  const canPallet = (loc: string) => { const p = pallet(loc); if (!p) throw new Loi(`Chỗ ${loc} đang trống.`); return p; };
  const canTrong = (loc: string) => { if (pallet(loc)) throw new Loi(`Chỗ ${loc} vừa có hàng, chọn chỗ khác.`); };
  const canDon = (ma: string) => {
    const d = mot('SELECT * FROM don WHERE ma=?', ma);
    if (!d) throw new Loi(`Không có đơn ${ma}.`, 404);
    if (d.trangthai !== 'moi') throw new Loi(`Đơn ${ma} đã ${d.trangthai === 'xong' ? 'xong' : 'huỷ'}.`);
    return d;
  };

  function docDon(d: Dong): DonHang {
    return {
      ma: d.ma, khach: d.khach, ghiChu: d.ghichu, tao: d.tao, trangThai: d.trangthai, ket: d.ket ?? undefined, ketBoi: d.ketboi ?? undefined,
      hang: nhieu('SELECT sku,n FROM don_hang WHERE don=? ORDER BY rowid', d.ma) as DongPhieu[],
      giu: nhieu('SELECT loc,sku,n FROM giu WHERE don=? ORDER BY rowid', d.ma) as DonHang['giu'],
    };
  }
  const docLog = (toiDa: number) => nhieu('SELECT * FROM log ORDER BY id DESC LIMIT ?', toiDa).map((e): SuKien => ({
    id: e.id, t: e.t, by: e.nguoi, k: e.k, sku: e.sku, n: e.n, loc: e.loc, left: e.con, ...(e.den && { to: e.den }), ...(e.don && { don: e.don }),
  }));
  function doc(): Kho {
    return {
      phienBan,
      pallets: Object.fromEntries(nhieu('SELECT * FROM pallets').map((p) => [p.loc, { sku: p.sku, qty: p.qty, in: p.ngay }])),
      motors: Object.fromEntries(nhieu('SELECT * FROM motors').map((m) => [m.sku, { sku: m.sku, ...(m.mota && { desc: m.mota }), ...(m.toithieu && { min: m.toithieu }) }])),
      don: [...nhieu("SELECT * FROM don WHERE trangthai='moi' ORDER BY tao, rowid"), ...nhieu("SELECT * FROM don WHERE trangthai<>'moi' ORDER BY ket DESC LIMIT 30")].map(docDon),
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

    /** Lấy lẻ, không theo đơn: trừ ngay, không đụng vào phần đang giữ cho đơn. */
    lay: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 1), p = canPallet(loc), giu = dangGiu(loc);
      if (n > p.qty - giu) throw new Loi(`Chỗ ${loc} chỉ lấy được ${p.qty - giu} cái${giu ? `, ${giu} cái đang giữ cho đơn` : ''}.`);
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
      if (dangGiu(loc)) throw new Loi(`Pallet ${loc} đang giữ hàng cho đơn, chưa chuyển được.`);
      canTrong(den);
      chay('UPDATE pallets SET loc=? WHERE loc=?', den, loc);
      ghi(b.by, { k: 'Chuyển', sku: p.sku, n: 0, loc, den, con: p.qty });
    }),
    kiemKe: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 0, 'Số đếm'), p = canPallet(loc), giu = dangGiu(loc);
      // Hàng giữ cho đơn đã rời kệ nhưng chưa trừ sổ, nên người đếm chỉ thấy phần còn lại.
      datSo(loc, n + giu);
      ghi(b.by, { k: 'Kiểm kê', sku: p.sku, n: n + giu - p.qty, loc, con: n + giu });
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
        if (p?.sku !== e.sku || p!.qty !== e.n || dangGiu(e.loc)) throw new Loi('Pallet đã thay đổi, không hoàn tác được.');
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

    /** Nhận đơn. Phần mềm bán hàng gửi lại cùng một đơn thì không tạo trùng. */
    taoDon: (b: DonMoi) => {
      if (!Array.isArray(b.hang) || !b.hang.length || b.hang.length > 500) throw new Loi('Đơn cần có danh sách "hang", mỗi dòng gồm "sku" và "sl".', 400);
      const gop = new Map<string, number>();
      for (const h of b.hang as Dong[]) { const s = chuanMa(h?.sku); gop.set(s, (gop.get(s) ?? 0) + nguyen(h?.sl, 1)); }
      const ma = chu(b.ma, 60);
      const cu = ma && mot('SELECT * FROM don WHERE ma=?', ma);
      if (cu) {
        const hang = docDon(cu).hang;
        if (hang.length === gop.size && hang.every((h) => gop.get(h.sku) === h.n)) return { ma, kho: doc() };
        throw new Loi(`Đơn ${ma} đã có nhưng khác danh sách hàng. Huỷ đơn cũ hoặc gửi mã đơn khác.`);
      }
      return giaoDich(() => {
        const moi = ma || `PL-${String(Number(mot("SELECT coalesce(max(CAST(substr(ma,4) AS INTEGER)),0) n FROM don WHERE ma GLOB 'PL-[0-9]*'")!.n) + 1).padStart(4, '0')}`;
        chay('INSERT INTO don(ma,khach,ghichu,tao) VALUES(?,?,?,?)', moi, chu(b.khach), chu(b.ghiChu, 500), new Date().toISOString());
        for (const [sku, n] of gop) chay('INSERT INTO don_hang VALUES(?,?,?)', moi, sku, n);
        return { ma: moi };
      });
    },
    /** Đội lấy hàng xác nhận đã lấy: giữ cho đơn, chưa trừ tồn. */
    layChoDon: (ma: string, b: Dong) => giaoDich(() => {
      canDon(ma);
      const loc = cho(b.loc), n = nguyen(b.n, 1), p = canPallet(loc), con = p.qty - dangGiu(loc);
      const can = mot('SELECT n FROM don_hang WHERE don=? AND sku=?', ma, p.sku)?.n ?? 0;
      const co = mot('SELECT coalesce(sum(n),0) n FROM giu WHERE don=? AND sku=?', ma, p.sku)!.n;
      if (n > can - co) throw new Loi(`Đơn ${ma} chỉ còn cần ${can - co} cái ${p.sku}.`);
      if (n > con) throw new Loi(`Chỗ ${loc} chỉ còn ${con} cái chưa giữ cho đơn khác.`);
      chay('INSERT INTO giu VALUES(?,?,?,?) ON CONFLICT(don,loc) DO UPDATE SET n=n+excluded.n', ma, loc, p.sku, n);
    }),
    traLai: (ma: string, b: Dong) => giaoDich(() => {
      canDon(ma);
      if (!chay('DELETE FROM giu WHERE don=? AND loc=?', ma, cho(b.loc)).changes) throw new Loi('Chỗ này không còn giữ cho đơn.');
    }),
    /** Lấy đủ thì trừ tồn cả đơn một lần. */
    done: (ma: string, b: Dong) => giaoDich(() => {
      const d = docDon(canDon(ma));
      const thieu = d.hang.filter((h) => d.giu.filter((g) => g.sku === h.sku).reduce((a, g) => a + g.n, 0) !== h.n);
      if (thieu.length) throw new Loi(`Đơn chưa lấy đủ: ${thieu.map((h) => h.sku).join(', ')}.`);
      for (const g of d.giu) {
        const p = canPallet(g.loc);
        datSo(g.loc, p.qty - g.n);
        ghi(b.by, { k: 'Xuất đơn', sku: g.sku, n: -g.n, loc: g.loc, con: p.qty - g.n, don: ma });
      }
      chay('DELETE FROM giu WHERE don=?', ma);
      chay("UPDATE don SET trangthai='xong', ket=?, ketboi=? WHERE ma=?", new Date().toISOString(), chu(b.by, 40), ma);
    }),
    huy: (ma: string, b: Dong) => giaoDich(() => {
      canDon(ma);
      chay('DELETE FROM giu WHERE don=?', ma);
      chay("UPDATE don SET trangthai='huy', ket=?, ketboi=? WHERE ma=?", new Date().toISOString(), chu(b.by, 40), ma);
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
      db.exec("DELETE FROM don; DELETE FROM pallets; DELETE FROM log; UPDATE motors SET toithieu=NULL; UPDATE meta SET gt='0' WHERE khoa='mau';");
    }),
  };
}
export type KhoDb = ReturnType<typeof moKho>;
