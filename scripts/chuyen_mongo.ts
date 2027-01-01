// Chuyển dữ liệu bản cũ (data/kho.db, SQLite) sang MongoDB một lần. Tắt app trước khi chạy.
// Chép riêng một bản trước, chuyển xong đọc lại từ MongoDB và so từng dòng. Không sửa kho.db.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { chayLenh, DATA, Loi } from '../server/ketNoi.ts';
import { moKho, type DuLieu } from '../server/kho.ts';
import { docSqlite } from './doc_sqlite.ts';

/** Bỏ các ô trống và thứ tự khoá, để so đúng nội dung. */
const gon = (d: DuLieu) => JSON.parse(JSON.stringify({ ...d, motors: Object.fromEntries(d.motors.map((m) => [m.sku, m])) }));
const dem = (d: DuLieu) => {
  const hang = Object.values(d.pallets).flatMap((p) => p.hang);
  return `${Object.keys(d.pallets).length} pallet, ${hang.reduce((t, h) => t + h.qty, 0)} cái, ${d.motors.length} mã, ${d.log.length} dòng lịch sử, mật khẩu quản trị: ${d.chung.matKhau ? 'có' : 'chưa đặt'}`;
};

await chayLenh(async (c) => {
  const file = join(DATA, 'kho.db');
  if (!existsSync(file)) throw new Loi(`Không có dữ liệu cũ ở ${file}.`);
  const kho = moKho(c);
  if (await kho.daCo()) throw new Loi('MongoDB đã có dữ liệu kho, không ghi đè. Chưa chuyển gì.');
  const ban = join(DATA, `kho-truoc-mongo-${Date.now()}.db`), db = new DatabaseSync(file);
  db.prepare('VACUUM INTO ?').run(ban);
  db.close();
  console.log(`Bản chép trước khi chuyển: ${ban}`);
  const d = docSqlite(ban);
  await kho.napHet(d);
  const moi = await kho.xuatHet();
  console.log(`Bản cũ:  ${dem(d)}\nMongoDB: ${dem(moi)}`);
  if (!isDeepStrictEqual(gon(d), gon(moi))) throw new Loi('SỐ KHÔNG KHỚP. Đừng dùng bản mới, dữ liệu cũ vẫn nguyên.');
  console.log('Đã so từng dòng: khớp hết.');
});
