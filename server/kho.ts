import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { ClientSession, MongoClient } from 'mongodb';
import { LAYOUT_DAU } from '../src/config.ts';
import { khuCua, kiemLayout, soDo } from '../src/lib/soDo.ts';
import { homNay } from '../src/lib/ngay.ts';
import { NHAN_V, type Ke, type Kho, type Khu, type Layout, type Motor, type NhanV, type Pallet, type SuKien, type TraLoi } from '../src/data/types.ts';
import { Loi, matKetNoi, TEN_DB } from './ketNoi.ts';

/** Một dòng lịch sử như đã lưu. `in` là ngày nhập của hàng đã lấy, để hoàn tác trả lại đúng ngày. */
export type DongLog = SuKien & { in?: string; daHoan?: boolean };
/** Tất cả những gì của kho không phải hàng, mã hay lịch sử: một tài liệu duy nhất. */
type Chung = { mau: boolean; layout?: Layout; khu: Khu; matKhau?: string };
type Meta = Chung & { _id: 'kho'; phienBan: number; logId: number };
/** Toàn bộ dữ liệu, dạng dùng cho bản sao lưu, khôi phục và chuyển từ bản cũ. */
export type DuLieu = { chung: Chung; motors: Motor[]; pallets: Record<string, Pallet>; log: DongLog[] };
export type BanDau = { mau: boolean; pallets: Record<string, Pallet>; motors: Motor[]; log: Omit<SuKien, 'id'>[] };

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


/** Mở kho trên MongoDB. Mọi thay đổi tồn kho đi qua đây, mỗi thao tác là một giao dịch: xong hết hoặc không đổi gì. */
export function moKho(client: MongoClient, tenDb = TEN_DB) {
  const db = client.db(tenDb);
  const cMeta = db.collection<Meta>('meta');
  const cPallet = db.collection<Pallet & { _id: string }>('pallets');
  const cMotor = db.collection<Omit<Motor, 'sku'> & { _id: string }>('motors');
  const cLog = db.collection<Omit<DongLog, 'id'> & { _id: number }>('log');

  let nhoLayout: [string, Layout] | undefined;
  /** Giữ nguyên một đối tượng khi bố trí không đổi, để khỏi tính lại đường đi. */
  const giuLayout = (l?: Layout) => { if (!l) return LAYOUT_DAU; const s = JSON.stringify(l); if (nhoLayout?.[0] !== s) nhoLayout = [s, l]; return nhoLayout![1]; };
  let nghe: (k: Kho) => void = () => {};

  /** Thư viện tự làm lại khi đụng nhau hoặc rớt mạng, tới 2 phút. Người đứng ở kệ không chờ lâu vậy, nên quá `cho` giây thì báo và thôi làm lại. */
  const trongGiaoDich = async <T>(viec: (s: ClientSession) => Promise<T>, cho = 15): Promise<T> => {
    let hen: NodeJS.Timeout | undefined, thoi = false;
    const lam = client.withSession((s) => s.withTransaction(() => { if (thoi) throw matKetNoi(); return viec(s); }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }));
    try { return await Promise.race([lam, new Promise<never>((_, hong) => { hen = setTimeout(() => { thoi = true; hong(matKetNoi()); }, cho * 1000); })]); } finally { clearTimeout(hen); }
  };

  const docLog = async (toiDa: number, session?: ClientSession) =>
    (await cLog.find({}, { session, sort: { _id: -1 }, limit: toiDa }).toArray()).map(({ _id, ...e }): DongLog => ({ id: _id, ...e }));
  const suKien = ({ in: _in, daHoan: _daHoan, ...e }: DongLog): SuKien => e;

  /** Kho đang mở trong một thao tác: các quy tắc chạy trên bản này, xong mới ghi phần đã đổi. */
  async function tai(s: ClientSession, meta: Meta) {
    const pallets = new Map((await cPallet.find({}, { session: s, sort: { _id: 1 } }).toArray()).map(({ _id, ...p }) => [_id, p as Pallet]));
    const motors = new Map((await cMotor.find({}, { session: s, sort: { _id: 1 } }).toArray()).map(({ _id, ...m }) => [_id, { sku: _id, ...m } as Motor]));
    return { s, meta, pallets, motors, log: await docLog(500, s), moi: [] as DongLog[], doiCho: new Set<string>(), doiMa: new Set<string>() };
  }
  type T = Awaited<ReturnType<typeof tai>>;
  const raKho = (t: T): Kho => ({
    phienBan: t.meta.phienBan,
    pallets: Object.fromEntries(t.pallets),
    motors: Object.fromEntries(t.motors),
    log: [...[...t.moi].reverse(), ...t.log].slice(0, 500).map(suKien),
    mau: t.meta.mau,
    layout: giuLayout(t.meta.layout),
    khu: t.meta.khu,
    coMatKhau: !!t.meta.matKhau,
  });
  const canMeta = (m: Meta | null) => { if (!m) throw new Loi('Cơ sở dữ liệu chưa có kho. Tắt app rồi mở lại.', 503); return m; };
  const doc = () => trongGiaoDich(async (s) => raKho(await tai(s, canMeta(await cMeta.findOne({ _id: 'kho' }, { session: s })))));

  async function giaoDich(viec: (t: T) => Omit<TraLoi, 'kho'> | void | Promise<void>): Promise<TraLoi> {
    const kq = await trongGiaoDich(async (s) => {
      // Tăng phiên bản trước tiên: hai thao tác cùng lúc sẽ đụng nhau ở đây, MongoDB cho chạy lần lượt.
      const t = await tai(s, canMeta(await cMeta.findOneAndUpdate({ _id: 'kho' }, { $inc: { phienBan: 1 } }, { session: s, returnDocument: 'after' })));
      const tra = await viec(t);
      if (t.doiCho.size) await cPallet.bulkWrite([...t.doiCho].map((loc) => {
        const p = t.pallets.get(loc);
        return p ? { replaceOne: { filter: { _id: loc }, replacement: p, upsert: true } } : { deleteOne: { filter: { _id: loc } } };
      }), { session: s });
      if (t.doiMa.size) await cMotor.bulkWrite([...t.doiMa].map((sku) => { const { sku: _id, ...m } = t.motors.get(sku)!; return { replaceOne: { filter: { _id }, replacement: m, upsert: true } }; }), { session: s });
      if (t.moi.length) await cLog.insertMany(t.moi.map(({ id, ...e }) => ({ _id: id, ...e })), { session: s });
      const { _id, ...m } = t.meta;
      await cMeta.replaceOne({ _id }, m, { session: s });
      return { ...tra, kho: raKho(t) };
    });
    nghe(kq.kho);
    return kq;
  }

  /** Các mã trên một pallet; rỗng là chỗ trống. */
  const hangO = (t: T, loc: string) => t.pallets.get(loc)?.hang ?? [];
  const vCua = (t: T, loc: string): NhanV => t.pallets.get(loc)?.v ?? '';
  const dongHang = (t: T, loc: string, sku: string) => hangO(t, loc).find((h) => h.sku === sku);
  const dat = (t: T, loc: string, v: NhanV, hang: Pallet['hang']) => { if (hang.length) t.pallets.set(loc, { v, hang }); else t.pallets.delete(loc); t.doiCho.add(loc); };
  /** Đặt số của một mã đang có; 0 là bỏ mã khỏi pallet. */
  const datSo = (t: T, loc: string, sku: string, qty: number) => dat(t, loc, vCua(t, loc), hangO(t, loc).map((h) => (h.sku === sku ? { ...h, qty } : h)).filter((h) => h.qty));
  const themHang = (t: T, loc: string, sku: string, v: NhanV, qty: number, ngay: string) => dat(t, loc, v, [...hangO(t, loc), { sku, qty, in: ngay }]);
  const ghi = (t: T, nguoi: unknown, e: Omit<DongLog, 'id' | 't' | 'by'>) => {
    const id = ++t.meta.logId;
    t.moi.push({ id, t: new Date().toISOString(), by: chu(nguoi, 40), ...e, v: e.v || undefined });
    return id;
  };
  const layout = (t: T) => giuLayout(t.meta.layout);
  const cho = (t: T, v: unknown) => { const s = chu(v).toUpperCase(); if (!Object.hasOwn(soDo(layout(t)).slot, s)) throw new Loi(`Không có vị trí ${s || 'trống'}.`, 400); return s; };
  const canPallet = (t: T, loc: string) => { const p = hangO(t, loc); if (!p.length) throw new Loi(`Chỗ ${loc} đang trống.`); return p; };
  const canTrong = (t: T, loc: string) => { if (t.pallets.has(loc)) throw new Loi(`Chỗ ${loc} vừa có hàng, chọn chỗ khác.`); };

  function luuLayout(t: T, b: Dong) {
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
    const moi: Layout = { ...layout(t), ke }, sai = kiemLayout(moi);
    if (sai.length) throw new Loi(sai.join(' '));
    const con = soDo(moi).slot, mat = [...t.pallets.keys()].filter((loc) => !con[loc]);
    if (mat.length) throw new Loi(`Còn ${mat.length} pallet ở chỗ sắp bỏ (${mat.slice(0, 3).join(', ')}${mat.length > 3 ? '…' : ''}). Chuyển hàng đi trước.`);
    t.meta.layout = moi;
    const khuCon = new Set(soDo(moi).slots.map(khuCua));
    t.meta.khu = Object.fromEntries(Object.entries(t.meta.khu).map(([n, ds]) => [n, ds.filter((x) => khuCon.has(x))] as const).filter(([, ds]) => ds.length));
  }

  return {
    doc, docLog,
    theoDoi(f: (k: Kho) => void) { nghe = f; },
    daCo: async () => !!(await cMeta.findOne({ _id: 'kho' })),

    /** Toàn bộ dữ liệu tại một thời điểm, để sao lưu. */
    xuatHet: () => trongGiaoDich(async (s): Promise<DuLieu> => {
      const { _id, phienBan: _pb, logId: _id2, ...chung } = canMeta(await cMeta.findOne({ _id: 'kho' }, { session: s }));
      const t = await tai(s, { ...chung, _id, phienBan: 0, logId: 0 });
      return { chung, motors: [...t.motors.values()], pallets: Object.fromEntries(t.pallets), log: (await docLog(0, s)).reverse() };
    }, 120),
    /** Ghi toàn bộ dữ liệu. Kho đã có dữ liệu thì từ chối, trừ khi `deLen`. */
    napHet: (d: DuLieu, deLen = false) => trongGiaoDich(async (s) => {
      const cu = await cMeta.findOne({ _id: 'kho' }, { session: s });
      if (cu && !deLen) throw new Loi('Cơ sở dữ liệu đã có dữ liệu kho, không ghi đè.');
      for (const c of [cMeta, cPallet, cMotor, cLog]) await (c as typeof cMeta).deleteMany({}, { session: s });
      await cMeta.insertOne({ _id: 'kho', phienBan: Math.max(Date.now(), (cu?.phienBan ?? 0) + 1), logId: d.log.reduce((m, e) => Math.max(m, e.id), 0), ...d.chung }, { session: s });
      const p = Object.entries(d.pallets).map(([_id, x]) => ({ _id, ...x }));
      if (p.length) await cPallet.insertMany(p, { session: s });
      if (d.motors.length) await cMotor.insertMany(d.motors.map(({ sku, ...m }) => ({ _id: sku, ...m })), { session: s });
      if (d.log.length) await cLog.insertMany(d.log.map(({ id, ...e }) => ({ _id: id, ...e })), { session: s });
    }, 120),

    /** Lấy một mã khỏi pallet; các mã khác trên pallet giữ nguyên. */
    lay: (b: Dong) => giaoDich((t) => {
      const loc = cho(t, b.loc), n = nguyen(b.n, 1), sku = chuanMa(b.sku);
      canPallet(t, loc);
      const h = dongHang(t, loc, sku);
      if (!h) throw new Loi(`Chỗ ${loc} không còn mã ${sku}.`);
      if (n > h.qty) throw new Loi(`Chỗ ${loc} chỉ còn ${h.qty} cái ${sku}.`);
      const v = vCua(t, loc);
      datSo(t, loc, sku, h.qty - n);
      return { logIds: [ghi(t, b.by, { k: 'Lấy', sku, n: -n, loc, left: h.qty - n, in: h.in, v })] };
    }),
    /** Cất một hoặc nhiều mã lên một pallet: chỗ trống, hoặc pallet đang có hàng cùng nhãn V. */
    nhap: (b: Dong) => giaoDich((t) => {
      const loc = cho(t, b.loc), v = nhanV(b.v), ds = danhSach(b.hang).map((x) => ({ sku: chuanMa(x?.sku), n: nguyen(x?.n, 1) })), p = hangO(t, loc);
      khacMa(ds);
      if (b.trong) canTrong(t, loc); // người cất tưởng chỗ này trống
      if (p.length && vCua(t, loc) !== v) throw new Loi(`Pallet ở ${loc} ${vCua(t, loc) ? 'là ' + vCua(t, loc) : 'chưa ghi V1, V2'}. Chọn đúng nhãn hoặc cất chỗ khác.`);
      return { logIds: ds.map(({ sku, n }) => {
        if (!t.motors.has(sku)) throw new Loi(`Mã ${sku} chưa có trong danh mục. Thêm ở phía dưới.`);
        const h = dongHang(t, loc, sku), con = (h?.qty ?? 0) + n;
        // Thêm vào mã đang có thì giữ ngày nhập cũ, để hàng cũ vẫn được lấy trước.
        if (h) datSo(t, loc, sku, con); else themHang(t, loc, sku, v, n, homNay());
        return ghi(t, b.by, { k: 'Nhập', sku, n, loc, left: con, v });
      }) };
    }),
    chuyen: (b: Dong) => giaoDich((t) => {
      const loc = cho(t, b.loc), den = cho(t, b.to), p = canPallet(t, loc);
      canTrong(t, den);
      const v = vCua(t, loc);
      dat(t, den, v, p);
      dat(t, loc, '', []);
      for (const h of p) ghi(t, b.by, { k: 'Chuyển', sku: h.sku, n: 0, loc, to: den, left: h.qty, v });
    }),
    /** Kiểm kê cả pallet: số đếm của mọi mã trên pallet và nhãn V. */
    kiemKe: (b: Dong) => giaoDich((t) => {
      const loc = cho(t, b.loc), v = nhanV(b.v), p = canPallet(t, loc), ds = danhSach(b.hang).map((x) => ({ sku: chuanMa(x?.sku), n: nguyen(x?.n, 0, 'Số đếm') }));
      khacMa(ds);
      if (ds.length !== p.length || ds.some((x) => !p.some((h) => h.sku === x.sku))) throw new Loi(`Hàng ở ${loc} vừa thay đổi. Xem lại rồi đếm tiếp.`);
      dat(t, loc, v, p);
      for (const { sku, n } of ds) {
        datSo(t, loc, sku, n);
        ghi(t, b.by, { k: 'Kiểm kê', sku, n: n - p.find((h) => h.sku === sku)!.qty, loc, left: n, v });
      }
    }),
    /** Đảo lại một lần Lấy hoặc Nhập (có thể gồm nhiều mã), mỗi lần chỉ đảo được một lần. */
    hoanTac: (b: Dong) => giaoDich(async (t) => {
      for (const id of danhSach(b.ids)) {
        const e = await cLog.findOne({ _id: nguyen(id, 1, 'Mã lịch sử') }, { session: t.s });
        if (!e || e.daHoan || !['Lấy', 'Nhập'].includes(e.k)) throw new Loi('Thao tác này không hoàn tác được nữa.');
        const h = dongHang(t, e.loc, e.sku), con = (h?.qty ?? 0) - e.n, nay = t.pallets.get(e.loc);
        if (e.k === 'Lấy') {
          if (nay && nay.v !== (e.v ?? '')) throw new Loi('Chỗ này đã có hàng khác, không hoàn tác được.');
          if (h) datSo(t, e.loc, e.sku, con); else themHang(t, e.loc, e.sku, e.v ?? '', con, e.in!);
        } else {
          if (h?.qty !== e.left) throw new Loi('Pallet đã thay đổi, không hoàn tác được.');
          datSo(t, e.loc, e.sku, con);
        }
        await cLog.updateOne({ _id: e._id }, { $set: { daHoan: true } }, { session: t.s });
        ghi(t, b.by, { k: 'Hoàn tác', sku: e.sku, n: -e.n, loc: e.loc, left: con, v: e.v });
      }
    }),
    luuMa: (b: Dong) => giaoDich((t) => {
      const sku = chuanMa(b.sku);
      if (!/^[A-Z0-9_.\-]+$/.test(sku)) throw new Loi('Mã chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang.', 400);
      if (b.moi && t.motors.has(sku)) throw new Loi('Mã này đã có.');
      t.motors.set(sku, { sku, desc: chu(b.desc, 80) || undefined, min: b.min ? nguyen(b.min, 0, 'Mức tối thiểu') : undefined });
      t.doiMa.add(sku);
    }),

    /** Ghi lại toàn bộ hàng ở một vị trí, trống hay đang có hàng đều được. `cu` là hàng người dùng đang thấy, lệch thì từ chối. */
    datHang: (b: Dong) => giaoDich((t) => {
      const loc = cho(t, b.loc), p = hangO(t, loc), doc2 = (x: unknown) => { if (!Array.isArray(x) || x.length > 50) throw new Loi('Danh sách hàng không hợp lệ.', 400); return x.map((h) => ({ sku: chuanMa(h?.sku), n: nguyen(h?.n, 1) })); };
      const cu = doc2(b.cu), moi = doc2(b.hang), v = moi.length ? nhanV(b.v) : '', vCu = vCua(t, loc);
      khacMa(moi);
      if (cu.length !== p.length || cu.some((x) => !p.some((h) => h.sku === x.sku && h.qty === x.n))) throw new Loi(`Hàng ở ${loc} vừa thay đổi. Xem lại rồi ghi tiếp.`);
      for (const h of p) if (!moi.some((x) => x.sku === h.sku)) { datSo(t, loc, h.sku, 0); ghi(t, b.by, { k: 'Xếp hàng', sku: h.sku, n: -h.qty, loc, left: 0, v: vCu }); }
      for (const { sku, n } of moi) {
        const h = p.find((x) => x.sku === sku);
        if (!h && !t.motors.has(sku)) throw new Loi(`Mã ${sku} chưa có trong danh mục.`);
        if (h) datSo(t, loc, sku, n); else themHang(t, loc, sku, v, n, homNay());
        if (n !== (h?.qty ?? 0)) ghi(t, b.by, { k: 'Xếp hàng', sku, n: n - (h?.qty ?? 0), loc, left: n, v });
      }
      dat(t, loc, v, hangO(t, loc));
    }),
    /** Lưu bố trí kệ. Kệ di chuyển thì hàng đi theo kệ; không cho bỏ chỗ đang có hàng. */
    datLayout: (b: Dong) => giaoDich((t) => luuLayout(t, b)),
    /** Đặt các khu cho một nhóm hàng; danh sách rỗng là xếp đâu cũng được. */
    datKhu: (b: Dong) => giaoDich((t) => {
      const nhom = chu(b.nhom, 20), co = new Set(soDo(layout(t)).slots.map(khuCua));
      if (!nhom || !Array.isArray(b.khu) || b.khu.some((x: unknown) => typeof x !== 'string' || !co.has(x))) throw new Loi('Khu hàng không hợp lệ.', 400);
      const khu = new Map(Object.entries(t.meta.khu));
      if (b.khu.length) khu.set(nhom, [...new Set(b.khu as string[])].sort()); else khu.delete(nhom);
      t.meta.khu = Object.fromEntries(khu);
    }),
    datMatKhau: (mk: unknown) => giaoDich((t) => {
      if (t.meta.matKhau) throw new Loi('Trang quản trị đã có mật khẩu.');
      const s = typeof mk === 'string' ? mk : '';
      if (s.length < 6 || s.length > 200) throw new Loi('Mật khẩu cần ít nhất 6 ký tự.', 400);
      const muoi = randomBytes(16);
      t.meta.matKhau = muoi.toString('hex') + ':' + scryptSync(s, muoi, 32).toString('hex');
    }),
    async dungMatKhau(mk: unknown) {
      const [muoi, bam] = ((await cMeta.findOne({ _id: 'kho' }))?.matKhau ?? '').split(':');
      return !!bam && typeof mk === 'string' && mk.length <= 200 && timingSafeEqual(scryptSync(mk, Buffer.from(muoi, 'hex'), 32), Buffer.from(bam, 'hex'));
    },
    xoaMatKhau: () => giaoDich((t) => { delete t.meta.matKhau; }),
    xoaMau: () => giaoDich(async (t) => {
      if (!t.meta.mau) throw new Loi('Kho đang dùng số thật, không xoá được.');
      for (const loc of [...t.pallets.keys()]) dat(t, loc, '', []);
      await cLog.deleteMany({}, { session: t.s });
      t.log = [];
      for (const m of t.motors.values()) if (m.min) { delete m.min; t.doiMa.add(m.sku); }
      t.meta.mau = false;
    }),
  };
}
export type KhoDb = ReturnType<typeof moKho>;
