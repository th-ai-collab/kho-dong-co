import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { soDo } from '../src/lib/soDo.ts';
import { tenMa } from '../src/lib/ma.ts';
import { homNay, luc } from '../src/lib/ngay.ts';
import type { TraLoi } from '../src/data/types.ts';
import { DATA, Loi, dichLoi, ketNoi } from './ketNoi.ts';
import { moKho, type BanDau } from './kho.ts';

const GOC = resolve(import.meta.dirname, '..'), DIST = join(GOC, 'dist');
const SAO = join(DATA, 'sao-luu'), CONG = Number(process.env.PORT ?? 4000), LAN = process.argv.includes('--lan');
// Chỉ có khi chạy bằng Docker: địa chỉ mà Docker mở cổng trên máy. Ở đó mọi khách đều mang địa chỉ của Docker, nên không nhìn địa chỉ khách được.
const DOCKER = process.env.KHO_DOCKER;
mkdirSync(SAO, { recursive: true });

const kho = await (async () => {
  const k = moKho(await ketNoi());
  if (await k.daCo()) return k;
  // Còn dữ liệu của bản cũ mà cơ sở dữ liệu mới trống: không tự điền số mẫu, kẻo tưởng là mất hàng.
  if (existsSync(join(DATA, 'kho.db'))) throw new Loi('Dữ liệu cũ (data/kho.db) chưa chuyển sang MongoDB. Chạy: npm run chuyen-mongo');
  const { mau, motors, pallets, log } = JSON.parse(readFileSync(join(GOC, 'mau/kho_ban_dau.json'), 'utf8')) as BanDau;
  await k.napHet({ chung: { mau, khu: {} }, motors, pallets, log: log.map((e, i) => ({ id: i + 1, ...e, daHoan: true })) });
  return k;
})().catch((e) => { const l = dichLoi(e); console.error(l instanceof Loi ? `\n${l.message}\n` : l); process.exit(1); });

/** Mỗi ngày chép toàn bộ dữ liệu từ MongoDB về máy này, giữ 30 bản mới nhất. */
async function saoLuu() {
  const f = join(SAO, `kho-${homNay()}.json`);
  try {
    if (!existsSync(f)) writeFileSync(f, JSON.stringify(await kho.xuatHet()), { flush: true });
    for (const cu of readdirSync(SAO).filter((x) => /^kho-[\d-]+\.json$/.test(x)).sort().slice(0, -30)) rmSync(join(SAO, cu));
  } catch (e) { const l = dichLoi(e); console.error('Chưa sao lưu được:', l instanceof Loi ? l.message : l); }
}
void saoLuu();
setInterval(saoLuu, 3600_000).unref();

/* Đẩy dữ liệu mới tới mọi máy đang mở app. */
const khach = new Set<ServerResponse>();
kho.theoDoi((k) => { const s = `data: ${JSON.stringify(k)}\n\n`; for (const r of khach) r.write(s); });
setInterval(() => { for (const r of khach) r.write(': \n\n'); }, 25_000).unref();

const LENH: Record<string, (b: any) => Promise<TraLoi>> = {
  lay: kho.lay, nhap: kho.nhap, chuyen: kho.chuyen, 'kiem-ke': kho.kiemKe, 'hoan-tac': kho.hoanTac, ma: kho.luuMa
};
/* Lệnh quản trị: cần vé nhận được sau khi nhập đúng mật khẩu. Vé hết hạn sau 12 giờ hoặc khi tắt app. */
const LENH_ADMIN: Record<string, (b: any) => Promise<TraLoi>> = { layout: kho.datLayout, hang: kho.datHang, khu: kho.datKhu, 'xoa-mau': kho.xoaMau };
const ve = new Map<string, number>();
let sai = 0, khoaDen = 0;
function phatVe() { const v = randomBytes(24).toString('hex'); ve.set(v, Date.now() + 12 * 3600_000); return { ve: v }; }
async function admin(q: IncomingMessage, viec: string, b: any) {
  if (viec === 'dat-mat-khau') {
    // Lần đầu chỉ đặt được ngay trên máy chạy app, để người khác trong mạng không giành trước.
    if (DOCKER ? DOCKER !== '127.0.0.1' : !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(q.socket.remoteAddress ?? ''))
      throw new Loi(DOCKER ? 'App đang mở cho cả mạng. Bỏ dòng KHO_MANG trong file .env, mở lại app, đặt mật khẩu rồi thêm lại.' : 'Đặt mật khẩu lần đầu ngay trên máy đang chạy app.', 403);
    await kho.datMatKhau(b.mk);
    return phatVe();
  }
  if (viec === 'vao') {
    if (Date.now() < khoaDen) throw new Loi('Nhập sai nhiều lần. Chờ một phút rồi thử lại.', 429);
    if (!(await kho.dungMatKhau(b.mk))) { if (++sai >= 5) { sai = 0; khoaDen = Date.now() + 60_000; } throw new Loi('Sai mật khẩu.', 403); }
    sai = 0;
    return phatVe();
  }
  if (!Object.hasOwn(LENH_ADMIN, viec)) return null;
  if ((ve.get(String(q.headers['x-admin'])) ?? 0) < Date.now()) throw new Loi('Phiên quản trị đã hết. Nhập lại mật khẩu.', 401);
  return LENH_ADMIN[viec](b);
}
const KIEU: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

function tra(r: ServerResponse, ma: number, b: unknown) {
  r.writeHead(ma, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(b));
}
async function docThan(q: IncomingMessage) {
  // Bắt buộc JSON: trang web lạ mở trên cùng máy không gửi được lệnh vào kho.
  if (!q.headers['content-type']?.startsWith('application/json')) throw new Loi('Gửi dữ liệu dạng application/json.', 415);
  const phan: Buffer[] = [];
  let dai = 0;
  for await (const c of q) { dai += c.length; if (dai > 1_000_000) throw new Loi('Dữ liệu quá lớn.', 413); phan.push(c); }
  let b: unknown;
  try { b = JSON.parse(Buffer.concat(phan).toString('utf8') || '{}'); } catch { throw new Loi('JSON không hợp lệ.', 400); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Loi('Nội dung phải là một đối tượng JSON.', 400);
  return b;
}
function csv(r: ServerResponse, ten: string, dong: unknown[][]) {
  // Thêm nháy trước = + @ để Excel không hiểu nhầm là công thức; BOM để đọc đúng tiếng Việt.
  const o = (c: unknown) => '"' + String(c ?? '').replace(/^[=+@]/, "'$&").replace(/"/g, '""') + '"';
  r.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${ten} ${homNay()}.csv"` })
    .end('\ufeff' + dong.map((d) => d.map(o).join(',')).join('\r\n'));
}

async function xuLy(q: IncomingMessage, r: ServerResponse) {
  const phan = new URL(q.url ?? '/', 'http://x').pathname.split('/').map(decodeURIComponent);
  const [, api, a, b, c] = phan, duong = phan.join('/');
  if (api === 'api') {
    if (q.method === 'POST') {
      const than = await docThan(q);
      if (a === 'admin' && b && !c) { const kq = await admin(q, b, than); if (kq) return tra(r, 200, kq); }
      if (!b && Object.hasOwn(LENH, a ?? '')) return tra(r, 200, await LENH[a](than));
    }
    if (q.method === 'GET' && a === 'su-kien') {
      r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      khach.add(r);
      r.on('close', () => khach.delete(r));
      r.write('retry: 2000\n\n');
      // Chưa đọc được dữ liệu thì đóng lại: trình duyệt tự nối lại sau 2 giây.
      try { r.write(`data: ${JSON.stringify(await kho.doc())}\n\n`); } catch (e) { console.error((dichLoi(e) as Error).message); r.end(); }
      return;
    }
    if (q.method === 'GET' && a === 'xuat' && b === 'ton') {
      const k = await kho.doc();
      return csv(r, 'Ton kho', [['Vị trí', 'Nhãn', 'Mã', 'Mô tả', 'Số lượng', 'Ngày nhập'], ...soDo(k.layout).slots.flatMap((s) => { const p = k.pallets[s.id]; return p ? p.hang.map((h) => [s.id, p.v, h.sku, tenMa(h.sku, k.motors[h.sku]), h.qty, h.in]) : []; })]);
    }
    if (q.method === 'GET' && a === 'xuat' && b === 'lich-su')
      return csv(r, 'Lich su kho', [['Thời gian', 'Loại', 'Nhãn', 'Mã', 'Thay đổi', 'Vị trí', 'Chuyển đến', 'Còn lại', 'Đơn', 'Người làm'], ...(await kho.docLog(0)).map((e) => [luc(e.t), e.k, e.v, e.sku, e.n, e.loc, e.to, e.left, e.don, e.by])]);
    return tra(r, 404, { loi: 'Không có đường dẫn này.' });
  }
  const f = resolve(DIST, '.' + (duong === '/' ? '/index.html' : duong));
  if (!f.startsWith(DIST + sep) || !existsSync(f) || !statSync(f).isFile()) return tra(r, 404, { loi: 'Không tìm thấy.' });
  r.writeHead(200, { 'Content-Type': KIEU[extname(f)] ?? 'application/octet-stream', 'Cache-Control': f.includes('assets') ? 'max-age=31536000, immutable' : 'no-cache' }).end(readFileSync(f));
}

const may = createServer((q, r) => {
  xuLy(q, r).catch((e) => {
    if (e instanceof URIError) e = new Loi('Đường dẫn không hợp lệ.', 400);
    if (!(e instanceof Loi)) { console.error(e); e = dichLoi(e); }
    if (!r.headersSent) tra(r, e instanceof Loi ? e.ma : 500, { loi: e instanceof Loi ? e.message : 'Máy chủ kho gặp lỗi, thử lại nhé.' });
    else r.end();
  });
});
may.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${CONG} đang bận. App kho có thể đã mở sẵn: http://localhost:${CONG}` : e);
  process.exit(1);
});
may.listen(CONG, LAN ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`\nKho động cơ đang chạy: http://localhost:${CONG}`);
  if (LAN && !DOCKER) for (const i of Object.values(networkInterfaces()).flat()) if (i?.family === 'IPv4' && !i.internal) console.log(`Máy khác cùng mạng mở:  http://${i.address}:${CONG}`);
  console.log(`Dữ liệu: MongoDB. Bản sao lưu mỗi ngày: ${SAO}\nĐóng cửa sổ này là tắt app.\n`);
});
