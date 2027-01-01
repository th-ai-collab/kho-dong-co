import { rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { KE_C_CU, LAYOUT_DAU } from '../src/config.ts';
import { khuCua, kiemLayout, soDo } from '../src/lib/soDo.ts';
import { homNay } from '../src/lib/ngay.ts';
import { NHAN_V, type Ke, type Kho, type Khu, type Layout, type Motor, type NhanV, type Pallet, type SuKien, type TraLoi } from '../src/data/types.ts';

/** Lỗi có thể hiện thẳng cho người dùng. */
export class Loi extends Error {
  ma: number;
  constructor(chu: string, ma = 409) { super(chu); this.ma = ma; }
}

export type BanDau = { mau: boolean; pallets: Record<string, Pallet>; motors: Motor[]; log: Omit<SuKien, 'id'>[] };

// Cột log.don: số đơn của các dòng “Xuất đơn” ghi từ bản cũ còn tính năng đơn hàng. Chỉ đọc, không ghi mới.
const BANG = `
CREATE TABLE IF NOT EXISTS motors(sku TEXT PRIMARY KEY, mota TEXT, toithieu INTEGER) STRICT;
CREATE TABLE IF NOT EXISTS hang(loc TEXT NOT NULL, sku TEXT NOT NULL, v TEXT NOT NULL DEFAULT '', qty INTEGER NOT NULL CHECK(qty > 0), ngay TEXT NOT NULL, PRIMARY KEY(loc, sku)) STRICT;
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, t TEXT NOT NULL, nguoi TEXT NOT NULL, k TEXT NOT NULL, sku TEXT NOT NULL, n INTEGER NOT NULL,
  loc TEXT NOT NULL, den TEXT, con INTEGER NOT NULL, don TEXT, ngay TEXT, dahoan INTEGER NOT NULL DEFAULT 0, v TEXT NOT NULL DEFAULT '') STRICT;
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

const nhanV = (v: unknown): NhanV => { const s = chu(v, 5).toUpperCase() as NhanV; if (!NHAN_V.includes(s)) throw new Loi('Nhãn chỉ nhận V1, V2 hoặc để trống.', 400); return s; };
const danhSach = (v: unknown): Dong[] => { if (!Array.isArray(v) || !v.length || v.length > 50) throw new Loi('Cần từ 1 đến 50 mã.', 400); return v; };
const khacMa = (ds: { sku: string }[]) => { if (new Set(ds.map((x) => x.sku)).size !== ds.length) throw new Loi('Một mã bị ghi hai lần.', 400); };

/** Dữ liệu bản cũ (mỗi chỗ chỉ một mã): chép riêng một bản rồi đổi sang bảng hang. */
function nangCap(db: DatabaseSync, file: string) {
  if (db.prepare("SELECT 1 x FROM sqlite_master WHERE type='table' AND name='pallets'").get()) {
    if (file !== ':memory:') {
      const ban = file.replace(/(\.db)?$/, '-truoc-nang-cap.db');
      rmSync(ban, { force: true });
      db.prepare('VACUUM INTO ?').run(ban);
    }
    db.exec("BEGIN IMMEDIATE; INSERT INTO hang(loc,sku,v,qty,ngay) SELECT loc,sku,'',qty,ngay FROM pallets; DROP TABLE pallets; COMMIT");
  }
  if (!db.prepare("SELECT 1 x FROM pragma_table_info('log') WHERE name='v'").get()) db.exec("ALTER TABLE log ADD COLUMN v TEXT NOT NULL DEFAULT ''");
}

/** Mọi thay đổi tồn kho đi qua đây, mỗi thao tác là một giao dịch: xong hết hoặc không đổi gì. */
export function moKho(file: string, banDau?: BanDau) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;' + BANG);
  nangCap(db, file);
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

  /** Các mã trên một pallet; rỗng là chỗ trống. Mọi dòng của một pallet có cùng nhãn v. */
  const pallet = (loc: string) => nhieu('SELECT * FROM hang WHERE loc=? ORDER BY rowid', loc);
  const dongHang = (loc: string, sku: string) => mot('SELECT * FROM hang WHERE loc=? AND sku=?', loc, sku);
  const ghi = (nguoi: unknown, e: { k: string; sku: string; n: number; loc: string; den?: string; con: number; ngay?: string; v: string }) =>
    Number(chay('INSERT INTO log(t,nguoi,k,sku,n,loc,den,con,ngay,v) VALUES(?,?,?,?,?,?,?,?,?,?)', new Date().toISOString(), chu(nguoi, 40), e.k, e.sku, e.n, e.loc, e.den ?? null, e.con, e.ngay ?? null, e.v).lastInsertRowid);
  const datSo = (loc: string, sku: string, qty: number) => (qty ? chay('UPDATE hang SET qty=? WHERE loc=? AND sku=?', qty, loc, sku) : chay('DELETE FROM hang WHERE loc=? AND sku=?', loc, sku));
  const themHang = (loc: string, sku: string, v: string, qty: number, ngay: string) => chay('INSERT INTO hang VALUES(?,?,?,?,?)', loc, sku, v, qty, ngay);
  const cho = (v: unknown) => { const s = chu(v).toUpperCase(); if (!Object.hasOwn(soDo(layout()).slot, s)) throw new Loi(`Không có vị trí ${s || 'trống'}.`, 400); return s; };
  const canPallet = (loc: string) => { const p = pallet(loc); if (!p.length) throw new Loi(`Chỗ ${loc} đang trống.`); return p; };
  const canTrong = (loc: string) => { if (pallet(loc).length) throw new Loi(`Chỗ ${loc} vừa có hàng, chọn chỗ khác.`); };
  const docLog = (toiDa: number) => nhieu('SELECT * FROM log ORDER BY id DESC LIMIT ?', toiDa).map((e): SuKien => ({
    id: e.id, t: e.t, by: e.nguoi, k: e.k, sku: e.sku, n: e.n, loc: e.loc, left: e.con, ...(e.den && { to: e.den }), ...(e.don && { don: e.don }), ...(e.v && { v: e.v }),
  }));
  function doc(): Kho {
    const pallets: Record<string, Pallet> = {};
    for (const h of nhieu('SELECT * FROM hang ORDER BY rowid')) (pallets[h.loc] ??= { v: h.v, hang: [] }).hang.push({ sku: h.sku, qty: h.qty, in: h.ngay });
    return {
      phienBan,
      pallets,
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
    for (const [loc, p] of Object.entries(banDau.pallets)) for (const h of p.hang) themHang(loc, h.sku, p.v, h.qty, h.in);
    for (const e of banDau.log) chay('INSERT INTO log(t,nguoi,k,sku,n,loc,den,con,dahoan) VALUES(?,?,?,?,?,?,?,?,1)', e.t, e.by, e.k, e.sku, e.n, e.loc, e.to ?? null, e.left);
  });

  // Dữ liệu cũ chưa lưu bố trí mà còn hàng trên kệ C: giữ kệ C để hàng không bị mất chỗ.
  if (!docMeta('layout') && mot("SELECT 1 x FROM hang WHERE loc LIKE 'C-%'")) ghiMeta('layout', JSON.stringify({ ...LAYOUT_DAU, ke: [...LAYOUT_DAU.ke, KE_C_CU] }));

  const hangTrenKe = (ma: string) => nhieu("SELECT h.*, EXISTS(SELECT 1 FROM log l WHERE l.loc=h.loc OR l.den=h.loc) tay FROM hang h WHERE h.loc LIKE ? ORDER BY h.loc", ma + '-%');
  function luuLayout(b: Dong) {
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
    const con = soDo(moi).slot, mat = nhieu('SELECT DISTINCT loc FROM hang').filter((p) => !con[p.loc]);
    if (mat.length) throw new Loi(`Còn ${mat.length} pallet ở chỗ sắp bỏ (${mat.slice(0, 3).map((p) => p.loc).join(', ')}${mat.length > 3 ? '…' : ''}). Chuyển hàng đi trước.`);
    ghiMeta('layout', JSON.stringify(moi));
    const khuCon = new Set(soDo(moi).slots.map(khuCua)), khu: Khu = JSON.parse(docMeta('khu') ?? '{}');
    ghiMeta('khu', JSON.stringify(Object.fromEntries(Object.entries(khu).map(([n, ds]) => [n, ds.filter((x) => khuCon.has(x))]).filter(([, ds]) => ds.length))));
  }

  return {
    doc, docLog,
    theoDoi(f: (k: Kho) => void) { nghe = f; },
    saoLuu: (den: string) => chay('VACUUM INTO ?', den),
    dong: () => db.close(),

    /** Lấy một mã khỏi pallet; các mã khác trên pallet giữ nguyên. */
    lay: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), n = nguyen(b.n, 1), sku = chuanMa(b.sku);
      canPallet(loc);
      const h = dongHang(loc, sku);
      if (!h) throw new Loi(`Chỗ ${loc} không còn mã ${sku}.`);
      if (n > h.qty) throw new Loi(`Chỗ ${loc} chỉ còn ${h.qty} cái ${sku}.`);
      datSo(loc, sku, h.qty - n);
      return { logIds: [ghi(b.by, { k: 'Lấy', sku, n: -n, loc, con: h.qty - n, ngay: h.ngay, v: h.v })] };
    }),
    /** Cất một hoặc nhiều mã lên một pallet: chỗ trống, hoặc pallet đang có hàng cùng nhãn V. */
    nhap: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), v = nhanV(b.v), ds = danhSach(b.hang).map((x) => ({ sku: chuanMa(x?.sku), n: nguyen(x?.n, 1) })), p = pallet(loc);
      khacMa(ds);
      if (b.trong) canTrong(loc); // người cất tưởng chỗ này trống
      if (p.length && p[0].v !== v) throw new Loi(`Pallet ở ${loc} ${p[0].v ? 'là ' + p[0].v : 'chưa ghi V1, V2'}. Chọn đúng nhãn hoặc cất chỗ khác.`);
      return { logIds: ds.map(({ sku, n }) => {
        if (!mot('SELECT 1 x FROM motors WHERE sku=?', sku)) throw new Loi(`Mã ${sku} chưa có trong danh mục. Thêm ở phía dưới.`);
        const h = dongHang(loc, sku), con = (h?.qty ?? 0) + n;
        // Thêm vào mã đang có thì giữ ngày nhập cũ, để hàng cũ vẫn được lấy trước.
        if (h) datSo(loc, sku, con); else themHang(loc, sku, v, n, homNay());
        return ghi(b.by, { k: 'Nhập', sku, n, loc, con, v });
      }) };
    }),
    chuyen: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), den = cho(b.to), p = canPallet(loc);
      canTrong(den);
      chay('UPDATE hang SET loc=? WHERE loc=?', den, loc);
      for (const h of p) ghi(b.by, { k: 'Chuyển', sku: h.sku, n: 0, loc, den, con: h.qty, v: h.v });
    }),
    /** Kiểm kê cả pallet: số đếm của mọi mã trên pallet và nhãn V. */
    kiemKe: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), v = nhanV(b.v), p = canPallet(loc), ds = danhSach(b.hang).map((x) => ({ sku: chuanMa(x?.sku), n: nguyen(x?.n, 0, 'Số đếm') }));
      khacMa(ds);
      if (ds.length !== p.length || ds.some((x) => !p.some((h) => h.sku === x.sku))) throw new Loi(`Hàng ở ${loc} vừa thay đổi. Xem lại rồi đếm tiếp.`);
      chay('UPDATE hang SET v=? WHERE loc=?', v, loc);
      for (const { sku, n } of ds) {
        datSo(loc, sku, n);
        ghi(b.by, { k: 'Kiểm kê', sku, n: n - p.find((h) => h.sku === sku)!.qty, loc, con: n, v });
      }
    }),
    /** Đảo lại một lần Lấy hoặc Nhập (có thể gồm nhiều mã), mỗi lần chỉ đảo được một lần. */
    hoanTac: (b: Dong) => giaoDich(() => {
      for (const id of danhSach(b.ids)) {
        const e = mot('SELECT * FROM log WHERE id=?', nguyen(id, 1, 'Mã lịch sử'));
        if (!e || e.dahoan || !['Lấy', 'Nhập'].includes(e.k)) throw new Loi('Thao tác này không hoàn tác được nữa.');
        const h = dongHang(e.loc, e.sku), con = (h?.qty ?? 0) - e.n, nay = pallet(e.loc)[0];
        if (e.k === 'Lấy') {
          if (nay && nay.v !== e.v) throw new Loi('Chỗ này đã có hàng khác, không hoàn tác được.');
          if (h) datSo(e.loc, e.sku, con); else themHang(e.loc, e.sku, e.v, con, e.ngay);
        } else {
          if (h?.qty !== e.con) throw new Loi('Pallet đã thay đổi, không hoàn tác được.');
          datSo(e.loc, e.sku, con);
        }
        chay('UPDATE log SET dahoan=1 WHERE id=?', e.id);
        ghi(b.by, { k: 'Hoàn tác', sku: e.sku, n: -e.n, loc: e.loc, con, v: e.v });
      }
    }),
    luuMa: (b: Dong) => giaoDich(() => {
      const sku = chuanMa(b.sku);
      if (!/^[A-Z0-9_.\-]+$/.test(sku)) throw new Loi('Mã chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang.', 400);
      if (b.moi && mot('SELECT 1 x FROM motors WHERE sku=?', sku)) throw new Loi('Mã này đã có.');
      chay('INSERT INTO motors VALUES(?,?,?) ON CONFLICT(sku) DO UPDATE SET mota=excluded.mota, toithieu=excluded.toithieu', sku, chu(b.desc, 80) || null, b.min ? nguyen(b.min, 0, 'Mức tối thiểu') : null);
    }),

    /** Ghi lại toàn bộ hàng ở một vị trí, trống hay đang có hàng đều được. `cu` là hàng người dùng đang thấy, lệch thì từ chối. */
    datHang: (b: Dong) => giaoDich(() => {
      const loc = cho(b.loc), p = pallet(loc), doc2 = (x: unknown) => { if (!Array.isArray(x) || x.length > 50) throw new Loi('Danh sách hàng không hợp lệ.', 400); return x.map((h) => ({ sku: chuanMa(h?.sku), n: nguyen(h?.n, 1) })); };
      const cu = doc2(b.cu), moi = doc2(b.hang), v = moi.length ? nhanV(b.v) : '';
      khacMa(moi);
      if (cu.length !== p.length || cu.some((x) => !p.some((h) => h.sku === x.sku && h.qty === x.n))) throw new Loi(`Hàng ở ${loc} vừa thay đổi. Xem lại rồi ghi tiếp.`);
      for (const h of p) if (!moi.some((x) => x.sku === h.sku)) { datSo(loc, h.sku, 0); ghi(b.by, { k: 'Xếp hàng', sku: h.sku, n: -h.qty, loc, con: 0, v: h.v }); }
      for (const { sku, n } of moi) {
        const h = p.find((x) => x.sku === sku);
        if (!h && !mot('SELECT 1 x FROM motors WHERE sku=?', sku)) throw new Loi(`Mã ${sku} chưa có trong danh mục.`);
        if (h) datSo(loc, sku, n); else themHang(loc, sku, v, n, homNay());
        if (n !== (h?.qty ?? 0)) ghi(b.by, { k: 'Xếp hàng', sku, n: n - (h?.qty ?? 0), loc, con: n, v });
      }
      chay('UPDATE hang SET v=? WHERE loc=?', v, loc);
    }),
    /** Lưu bố trí kệ. Kệ di chuyển thì hàng đi theo kệ; không cho bỏ chỗ đang có hàng. */
    datLayout: (b: Dong) => giaoDich(() => luuLayout(b)),
    /** Hàng đang ở trên một kệ. `tay` là chỗ đã có người thao tác, tức không còn là số mẫu. */
    hangTrenKe,
    /** Bỏ hẳn một kệ cùng hàng mẫu trên kệ, ghi lịch sử từng mã. Có chỗ đã thao tác tay thì từ chối. */
    xoaKe: (ma: string) => giaoDich(() => {
      if (!layout().ke.some((k) => k.ma === ma)) throw new Loi(`Không có kệ ${ma}.`);
      const ds = hangTrenKe(ma), tay = [...new Set(ds.filter((h) => h.tay).map((h) => h.loc))];
      if (tay.length) throw new Loi(`Kệ ${ma} có hàng nhập hoặc sửa tay ở ${tay.join(', ')}. Chuyển hàng đó đi trước.`);
      for (const h of ds) { datSo(h.loc, h.sku, 0); ghi('', { k: 'Xóa kệ', sku: h.sku, n: -h.qty, loc: h.loc, con: 0, v: h.v }); }
      luuLayout({ ke: layout().ke.filter((k) => k.ma !== ma) });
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
      db.exec("DELETE FROM hang; DELETE FROM log; UPDATE motors SET toithieu=NULL; UPDATE meta SET gt='0' WHERE khoa='mau';");
    }),
  };
}
export type KhoDb = ReturnType<typeof moKho>;
